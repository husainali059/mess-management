const prisma = require("../prisma/client");

const dayTypes = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function getDayType(date = new Date()) {
  return dayTypes[new Date(date).getDay()];
}

function findMealMenuItem(mealType, messId, date = new Date()) {
  return prisma.menuItem.findFirst({
    where: {
      mealType,
      dayType: { in: ["both", getDayType(date)] },
      messId,
    },
  });
}

module.exports = { findMealMenuItem, getDayType };
