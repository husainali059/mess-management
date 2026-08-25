const express = require("express");
const bcrypt = require("bcrypt");
const { Parser } = require("json2csv");
const PDFDocument = require("pdfkit");
const prisma = require("../prisma/client");
const { authGuard } = require("../middleware/auth");
const { sendPushNotification } = require("../services/notification");
const { buildQrPayload } = require("../services/qr");

const router = express.Router();
router.use(authGuard(process.env.JWT_ADMIN_SECRET, ["admin"]));

const STUDENT_FIELDS = ["rollNumber", "name", "hostel", "messId", "isActive", "isFrozen", "freezeReason"];
const MENU_FIELDS = ["name", "mealType", "price", "dayType", "isAvailable", "messId"];

function pick(source, fields) {
  const data = {};
  for (const field of fields) {
    if (source && Object.prototype.hasOwnProperty.call(source, field)) data[field] = source[field];
  }
  return data;
}

router.get("/students", async (req, res, next) => { try { res.json(await prisma.student.findMany({ include: { mess: true } })); } catch (err) { next(err); } });

router.post("/students", async (req, res, next) => {
  try {
    const { rollNumber, name, hostel, messId, password } = req.body || {};
    for (const [field, value] of Object.entries({ rollNumber, name, hostel, messId, password })) {
      if (typeof value !== "string" || !value.length) return res.status(400).json({ message: `${field} is required` });
    }
    if (password.length < 8) return res.status(400).json({ message: "password must be at least 8 characters" });
    const passwordHash = await bcrypt.hash(password, 12);
    const student = await prisma.student.create({ data: { rollNumber, name, hostel, messId, passwordHash, qrSecret: "seeded" } });
    const qrPayload = buildQrPayload(student.id, process.env.QR_SECRET_KEY);
    const updated = await prisma.student.update({ where: { id: student.id }, data: { qrPayload } });
    res.status(201).json(updated);
  } catch (err) { next(err); }
});

router.put("/students/:id", async (req, res, next) => {
  try {
    const data = pick(req.body, STUDENT_FIELDS);
    if (typeof req.body?.password === "string" && req.body.password.length) {
      data.passwordHash = await bcrypt.hash(req.body.password, 12);
    }
    res.json(await prisma.student.update({ where: { id: req.params.id }, data }));
  } catch (err) { next(err); }
});
router.delete("/students/:id", async (req, res, next) => { try { await prisma.student.delete({ where: { id: req.params.id } }); res.json({ ok: true }); } catch (err) { next(err); } });
router.post("/students/:id/freeze", async (req, res, next) => { try { res.json(await prisma.student.update({ where: { id: req.params.id }, data: { isFrozen: true, freezeReason: req.body.reason || "manual" } })); } catch (err) { next(err); } });
router.post("/students/:id/unfreeze", async (req, res, next) => { try { res.json(await prisma.student.update({ where: { id: req.params.id }, data: { isFrozen: false, freezeReason: null } })); } catch (err) { next(err); } });

router.get("/bills", async (req, res, next) => { try { res.json(await prisma.bill.findMany({ include: { student: true, billItems: true } })); } catch (err) { next(err); } });
router.put("/bills/:id/mark-paid", async (req, res, next) => {
  try {
    const bill = await prisma.bill.update({ where: { id: req.params.id }, data: { isPaid: true, paidAt: new Date() }, include: { student: true } });
    await prisma.student.update({ where: { id: bill.studentId }, data: { isFrozen: false, freezeReason: null } });
    await sendPushNotification(bill.studentId, "Account Unfrozen", "Your account has been unfrozen after payment.");
    res.json(bill);
  } catch (err) { next(err); }
});

router.get("/menu", async (req, res, next) => { try { res.json(await prisma.menuItem.findMany()); } catch (err) { next(err); } });
router.post("/menu", async (req, res, next) => { try { res.status(201).json(await prisma.menuItem.create({ data: pick(req.body, MENU_FIELDS) })); } catch (err) { next(err); } });
router.put("/menu/:id", async (req, res, next) => { try { res.json(await prisma.menuItem.update({ where: { id: req.params.id }, data: pick(req.body, MENU_FIELDS) })); } catch (err) { next(err); } });
router.delete("/menu/:id", async (req, res, next) => { try { await prisma.menuItem.delete({ where: { id: req.params.id } }); res.json({ ok: true }); } catch (err) { next(err); } });

router.get("/reports/monthly", async (req, res, next) => {
  try {
    const monthParam = req.query.month;
    const month = new Date(`${monthParam}-01T00:00:00.000Z`);
    const bills = await prisma.bill.findMany({ where: { month }, include: { student: true, billItems: true } });
    res.json(bills);
  } catch (err) { next(err); }
});

router.get("/reports/export", async (req, res, next) => {
  try {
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
  } catch (err) { next(err); }
});

router.post("/notify", async (req, res, next) => {
  try {
    const { studentIds = [], title, body } = req.body;
    const results = [];
    for (const id of studentIds) results.push(await sendPushNotification(id, title, body));
    res.json({ sent: results.length });
  } catch (err) { next(err); }
});

module.exports = router;
