const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

async function authenticate({ user, password, secret, claims }) {
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;
  return jwt.sign(claims, secret, { expiresIn: "7d" });
}

module.exports = { authenticate };
