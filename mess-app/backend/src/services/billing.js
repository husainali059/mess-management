const prisma = require("../prisma/client");

function monthStart(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

async function upsertBillForTick(mealTick) {
  const month = monthStart(new Date(mealTick.createdAt));
  const bill = await prisma.bill.upsert({
    where: { studentId_month: { studentId: mealTick.studentId, month } },
    create: {
      studentId: mealTick.studentId,
      month,
      totalAmount: mealTick.billAmount,
    },
    update: { totalAmount: { increment: mealTick.billAmount } },
  });

  await prisma.billItem.create({
    data: {
      billId: bill.id,
      mealTickId: mealTick.id,
      description: `${mealTick.session.mealType} ${new Date(mealTick.session.sessionDate).toISOString().slice(0, 10)}${mealTick.quantity > 1 ? ` (x${mealTick.quantity})` : ""}`,
      amount: mealTick.billAmount,
    },
  });

  return bill;
}

async function generateMonthlyBills(monthDate) {
  const month = monthStart(monthDate);
  const students = await prisma.student.findMany({ where: { isActive: true } });
  for (const student of students) {
    await prisma.bill.upsert({
      where: { studentId_month: { studentId: student.id, month } },
      create: { studentId: student.id, month, totalAmount: 0 },
      update: {},
    });
  }
}

async function removeBillItemForTick(mealTickId) {
  const item = await prisma.billItem.findFirst({ where: { mealTickId } });
  if (!item) return;
  await prisma.bill.update({
    where: { id: item.billId },
    data: { totalAmount: { decrement: item.amount } },
  });
  await prisma.billItem.delete({ where: { id: item.id } });
}

module.exports = { upsertBillForTick, removeBillItemForTick, generateMonthlyBills, monthStart };
