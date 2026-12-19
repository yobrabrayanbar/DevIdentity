import bcrypt from "bcryptjs";
import { randomUUID, randomBytes } from "node:crypto";
import { pool, transaction } from "./db.js";
import { HttpError } from "./errors.js";
const dummyHash = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
export async function registerUser({fullName, email, username, password}) {
  const passwordHash = await bcrypt.hash(password, 12);
  const id = randomUUID();
  await transaction(async db => {
    await db.query("INSERT INTO users(id,full_name,email,username,password_hash) VALUES($1,$2,$3,$4,$5)", [id,fullName,email,username,passwordHash]);
    await db.query("INSERT INTO profiles(id,user_id,contact_email) VALUES($1,$2,$3)", [randomUUID(),id,email]);
  });
  return id;
}
export async function authenticate({identifier, password}) {
  const { rows } = await pool.query("SELECT id,password_hash FROM users WHERE email=$1 OR username=$1", [identifier.toLowerCase()]);
  if (Buffer.byteLength(password, "utf8") > 72) throw new HttpError(401, "Invalid email, username or password.");
  const match = await bcrypt.compare(password, rows[0]?.password_hash || dummyHash);
  if (!match || !rows[0]) throw new HttpError(401, "Invalid email, username or password.");
  return rows[0].id;
}
