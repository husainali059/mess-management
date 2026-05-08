const prisma = require("../src/prisma/client");
const { startOfToday } = require("../src/services/session");

async function check() {
  const today = startOfToday();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const sessions = await prisma.mealSession.findMany({
    where: { sessionDate: { in: [today, tomorrow] } },
    orderBy: [{ sessionDate: 'asc' }, { mealType: 'asc' }]
  });

  console.log("Sessions:", JSON.stringify(sessions.map(s => ({
    mealType: s.mealType,
    sessionDate: s.sessionDate,
    deadline: s.deadline
  })), null, 2));
  await prisma.$disconnect();
}

check();
