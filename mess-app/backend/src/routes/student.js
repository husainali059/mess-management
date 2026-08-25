const express = require("express");
const prisma = require("../prisma/client");
const { authGuard } = require("../middleware/auth");
const { buildQrPayload } = require("../services/qr");
const { startOfToday } = require("../services/session");
const { upsertBillForTick, removeBillItemForTick } = require("../services/billing");
const { HttpError } = require("../errors");

const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const router = express.Router();
router.use(authGuard(process.env.JWT_STUDENT_SECRET, ["student"]));

// The token can outlive the student record, so never dereference a missing student.
async function requireStudent(req, options = {}) {
  const student = await prisma.student.findUnique({ where: { id: req.user.sub }, ...options });
  if (!student) throw new HttpError(401, "Student account no longer exists");
  return student;
}

function getMealStatus(session, ticks) {
  if (!ticks.length) return "not_opened";
  if (ticks.every((tick) => tick.doubleTickAt)) return "collected";
  if (session.isLocked) return "missed";
  return "opened";
}

router.get("/me", async (req, res, next) => {
  try {
    const student = await requireStudent(req, { include: { mess: true } });
    res.json(student);
  } catch (err) { next(err); }
});

router.get("/breakfast/menu", async (req, res, next) => {
  try {
    const student = await requireStudent(req);
    const dayType = days[new Date().getDay()];
    const items = await prisma.menuItem.findMany({
      where: {
        mealType: "breakfast",
        isAvailable: true,
        OR: [{ messId: null }, { messId: student.messId }],
        dayType: { in: ["both", dayType] },
      },
      orderBy: { name: "asc" },
    });
    res.json(items);
  } catch (err) { next(err); }
});

router.get("/qr", async (req, res, next) => {
  try {
    const student = await requireStudent(req);
    let qrPayload = student.qrPayload;
    if (!qrPayload) {
      qrPayload = buildQrPayload(student.id, process.env.QR_SECRET_KEY);
      await prisma.student.update({ where: { id: student.id }, data: { qrPayload } });
    }
    res.json({ qrPayload });
  } catch (err) { next(err); }
});

router.get("/meals/today", async (req, res, next) => {
  try {
    const today = startOfToday();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    const student = await requireStudent(req);
    const sessions = await prisma.mealSession.findMany({
      where: { sessionDate: { in: [today, tomorrow] }, messId: student.messId },
      include: {
        mealTicks: { where: { studentId: student.id }, include: { menuItem: true } },
      },
      orderBy: [{ sessionDate: "asc" }, { deadline: "asc" }],
    });

    const response = await Promise.all(sessions.map(async (session) => {
      let menuItem = null;
      const sessionDayType = days[new Date(session.sessionDate).getDay()];
      
      if (session.mealType !== "breakfast") {
        menuItem = await prisma.menuItem.findFirst({
          where: { mealType: session.mealType, dayType: { in: ["both", sessionDayType] }, messId: student.messId }
        });
      }

      // 24 hour rule: can open if current time is within 24 hours of deadline
      const now = new Date();
      const deadline = new Date(session.deadline);
      const openTime = new Date(deadline.getTime() - 24 * 60 * 60 * 1000);
      
      const isWithinWindow = now >= openTime && now < deadline;

      return {
        ...session,
        menuItem,
        canOpen: !session.isLocked && isWithinWindow && !student.isFrozen,
        status: getMealStatus(session, session.mealTicks),
      };
    }));

    res.json({
      student: {
        id: student.id,
        isFrozen: student.isFrozen,
        messId: student.messId,
      },
      sessions: response,
    });
  } catch (err) { next(err); }
});

router.post("/meals/:sessionId/tick", async (req, res, next) => {
  try {
    const session = await prisma.mealSession.findUnique({ where: { id: req.params.sessionId } });
    if (!session) return res.status(404).json({ message: "Session not found" });
    if (session.mealType === "breakfast") return res.status(400).json({ message: "Use breakfast items endpoint" });
    if (session.messId !== req.user.messId) return res.status(403).json({ message: "Forbidden" });
    const student = await requireStudent(req);
    if (student.isFrozen || !student.isActive) return res.status(403).json({ message: "Account frozen" });
    // 24 hour rule: can open if current time is within 24 hours of deadline
    const now = new Date();
    const deadline = new Date(session.deadline);
    const openTime = new Date(deadline.getTime() - 24 * 60 * 60 * 1000);
    
    if (now < openTime || now > deadline || session.isLocked) {
      return res.status(400).json({ message: "Selection window closed (must be 24h before)" });
    }

    const existing = await prisma.mealTick.findFirst({
      where: { studentId: req.user.sub, sessionId: session.id, menuItemId: null },
    });

    if (existing && existing.status === "opened") return res.json(existing);

    const sessionDayType = days[new Date(session.sessionDate).getDay()];
    const menuItem = await prisma.menuItem.findFirst({
      where: { mealType: session.mealType, dayType: { in: ["both", sessionDayType] }, messId: student.messId }
    });
    const amount = menuItem?.price || 120;

    const tick = existing
      ? await prisma.mealTick.update({
          where: { id: existing.id },
          data: { singleTickAt: new Date(), status: "opened", doubleTickAt: null, billAmount: amount },
          include: { session: true }
        })
      : await prisma.mealTick.create({
          data: { studentId: req.user.sub, sessionId: session.id, singleTickAt: new Date(), status: "opened", billAmount: amount },
          include: { session: true }
        });

    await upsertBillForTick(tick);
    res.json(tick);
  } catch (err) { next(err); }
});

