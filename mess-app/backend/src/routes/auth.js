const express = require("express");
const prisma = require("../prisma/client");
const asyncHandler = require("../middleware/asyncHandler");
const { authenticate } = require("../services/auth");

const router = express.Router();

router.post("/student/login", asyncHandler(async (req, res) => {
  const { rollNumber, password } = req.body;
  const student = await prisma.student.findUnique({ where: { rollNumber }, include: { mess: true } });
  const token = await authenticate({
    user: student,
    password,
    secret: process.env.JWT_STUDENT_SECRET,
    claims: student && { sub: student.id, role: "student", messId: student.messId },
  });
  if (!token) return res.status(401).json({ message: "Invalid credentials" });
  return res.json({ token, user: { id: student.id, name: student.name, mess: student.mess.name } });
}));

router.post("/staff/login", asyncHandler(async (req, res) => {
  const { name, password } = req.body;
  const staff = await prisma.staff.findFirst({ where: { name, role: "staff" } });
  const token = await authenticate({
    user: staff,
    password,
    secret: process.env.JWT_STAFF_SECRET,
    claims: staff && { sub: staff.id, role: "staff", messId: staff.messId },
  });
  if (!token) return res.status(401).json({ message: "Invalid credentials" });
  return res.json({ token });
}));

router.post("/admin/login", asyncHandler(async (req, res) => {
  const { name, password } = req.body;
  const admin = await prisma.staff.findFirst({ where: { name, role: "admin" } });
  const token = await authenticate({
    user: admin,
    password,
    secret: process.env.JWT_ADMIN_SECRET,
    claims: admin && { sub: admin.id, role: "admin" },
  });
  if (!token) return res.status(401).json({ message: "Invalid credentials" });
  return res.json({ token });
}));

module.exports = router;
