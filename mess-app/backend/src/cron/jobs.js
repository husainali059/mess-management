const cron = require("node-cron");
const prisma = require("../prisma/client");
const { generateMonthlyBills, upsertBillForTick } = require("../services/billing");
const { ensureUpcomingSessions, startOfToday } = require("../services/session");
const { sendPushNotification } = require("../services/notification");

async function lockMealAndMarkWasted(mealType) {
  const today = startOfToday();
  const sessions = await prisma.mealSession.findMany({ where: { mealType, sessionDate: today } });
  for (const session of sessions) {
    await prisma.mealSession.update({ where: { id: session.id }, data: { isLocked: true } });
    const openedTicks = await prisma.mealTick.findMany({ where: { sessionId: session.id, status: "opened", doubleTickAt: null }, include: { session: true } });
    for (const tick of openedTicks) {
      const mealPrice = (await prisma.menuItem.findFirst({ where: { name: mealType === "lunch" ? "Lunch Meal" : "Dinner Meal", mealType } }))?.price || 60;
      const updated = await prisma.mealTick.update({ where: { id: tick.id }, data: { status: "wasted", billAmount: mealPrice } , include: { session: true } });
      await upsertBillForTick(updated);
    }
  }
}

function runCronJobs() {
  cron.schedule("0 8 * * *", () => lockMealAndMarkWasted("lunch"));
  cron.schedule("0 14 * * *", () => lockMealAndMarkWasted("dinner"));

  cron.schedule("1 0 1 * *", async () => {
    await generateMonthlyBills(new Date());
    const bills = await prisma.bill.findMany({ where: { month: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } });
    for (const b of bills) await sendPushNotification(b.studentId, "Bill Generated", `Your bill is Rs. ${b.totalAmount}. Pay by 10th.`);
  });

  cron.schedule("0 0 10 * *", async () => {
    const month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const unpaid = await prisma.bill.findMany({ where: { month, isPaid: false } });
    for (const bill of unpaid) {
      await prisma.student.update({ where: { id: bill.studentId }, data: { isFrozen: true, freezeReason: "unpaid_bill" } });
      await sendPushNotification(bill.studentId, "Account Frozen", "Please clear dues to continue meals.");
    }
  });

  cron.schedule("0 8 7,9,10 * *", async () => {
    const month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const unpaid = await prisma.bill.findMany({ where: { month, isPaid: false } });
    for (const bill of unpaid) await sendPushNotification(bill.studentId, "Payment Reminder", "Your mess bill payment is pending.");
  });

  cron.schedule("0 0 * * *", ensureUpcomingSessions);
}

module.exports = { runCronJobs, lockMealAndMarkWasted };
