const express = require("express");
const prisma = require("../prisma/client");
const { authGuard } = require("../middleware/auth");
const { verifyQrPayload } = require("../services/qr");
const { scanLimiter } = require("../middleware/rateLimit");
const { upsertBillForTick } = require("../services/billing");
const { startOfToday } = require("../services/session");

const router = express.Router();
const jwt = require("jsonwebtoken");

router.use(authGuard(process.env.JWT_STAFF_SECRET, ["staff"]));

router.get("/me", async (req, res, next) => {
  try {
    const staff = await prisma.staff.findUnique({
      where: { id: req.user.sub },
      include: { mess: true }
    });
    if (!staff) return res.status(401).json({ message: "Staff account no longer exists" });
    res.json(staff);
  } catch (err) { next(err); }
});

router.get("/messes", async (req, res, next) => {
  try {
    const messes = await prisma.mess.findMany({ orderBy: { name: "asc" } });
    res.json(messes);
  } catch (err) { next(err); }
});

router.post("/switch-mess", async (req, res, next) => {
  try {
    const { messId } = req.body;
    const mess = await prisma.mess.findUnique({ where: { id: messId } });
    if (!mess) return res.status(404).json({ message: "Mess not found" });

    // Update staff record in DB (optional, but keeps it persistent)
    await prisma.staff.update({ where: { id: req.user.sub }, data: { messId } });

    // Generate new token
    const token = jwt.sign(
      { sub: req.user.sub, role: "staff", messId },
      process.env.JWT_STAFF_SECRET,
      { expiresIn: "7d" }
    );
    res.json({ token });
  } catch (err) { next(err); }
});

async function getMealBasePrice(mealType) {
  const itemName = mealType === "lunch" ? "Lunch Meal" : "Dinner Meal";
  const item = await prisma.menuItem.findFirst({ where: { mealType, name: itemName } });
  return item?.price || 60;
}

async function resolveStudentIdFromScan(scan) {
  if (scan.studentId) return scan.studentId;
  if (!scan.qrPayload) return null;
  return verifyQrPayload(scan.qrPayload, process.env.QR_SECRET_KEY);
}

router.get("/sessions/current", async (req, res, next) => {
  try {
    const now = new Date();
    const today = startOfToday();
    const sessions = await prisma.mealSession.findMany({ 
      where: { sessionDate: today, messId: req.user.messId }, 
      orderBy: { deadline: "asc" },
      include: { mess: true }
    });
    const current = sessions.find((s) => !s.isLocked || s.deadline > now) || sessions[0] || null;
    res.json(current);
  } catch (err) { next(err); }
});

router.get("/sessions/:sessionId/list", async (req, res, next) => {
  try {
    const session = await prisma.mealSession.findUnique({ where: { id: req.params.sessionId } });
    if (!session || session.messId !== req.user.messId) return res.status(404).json({ message: "Session not found" });

    const ticks = await prisma.mealTick.findMany({
      where: { sessionId: req.params.sessionId },
      include: { student: true, menuItem: true, session: true },
      orderBy: [{ student: { name: "asc" } }, { createdAt: "asc" }],
    });
    res.json(ticks);
  } catch (err) { next(err); }
});

router.get("/sessions/:sessionId/headcount", async (req, res, next) => {
  try {
    const session = await prisma.mealSession.findUnique({ where: { id: req.params.sessionId } });
    if (!session || session.messId !== req.user.messId) return res.status(404).json({ message: "Session not found" });

    const count = await prisma.mealTick.count({ where: { sessionId: req.params.sessionId, status: { in: ["opened", "collected", "wasted"] } } });
    res.json({ count });
  } catch (err) { next(err); }
});

router.post("/scan", scanLimiter, async (req, res, next) => {
  try {
    const { qrPayload, sessionId } = req.body;
    const studentId = verifyQrPayload(qrPayload, process.env.QR_SECRET_KEY);
    if (!studentId) return res.status(400).json({ result: "not_opened", message: "Invalid QR" });

    const session = await prisma.mealSession.findUnique({ where: { id: sessionId } });
    const student = await prisma.student.findUnique({ where: { id: studentId }, include: { mess: true } });
    if (!session || !student) return res.status(404).json({ result: "not_opened" });
    if (session.messId !== req.user.messId) return res.status(403).json({ result: "wrong_mess" });

    let result = "success";
    if (student.messId !== req.user.messId) result = "wrong_mess";
    else if (student.isFrozen || !student.isActive) result = "frozen";

    let tick = null;
    let breakfastTicks = [];
    if (result === "success") {
      if (session.mealType === "breakfast") {
        breakfastTicks = await prisma.mealTick.findMany({
          where: { studentId: student.id, sessionId: session.id },
          include: { session: true, menuItem: true },
          orderBy: { createdAt: "asc" },
        });
        if (!breakfastTicks.length) result = "not_opened";
        else if (breakfastTicks.every((entry) => entry.doubleTickAt)) result = "already_collected";
      } else {
        tick = await prisma.mealTick.findFirst({ where: { studentId: student.id, sessionId: session.id } });
        if (!tick) result = "not_opened";
        else if (tick.doubleTickAt) result = "already_collected";
      }
    }

    if (result === "success" && session.mealType === "breakfast") {
      for (const breakfastTick of breakfastTicks.filter((entry) => !entry.doubleTickAt)) {
        await prisma.mealTick.update({
          where: { id: breakfastTick.id },
          data: { doubleTickAt: new Date(), status: "collected" },
        });
      }
    }

    if (result === "success" && tick) {
      await prisma.mealTick.update({
        where: { id: tick.id },
        data: { doubleTickAt: new Date(), status: "collected" },
      });
    }

    await prisma.scanLog.create({
      data: { studentId: student.id, sessionId: session.id, scannedBy: req.user.sub, scanResult: result },
    });

    let collectedItems = [];
    if (session.mealType === "breakfast") {
      collectedItems = breakfastTicks.filter((entry) => !entry.doubleTickAt).map((entry) => `${entry.menuItem?.name} (x${entry.quantity || 1})`).filter(Boolean);
    } else {
      const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
      const dayType = days[new Date().getDay()];
      const menuItem = await prisma.menuItem.findFirst({
        where: { mealType: session.mealType, dayType: { in: ["both", dayType] }, messId: student.messId }
      });
      if (menuItem) collectedItems = [menuItem.name];
    }

    res.json({
      result,
      studentName: student.name,
      rollNumber: student.rollNumber,
      messName: student.mess.name,
      mealType: session.mealType,
      collectedItems,
    });
  } catch (err) { next(err); }
});

