const { ensureUpcomingSessions } = require("../src/services/session");
const prisma = require("../src/prisma/client");

async function run() {
  try {
    console.log("Ensuring upcoming sessions...");
    await ensureUpcomingSessions();
    console.log("Done.");
  } catch (err) {
    console.error(err);
  } finally {
    await prisma.$disconnect();
  }
}

run();
