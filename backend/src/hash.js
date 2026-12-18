// Password hasher with zero dependencies: `node src/hash.js "password"`
// Prints scrypt:salt:key (no "$", so Coolify/docker never interpolates it).
import crypto from "node:crypto";
const salt = crypto.randomBytes(12).toString("hex");
const key = crypto.scryptSync(String(process.argv[2] || ""), salt, 32).toString("hex");
console.log(`scrypt:${salt}:${key}`);
