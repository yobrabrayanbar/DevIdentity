import { randomBytes, createHash } from "node:crypto";
import { pool } from "./db.js";
import { config } from "./config.js";
import { HttpError } from "./errors.js";
const cookieName = "devidentity_session";
const lifetime = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = { httpOnly: true, secure: config.production, sameSite: "lax", path: "/" };
const hash = token => createHash("sha256").update(token).digest("hex");
function tokenFrom(req) {
  const entry = (req.headers.cookie || "").split(";").map(v => v.trim()).find(v => v.startsWith(cookieName + "="));
  const token = entry?.slice(cookieName.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}
export async function issueSession(res, userId) {
  const token = randomBytes(32).toString("hex");
  await pool.query("DELETE FROM sessions WHERE expires_at <= now()");
  await pool.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')", [hash(token), userId]);
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: lifetime });
}
export async function endSession(req, res) {
  const token = tokenFrom(req);
  if (token) await pool.query("DELETE FROM sessions WHERE token_hash=$1", [hash(token)]);
  res.clearCookie(cookieName, cookieOptions);
}
export async function requireSession(req, res, next) {
  const token = tokenFrom(req);
  const result = token && await pool.query("SELECT user_id FROM sessions WHERE token_hash=$1 AND expires_at > now()", [hash(token)]);
  if (!result?.rowCount) throw new HttpError(401, "Your session has expired. Please sign in.");
  req.userId = result.rows[0].user_id;
  next();
}
export function csrfProtection(req, res, next) {
  if (["GET","HEAD","OPTIONS"].includes(req.method)) return next();
  // Custom headers force a cross-origin preflight. No cross-origin access is enabled.
  if (req.get("origin") !== config.origin || req.get("x-requested-with") !== "DevIdentity" || !req.is("application/json")) {
    return next(new HttpError(403, "Request origin could not be verified."));
  }
  next();
}
