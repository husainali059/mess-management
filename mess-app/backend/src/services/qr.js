const crypto = require("crypto");

function buildQrPayload(studentId, secretKey) {
  const signature = crypto.createHmac("sha256", secretKey).update(studentId).digest("hex");
  return Buffer.from(`${studentId}|${signature}`).toString("base64");
}

function verifyQrPayload(payload, secretKey) {
  try {
    const decoded = Buffer.from(payload, "base64").toString("utf8");
    const [studentId, signature] = decoded.split("|");
    if (!studentId || !signature) return null;
    const expected = crypto.createHmac("sha256", secretKey).update(studentId).digest("hex");
    if (expected !== signature) return null;
    return studentId;
  } catch {
    return null;
  }
}

module.exports = { buildQrPayload, verifyQrPayload };
