const bcrypt = require("bcrypt");
const prisma = require("../src/prisma/client");
const { buildQrPayload } = require("../src/services/qr");
const { ensureUpcomingSessions } = require("../src/services/session");

async function main() {
  await prisma.scanLog.deleteMany();
  await prisma.billItem.deleteMany();
  await prisma.bill.deleteMany();
  await prisma.mealTick.deleteMany();
  await prisma.mealSession.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.otpToken.deleteMany();
  await prisma.staff.deleteMany();
  await prisma.student.deleteMany();
  await prisma.mess.deleteMany();

  const messes = await Promise.all([
    prisma.mess.create({ data: { name: "Mess 1", hostels: ["A", "B", "E"] } }),
    prisma.mess.create({ data: { name: "Mess 2", hostels: ["C", "D"] } }),
    prisma.mess.create({ data: { name: "Mess 3", hostels: ["H", "J"] } }),
  ]);

  const breakfastItems = ["Paratha", "Roti", "Curd", "Chai", "Bread", "Fried Egg", "Omelette", "Salan"];
  for (const name of breakfastItems) {
    await prisma.menuItem.create({ data: { name, mealType: "breakfast", price: 10, dayType: "both" } });
  }
  await prisma.menuItem.create({ data: { name: "Lunch Meal", mealType: "lunch", price: 60, dayType: "both" } });
  await prisma.menuItem.create({ data: { name: "Dinner Meal", mealType: "dinner", price: 60, dayType: "both" } });

  const pass = await bcrypt.hash("admin123", 12);
  await prisma.staff.create({ data: { name: "admin", messId: messes[0].id, passwordHash: pass, role: "admin" } });

  for (let i=0;i<3;i++) {
    const staffPass = await bcrypt.hash("staff123",12);
    await prisma.staff.create({ data: { name: `staff${i+1}`, messId: messes[i].id, passwordHash: staffPass, role: "staff" } });
  }

  const hostels = ["A","B","E","C","D","H","J","A","C","H"];
  for (let i=0;i<10;i++) {
    const hostel=hostels[i];
    const mess = messes.find((m)=>m.hostels.includes(hostel));
    const student = await prisma.student.create({ data: { rollNumber: `22F-${100+i}`, name: `Student ${i+1}`, hostel, messId: mess.id, passwordHash: await bcrypt.hash("student123",12), qrSecret:"seed" } });
    const qrPayload = buildQrPayload(student.id, process.env.QR_SECRET_KEY || "very_secret_key");
    await prisma.student.update({ where: { id: student.id }, data: { qrPayload } });
  }

  await ensureUpcomingSessions();
}

main().then(()=>{console.log("seeded"); process.exit(0);}).catch((e)=>{console.error(e); process.exit(1);});
