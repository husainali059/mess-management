const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("../prisma/client");
const { loginLimiter } = require("../middleware/rateLimit");

const router = express.Router();
router.use(loginLimiter);

function isNonEmptyString(value) {
  return typeof value === "string" && value.length > 0;
}

router.post("/student/login", async (req, res, next) => {
  try {
    const { rollNumber, password } = req.body || {};
    if (!isNonEmptyString(rollNumber) || !isNonEmptyString(password)) {
      return res.status(400).json({ message: "rollNumber and password are required" });
    }
    const student = await prisma.student.findUnique({ where: { rollNumber }, include: { mess: true } });
    if (!student) return res.status(401).json({ message: "Invalid credentials" });
    const ok = await bcrypt.compare(password, student.passwordHash);
    if (!ok) return res.status(401).json({ message: "Invalid credentials" });
    const token = jwt.sign({ sub: student.id, role: "student", messId: student.messId }, process.env.JWT_STUDENT_SECRET, { expiresIn: "7d" });
    return res.json({ token, user: { id: student.id, name: student.name, mess: student.mess.name } });
  } catch (err) { next(err); }
});

router.post("/staff/login", async (req, res, next) => {
  try {
    const { name, password } = req.body || {};
    if (!isNonEmptyString(name) || !isNonEmptyString(password)) {
      return res.status(400).json({ message: "name and password are required" });
    }
    const staff = await prisma.staff.findFirst({ where: { name, role: "staff" } });
    if (!staff) return res.status(401).json({ message: "Invalid credentials" });
    const ok = await bcrypt.compare(password, staff.passwordHash);
    if (!ok) return res.status(401).json({ message: "Invalid credentials" });
    const token = jwt.sign({ sub: staff.id, role: "staff", messId: staff.messId }, process.env.JWT_STAFF_SECRET, { expiresIn: "7d" });
    return res.json({ token });
  } catch (err) { next(err); }
});

router.post("/admin/login", async (req, res, next) => {
  try {
    const { name, password } = req.body || {};
    if (!isNonEmptyString(name) || !isNonEmptyString(password)) {
      return res.status(400).json({ message: "name and password are required" });
    }
    const admin = await prisma.staff.findFirst({ where: { name, role: "admin" } });
    if (!admin) return res.status(401).json({ message: "Invalid credentials" });
    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) return res.status(401).json({ message: "Invalid credentials" });
    const token = jwt.sign({ sub: admin.id, role: "admin" }, process.env.JWT_ADMIN_SECRET, { expiresIn: "7d" });
    return res.json({ token });
  } catch (err) { next(err); }
});

module.exports = router;