router.get("/students/search/:rollNumber", async (req, res, next) => {
  try {
    const student = await prisma.student.findUnique({
      where: { rollNumber: req.params.rollNumber },
      include: { mess: true }
    });
    if (!student) return res.status(404).json({ message: "Student not found" });
    if (student.messId !== req.user.messId) return res.status(403).json({ message: "Student belongs to another mess" });
    res.json(student);
  } catch (err) { next(err); }
});

router.post("/on-the-spot", async (req, res, next) => {
  try {
    const { studentId, sessionId, breakfastItems = [] } = req.body;
    if (!Array.isArray(breakfastItems)) return res.status(400).json({ message: "breakfastItems must be an array" });
    const session = await prisma.mealSession.findUnique({ where: { id: sessionId } });
    const student = await prisma.student.findUnique({ where: { id: studentId } });

    if (!session || !student) return res.status(404).json({ message: "Session or student not found" });
    if (session.messId !== req.user.messId || student.messId !== req.user.messId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    if (session.mealType === "breakfast") {
      if (!breakfastItems.length) return res.status(400).json({ message: "Select items for breakfast" });
      
      const resolvedItems = [];
      const unknownItemIds = [];
      for (const itemInput of breakfastItems) {
        const item = await prisma.menuItem.findUnique({ where: { id: itemInput.id, mealType: "breakfast" } });
        if (!item) unknownItemIds.push(itemInput.id);
        else resolvedItems.push({ item, quantity: itemInput.quantity || 1 });
      }
      if (unknownItemIds.length) {
        return res.status(400).json({ message: "Unknown breakfast item(s)", details: { unknownItemIds } });
      }

      const results = [];
      for (const { item, quantity } of resolvedItems) {
        const amount = Number(item.price) * quantity;
        const tick = await prisma.mealTick.create({
          data: {
            studentId,
            sessionId,
            menuItemId: item.id,
            singleTickAt: new Date(),
            doubleTickAt: new Date(),
            status: "collected",
            quantity,
            billAmount: amount
          },
          include: { session: true, menuItem: true }
        });
        await upsertBillForTick(tick);
        results.push(tick);
      }
      
      await prisma.scanLog.create({
        data: { studentId, sessionId, scannedBy: req.user.sub, scanResult: "success" }
      });
      return res.json({ message: "Breakfast items collected", ticks: results });
    } else {
      const existing = await prisma.mealTick.findFirst({
        where: { studentId, sessionId }
      });
      if (existing && existing.status === "collected") return res.status(400).json({ message: "Meal already collected" });

      const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
      const dayType = days[new Date().getDay()];
      const menuItem = await prisma.menuItem.findFirst({
        where: { mealType: session.mealType, dayType: { in: ["both", dayType] }, messId: student.messId }
      });
      const amount = menuItem?.price || 120;

      let tick;
      if (existing) {
        tick = await prisma.mealTick.update({
          where: { id: existing.id },
          data: { doubleTickAt: new Date(), status: "collected" },
          include: { session: true }
        });
      } else {
        tick = await prisma.mealTick.create({
          data: {
            studentId,
            sessionId,
            singleTickAt: new Date(),
            doubleTickAt: new Date(),
            status: "collected",
            billAmount: amount
          },
          include: { session: true }
        });
        await upsertBillForTick(tick);
      }

      await prisma.scanLog.create({
        data: { studentId, sessionId, scannedBy: req.user.sub, scanResult: "success" }
      });
      res.json({ message: "Meal collected", tick });
    }
  } catch (err) { next(err); }
});

router.post("/sync", async (req, res, next) => {
  try {
    const { scans = [] } = req.body;
    if (!Array.isArray(scans)) return res.status(400).json({ message: "scans must be an array" });
    let synced = 0;
    // Report why each scan was dropped so the client can stop resending it blindly.
    const skippedDetails = [];

    for (const [index, scan] of scans.entries()) {
      const studentId = await resolveStudentIdFromScan(scan);
      const session = scan.sessionId ? await prisma.mealSession.findUnique({ where: { id: scan.sessionId } }) : null;
      if (!studentId) {
        skippedDetails.push({ index, reason: "unknown_student" });
        continue;
      }
      if (!session) {
        skippedDetails.push({ index, reason: "unknown_session" });
        continue;
      }
      if (session.messId !== req.user.messId) {
        skippedDetails.push({ index, reason: "wrong_mess" });
        continue;
      }

      await prisma.scanLog.create({
        data: {
          studentId,
          sessionId: session.id,
          scannedBy: req.user.sub,
          scanResult: scan.result || "success",
          scannedAt: new Date(scan.scannedAt || Date.now()),
          synced: true,
        },
      });
      synced += 1;
    }
    res.json({ synced, skipped: skippedDetails.length, skippedDetails });
  } catch (err) { next(err); }
});

module.exports = router;
