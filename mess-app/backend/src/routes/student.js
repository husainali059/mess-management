const express = require("express");
const prisma = require("../prisma/client");
const { authGuard } = require("../middleware/auth");
const asyncHandler = require("../middleware/asyncHandler");
const { buildQrPayload } = require("../services/qr");
const { startOfToday, getSelectionWindow } = require("../services/session");
const { upsertBillForTick, removeBillItemForTick, monthStart } = require("../services/billing");
const { findMealMenuItem, getDayType } = require("../services/menu");

const router = express.Router();
router.use(authGuard(process.env.JWT_STUDENT_SECRET, ["student"]));

function getMealStatus(session, ticks) {
  if (!ticks.length) return "not_opened";
  if (ticks.every((tick) => tick.doubleTickAt)) return "collected";
  if (session.isLocked) return "missed";
  return "opened";
}

router.get("/me", asyncHandler(async (req, res) => {
  const student = await prisma.student.findUnique({ where: { id: req.user.sub }, include: { mess: true } });
  res.json(student);
}));

router.get("/breakfast/menu", asyncHandler(async (req, res) => {
  const student = await prisma.student.findUnique({ where: { id: req.user.sub } });
  const items = await prisma.menuItem.findMany({
    where: {
      mealType: "breakfast",
      isAvailable: true,
      OR: [{ messId: null }, { messId: student.messId }],
      dayType: { in: ["both", getDayType()] },
    },
    orderBy: { name: "asc" },
  });
  res.json(items);
}));

router.get("/qr", asyncHandler(async (req, res) => {
  const student = await prisma.student.findUnique({ where: { id: req.user.sub } });
  let qrPayload = student.qrPayload;
  if (!qrPayload) {
    qrPayload = buildQrPayload(student.id, process.env.QR_SECRET_KEY);
    await prisma.student.update({ where: { id: student.id }, data: { qrPayload } });
  }
  res.json({ qrPayload });
}));

router.get("/meals/today", asyncHandler(async (req, res) => {
  const today = startOfToday();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const student = await prisma.student.findUnique({ where: { id: req.user.sub } });
  const sessions = await prisma.mealSession.findMany({
    where: { sessionDate: { in: [today, tomorrow] }, messId: student.messId },
    include: {
      mealTicks: { where: { studentId: student.id }, include: { menuItem: true } },
    },
    orderBy: [{ sessionDate: "asc" }, { deadline: "asc" }],
  });

  const response = await Promise.all(sessions.map(async (session) => {
    let menuItem = null;

    if (session.mealType !== "breakfast") {
      menuItem = await findMealMenuItem(session.mealType, student.messId, session.sessionDate);
    }

    const now = new Date();
    const { opensAt, closesAt } = getSelectionWindow(session.deadline);
    const isWithinWindow = now >= opensAt && now < closesAt;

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
}));

router.post("/meals/:sessionId/tick", asyncHandler(async (req, res) => {
  const session = await prisma.mealSession.findUnique({ where: { id: req.params.sessionId } });
  if (!session) return res.status(404).json({ message: "Session not found" });
  if (session.mealType === "breakfast") return res.status(400).json({ message: "Use breakfast items endpoint" });
  if (session.messId !== req.user.messId) return res.status(403).json({ message: "Forbidden" });
  const student = await prisma.student.findUnique({ where: { id: req.user.sub } });
  if (student.isFrozen || !student.isActive) return res.status(403).json({ message: "Account frozen" });
  const now = new Date();
  const { opensAt, closesAt } = getSelectionWindow(session.deadline);

  if (now < opensAt || now > closesAt || session.isLocked) {
    return res.status(400).json({ message: "Selection window closed (must be 24h before)" });
  }

  const existing = await prisma.mealTick.findFirst({
    where: { studentId: req.user.sub, sessionId: session.id, menuItemId: null },
  });

  if (existing && existing.status === "opened") return res.json(existing);

  const menuItem = await findMealMenuItem(session.mealType, student.messId, session.sessionDate);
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
}));

router.delete("/meals/:sessionId/tick", asyncHandler(async (req, res) => {
  const session = await prisma.mealSession.findUnique({ where: { id: req.params.sessionId } });
  if (!session) return res.status(404).json({ message: "Session not found" });
  if (session.mealType === "breakfast") return res.status(400).json({ message: "Use breakfast items endpoint" });
  if (session.messId !== req.user.messId) return res.status(403).json({ message: "Forbidden" });

  const now = new Date();
  const { opensAt, closesAt } = getSelectionWindow(session.deadline);

  if (now < opensAt || now > closesAt || session.isLocked) {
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
}));

router.post("/breakfast/tick", asyncHandler(async (req, res) => {
  const { selections = [] } = req.body; // [{ id: string, quantity: number }]
  const student = await prisma.student.findUnique({ where: { id: req.user.sub } });
  if (student.isFrozen || !student.isActive) return res.status(403).json({ message: "Account frozen" });
  const today = startOfToday();
  const session = await prisma.mealSession.findFirst({ where: { sessionDate: today, messId: student.messId, mealType: "breakfast" } });
  if (!session) return res.status(404).json({ message: "Breakfast session not found" });
  if (new Date() > session.deadline || session.isLocked) return res.status(400).json({ message: "Breakfast closed" });

  const ticks = [];
  for (const selection of selections) {
    const item = await prisma.menuItem.findUnique({ where: { id: selection.id, mealType: "breakfast" } });
    if (!item) continue;

    const existing = await prisma.mealTick.findUnique({
      where: { studentId_sessionId_menuItemId: { studentId: student.id, sessionId: session.id, menuItemId: item.id } }
    });
    if (existing) await removeBillItemForTick(existing.id);

    const amount = Number(item.price) * (selection.quantity || 1);
    const tick = await prisma.mealTick.upsert({
      where: { studentId_sessionId_menuItemId: { studentId: student.id, sessionId: session.id, menuItemId: item.id } },
      create: { studentId: student.id, sessionId: session.id, menuItemId: item.id, singleTickAt: new Date(), status: "opened", quantity: selection.quantity || 1, billAmount: amount },
      update: { singleTickAt: new Date(), status: "opened", quantity: selection.quantity || 1, billAmount: amount },
      include: { session: true, menuItem: true }
    });
    await upsertBillForTick(tick);
    ticks.push(tick);
  }
  res.json(ticks);
}));

router.get("/bill/current", asyncHandler(async (req, res) => {
  const month = monthStart();
  const bill = await prisma.bill.findUnique({ where: { studentId_month: { studentId: req.user.sub, month } }, include: { billItems: true } });
  res.json(bill || { totalAmount: 0, isPaid: false, billItems: [] });
}));

router.get("/bill/history", asyncHandler(async (req, res) => {
  const bills = await prisma.bill.findMany({ where: { studentId: req.user.sub }, orderBy: { month: "desc" }, include: { billItems: true } });
  res.json(bills);
}));

module.exports = router;