router.delete("/meals/:sessionId/tick", async (req, res, next) => {
  try {
    const session = await prisma.mealSession.findUnique({ where: { id: req.params.sessionId } });
    if (!session) return res.status(404).json({ message: "Session not found" });
    if (session.mealType === "breakfast") return res.status(400).json({ message: "Use breakfast items endpoint" });
    if (session.messId !== req.user.messId) return res.status(403).json({ message: "Forbidden" });
    
    // 24 hour rule
    const now = new Date();
    const deadline = new Date(session.deadline);
    const openTime = new Date(deadline.getTime() - 24 * 60 * 60 * 1000);
    
    if (now < openTime || now > deadline || session.isLocked) {
      return res.status(400).json({ message: "Selection window closed" });
    }
    
    const toDelete = await prisma.mealTick.findMany({ 
      where: { studentId: req.user.sub, sessionId: session.id, status: "opened", doubleTickAt: null } 
    });
    
    for (const tick of toDelete) {
      await removeBillItemForTick(tick.id);
    }

    await prisma.mealTick.deleteMany({ where: { studentId: req.user.sub, sessionId: session.id, status: "opened", doubleTickAt: null } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post("/breakfast/tick", async (req, res, next) => {
  try {
    const { selections = [] } = req.body; // [{ id: string, quantity: number }]
    if (!Array.isArray(selections)) return res.status(400).json({ message: "selections must be an array" });
    const student = await requireStudent(req);
    if (student.isFrozen || !student.isActive) return res.status(403).json({ message: "Account frozen" });
    const today = startOfToday();
    const session = await prisma.mealSession.findFirst({ where: { sessionDate: today, messId: student.messId, mealType: "breakfast" } });
    if (!session) return res.status(404).json({ message: "Breakfast session not found" });
    if (new Date() > session.deadline || session.isLocked) return res.status(400).json({ message: "Breakfast closed" });

    const items = [];
    const unknownItemIds = [];
    for (const selection of selections) {
      const item = await prisma.menuItem.findUnique({ where: { id: selection.id, mealType: "breakfast" } });
      if (!item) unknownItemIds.push(selection.id);
      else items.push({ item, quantity: selection.quantity || 1 });
    }
    if (unknownItemIds.length) {
      return res.status(400).json({ message: "Unknown breakfast item(s)", details: { unknownItemIds } });
    }

    const ticks = [];
    for (const { item, quantity } of items) {
      const existing = await prisma.mealTick.findUnique({
        where: { studentId_sessionId_menuItemId: { studentId: student.id, sessionId: session.id, menuItemId: item.id } }
      });
      if (existing) await removeBillItemForTick(existing.id);

      const amount = Number(item.price) * quantity;
      const tick = await prisma.mealTick.upsert({
        where: { studentId_sessionId_menuItemId: { studentId: student.id, sessionId: session.id, menuItemId: item.id } },
        create: { studentId: student.id, sessionId: session.id, menuItemId: item.id, singleTickAt: new Date(), status: "opened", quantity, billAmount: amount },
        update: { singleTickAt: new Date(), status: "opened", quantity, billAmount: amount },
        include: { session: true, menuItem: true }
      });
      await upsertBillForTick(tick);
      ticks.push(tick);
    }
    res.json(ticks);
  } catch (err) { next(err); }
});

router.get("/bill/current", async (req, res, next) => {
  try {
    const month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const bill = await prisma.bill.findUnique({ where: { studentId_month: { studentId: req.user.sub, month } }, include: { billItems: true } });
    res.json(bill || { totalAmount: 0, isPaid: false, billItems: [] });
  } catch (err) { next(err); }
});

router.get("/bill/history", async (req, res, next) => {
  try {
    const bills = await prisma.bill.findMany({ where: { studentId: req.user.sub }, orderBy: { month: "desc" }, include: { billItems: true } });
    res.json(bills);
  } catch (err) { next(err); }
});

module.exports = router;
