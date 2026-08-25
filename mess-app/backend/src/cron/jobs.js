const cron = require("node-cron");
const prisma = require("../prisma/client");
const { generateMonthlyBills, upsertBillForTick } = require("../services/billing");
const { ensureUpcomingSessions, startOfToday } = require("../services/session");
const { sendPushNotification } = require("../services/notification");

// node-cron does not await or observe the task promise, so every job must
// report its own failures instead of turning them into unhandled rejections.
function schedule(expression, name, task) {
  cron.schedule(expression, async () => {
    try {
      await task();
    } catch (err) {
      console.error(`Cron job "${name}" failed:`, err);
    }
  });
}

async function lockMealAndMarkWasted(mealType) {
  const today = startOfToday();
  const sessions = await prisma.mealSession.findMany({ where: { mealType, sessionDate: today } });
  const failures = [];
  for (const session of sessions) {
    try {
      await prisma.mealSession.update({ where: { id: session.id }, data: { isLocked: true } });
      const openedTicks = await prisma.mealTick.findMany({ where: { sessionId: session.id, status: "opened", doubleTickAt: null }, include: { session: true } });
      for (const tick of openedTicks) {
        const mealPrice = (await prisma.menuItem.findFirst({ where: { name: mealType === "lunch" ? "Lunch Meal" : "Dinner Meal", mealType } }))?.price || 60;
        const updated = await prisma.mealTick.update({ where: { id: tick.id }, data: { status: "wasted", billAmount: mealPrice } , include: { session: true } });
        await upsertBillForTick(updated);
      }
    } catch (err) {
      // Keep locking the remaining sessions, but do not hide the failure.
      console.error(`Failed to lock ${mealType} session ${session.id}:`, err);
      failures.push(session.id);
    }
  }
  if (failures.length) {
    throw new Error(`Failed to lock ${mealType} sessions: ${failures.join(", ")}`);
  }
}

function runCronJobs() {
  schedule("0 8 * * *", "lock-lunch", () => lockMealAndMarkWasted("lunch"));
  schedule("0 14 * * *", "lock-dinner", () => lockMealAndMarkWasted("dinner"));

  schedule("1 0 1 * *", "generate-monthly-bills", async () => {
    await generateMonthlyBills(new Date());
    const bills = await prisma.bill.findMany({ where: { month: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } });
    for (const b of bills) await sendPushNotification(b.studentId, "Bill Generated", `Your bill is Rs. ${b.totalAmount}. Pay by 10th.`);
  });

  schedule("0 0 10 * *", "freeze-unpaid-accounts", async () => {
    const month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const unpaid = await prisma.bill.findMany({ where: { month, isPaid: false } });
    for (const bill of unpaid) {
      await prisma.student.update({ where: { id: bill.studentId }, data: { isFrozen: true, freezeReason: "unpaid_bill" } });
      await sendPushNotification(bill.studentId, "Account Frozen", "Please clear dues to continue meals.");
    }
  });

  schedule("0 8 7,9,10 * *", "payment-reminders", async () => {
    const month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const unpaid = await prisma.bill.findMany({ where: { month, isPaid: false } });
    for (const bill of unpaid) await sendPushNotification(bill.studentId, "Payment Reminder", "Your mess bill payment is pending.");
  });

  schedule("0 0 * * *", "ensure-upcoming-sessions", ensureUpcomingSessions);
}

module.exports = { runCronJobs, lockMealAndMarkWasted };
