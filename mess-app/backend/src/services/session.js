const prisma = require("../prisma/client");

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function mealDeadline(date, mealType) {
  const d = new Date(date);
  if (mealType === "lunch") d.setHours(8, 0, 0, 0);
  else if (mealType === "dinner") d.setHours(14, 0, 0, 0);
  else d.setHours(22, 0, 0, 0);
  return d;
}

function getSelectionWindow(deadline) {
  const closesAt = new Date(deadline);
  const opensAt = new Date(closesAt.getTime() - 24 * 60 * 60 * 1000);
  return { opensAt, closesAt };
}

async function ensureUpcomingSessions() {
  const today = startOfToday();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const messes = await prisma.mess.findMany();
  for (const mess of messes) {
    for (const date of [today, tomorrow]) {
      for (const mealType of ["breakfast", "lunch", "dinner"]) {
        await prisma.mealSession.upsert({
          where: { mealType_sessionDate_messId: { mealType, sessionDate: date, messId: mess.id } },
          create: {
            mealType,
            sessionDate: date,
            messId: mess.id,
            deadline: mealDeadline(date, mealType),
          },
          update: {},
        });
      }
    }
  }
}

module.exports = { ensureUpcomingSessions, startOfToday, mealDeadline, getSelectionWindow };
