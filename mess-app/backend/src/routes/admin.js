const express = require("express");
const bcrypt = require("bcrypt");
const { Parser } = require("json2csv");
const PDFDocument = require("pdfkit");
const prisma = require("../prisma/client");
const { authGuard } = require("../middleware/auth");
const asyncHandler = require("../middleware/asyncHandler");
const { sendPushNotification } = require("../services/notification");
const { buildQrPayload } = require("../services/qr");

const router = express.Router();
router.use(authGuard(process.env.JWT_ADMIN_SECRET, ["admin"]));

router.get("/students", asyncHandler(async (req, res) => {
  res.json(await prisma.student.findMany({ include: { mess: true } }));
}));

router.post("/students", asyncHandler(async (req, res) => {
  const { rollNumber, name, hostel, messId, password } = req.body;
  const passwordHash = await bcrypt.hash(password || "pass1234", 12);
  const student = await prisma.student.create({ data: { rollNumber, name, hostel, messId, passwordHash, qrSecret: "seeded" } });
  const qrPayload = buildQrPayload(student.id, process.env.QR_SECRET_KEY);
  const updated = await prisma.student.update({ where: { id: student.id }, data: { qrPayload } });
  res.status(201).json(updated);
}));

router.put("/students/:id", asyncHandler(async (req, res) => {
  res.json(await prisma.student.update({ where: { id: req.params.id }, data: req.body }));
}));
router.delete("/students/:id", asyncHandler(async (req, res) => {
  await prisma.student.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
}));
router.post("/students/:id/freeze", asyncHandler(async (req, res) => {
  res.json(await prisma.student.update({ where: { id: req.params.id }, data: { isFrozen: true, freezeReason: req.body.reason || "manual" } }));
}));
router.post("/students/:id/unfreeze", asyncHandler(async (req, res) => {
  res.json(await prisma.student.update({ where: { id: req.params.id }, data: { isFrozen: false, freezeReason: null } }));
}));

router.get("/bills", asyncHandler(async (req, res) => {
  res.json(await prisma.bill.findMany({ include: { student: true, billItems: true } }));
}));
router.put("/bills/:id/mark-paid", asyncHandler(async (req, res) => {
  const bill = await prisma.bill.update({ where: { id: req.params.id }, data: { isPaid: true, paidAt: new Date() }, include: { student: true } });
  await prisma.student.update({ where: { id: bill.studentId }, data: { isFrozen: false, freezeReason: null } });
  await sendPushNotification(bill.studentId, "Account Unfrozen", "Your account has been unfrozen after payment.");
  res.json(bill);
}));

router.get("/menu", asyncHandler(async (req, res) => {
  res.json(await prisma.menuItem.findMany());
}));
router.post("/menu", asyncHandler(async (req, res) => {
  res.status(201).json(await prisma.menuItem.create({ data: req.body }));
}));
router.put("/menu/:id", asyncHandler(async (req, res) => {
  res.json(await prisma.menuItem.update({ where: { id: req.params.id }, data: req.body }));
}));
router.delete("/menu/:id", asyncHandler(async (req, res) => {
  await prisma.menuItem.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
}));

router.get("/reports/monthly", asyncHandler(async (req, res) => {
  const monthParam = req.query.month;
  const month = new Date(`${monthParam}-01T00:00:00.000Z`);
  const bills = await prisma.bill.findMany({ where: { month }, include: { student: true, billItems: true } });
  res.json(bills);
}));

router.get("/reports/export", asyncHandler(async (req, res) => {
  const month = new Date(`${req.query.month}-01T00:00:00.000Z`);
  const bills = await prisma.bill.findMany({ where: { month }, include: { student: true, billItems: true } });
  const rows = bills.map((b) => ({ name: b.student.name, hostel: b.student.hostel, total: b.totalAmount.toString(), mealsTaken: b.billItems.length }));

  if (req.query.format === "pdf") {
    const doc = new PDFDocument();
    res.setHeader("Content-Type", "application/pdf");
    doc.pipe(res);
    doc.fontSize(18).text("Monthly Mess Report");
    rows.forEach((r) => doc.moveDown().fontSize(12).text(`${r.name} | ${r.hostel} | ${r.mealsTaken} | Rs.${r.total}`));
    doc.end();
    return;
  }

  const parser = new Parser({ fields: ["name", "hostel", "mealsTaken", "total"] });
  const csv = parser.parse(rows);
  res.setHeader("Content-Type", "text/csv");
  res.send(csv);
}));

router.post("/notify", asyncHandler(async (req, res) => {
  const { studentIds = [], title, body } = req.body;
  const results = [];
  for (const id of studentIds) results.push(await sendPushNotification(id, title, body));
  res.json({ sent: results.length });
}));

module.exports = router;
