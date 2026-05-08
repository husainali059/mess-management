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

async function ensureTodaySessions() {
  const today = startOfToday();
  const messes = await prisma.mess.findMany();
  for (const mess of messes) {
    for (const mealType of ["breakfast", "lunch", "dinner"]) {
      await prisma.mealSession.upsert({
        where: { mealType_sessionDate_messId: { mealType, sessionDate: today, messId: mess.id } },
        create: {
          mealType,
          sessionDate: today,
          messId: mess.id,
          deadline: mealDeadline(today, mealType),
        },
        update: {},
      });
    }
  }
}

module.exports = { ensureTodaySessions, startOfToday, mealDeadline };
