const express = require("express");
const prisma = require("../prisma/client");
const { authGuard } = require("../middleware/auth");
const asyncHandler = require("../middleware/asyncHandler");
const { verifyQrPayload } = require("../services/qr");
const { scanLimiter } = require("../middleware/rateLimit");
const { upsertBillForTick } = require("../services/billing");
const { startOfToday } = require("../services/session");
const { findMealMenuItem } = require("../services/menu");

const router = express.Router();
const jwt = require("jsonwebtoken");

router.use(authGuard(process.env.JWT_STAFF_SECRET, ["staff"]));

router.get("/me", asyncHandler(async (req, res) => {
  const staff = await prisma.staff.findUnique({
    where: { id: req.user.sub },
    include: { mess: true }
  });
  res.json(staff);
}));

router.get("/messes", asyncHandler(async (req, res) => {
  const messes = await prisma.mess.findMany({ orderBy: { name: "asc" } });
  res.json(messes);
}));

router.post("/switch-mess", asyncHandler(async (req, res) => {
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
}));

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

router.get("/sessions/current", asyncHandler(async (req, res) => {
  const now = new Date();
  const today = startOfToday();
  const sessions = await prisma.mealSession.findMany({
    where: { sessionDate: today, messId: req.user.messId },
    orderBy: { deadline: "asc" },
    include: { mess: true }
  });
  const current = sessions.find((s) => !s.isLocked || s.deadline > now) || sessions[0] || null;
  res.json(current);
}));

router.get("/sessions/:sessionId/list", asyncHandler(async (req, res) => {
  const session = await prisma.mealSession.findUnique({ where: { id: req.params.sessionId } });
  if (!session || session.messId !== req.user.messId) return res.status(404).json({ message: "Session not found" });

  const ticks = await prisma.mealTick.findMany({
    where: { sessionId: req.params.sessionId },
    include: { student: true, menuItem: true, session: true },
    orderBy: [{ student: { name: "asc" } }, { createdAt: "asc" }],
  });
  res.json(ticks);
}));

router.get("/sessions/:sessionId/headcount", asyncHandler(async (req, res) => {
  const session = await prisma.mealSession.findUnique({ where: { id: req.params.sessionId } });
  if (!session || session.messId !== req.user.messId) return res.status(404).json({ message: "Session not found" });

  const count = await prisma.mealTick.count({ where: { sessionId: req.params.sessionId, status: { in: ["opened", "collected", "wasted"] } } });
  res.json({ count });
}));

router.post("/scan", scanLimiter, asyncHandler(async (req, res) => {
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
    const menuItem = await findMealMenuItem(session.mealType, student.messId);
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
}));

router.get("/students/search/:rollNumber", asyncHandler(async (req, res) => {
  const student = await prisma.student.findUnique({
    where: { rollNumber: req.params.rollNumber },
    include: { mess: true }
  });
  if (!student) return res.status(404).json({ message: "Student not found" });
  if (student.messId !== req.user.messId) return res.status(403).json({ message: "Student belongs to another mess" });
  res.json(student);
}));

router.post("/on-the-spot", asyncHandler(async (req, res) => {
  const { studentId, sessionId, breakfastItems = [] } = req.body;
  const session = await prisma.mealSession.findUnique({ where: { id: sessionId } });
  const student = await prisma.student.findUnique({ where: { id: studentId } });

  if (!session || !student) return res.status(404).json({ message: "Session or student not found" });
  if (session.messId !== req.user.messId || student.messId !== req.user.messId) {
    return res.status(403).json({ message: "Forbidden" });
  }

  if (session.mealType === "breakfast") {
    if (!breakfastItems.length) return res.status(400).json({ message: "Select items for breakfast" });

    const results = [];
    for (const itemInput of breakfastItems) {
      const item = await prisma.menuItem.findUnique({ where: { id: itemInput.id, mealType: "breakfast" } });
      if (!item) continue;

      const amount = Number(item.price) * (itemInput.quantity || 1);
      const tick = await prisma.mealTick.create({
        data: {
          studentId,
          sessionId,
          menuItemId: item.id,
          singleTickAt: new Date(),
          doubleTickAt: new Date(),
          status: "collected",
          quantity: itemInput.quantity || 1,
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

    const menuItem = await findMealMenuItem(session.mealType, student.messId);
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
}));

router.post("/sync", asyncHandler(async (req, res) => {
  const { scans = [] } = req.body;
  let synced = 0;
  let skipped = 0;

  for (const scan of scans) {
    const studentId = await resolveStudentIdFromScan(scan);
    const session = scan.sessionId ? await prisma.mealSession.findUnique({ where: { id: scan.sessionId } }) : null;
    if (!studentId || !session || session.messId !== req.user.messId) {
      skipped += 1;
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
  res.json({ synced, skipped });
}));

module.exports = router;
