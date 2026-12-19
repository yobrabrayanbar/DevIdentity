import { pool } from "./db.js";
import { validate, HttpError } from "./errors.js";
import { registerSchema, loginSchema, profileSchema, skillsSchema, linksSchema, username } from "./validation.js";
import { registerUser, authenticate } from "./auth-service.js";
import { issueSession, endSession } from "./sessions.js";
import * as profiles from "./profile-service.js";
const send = (res, data, status = 200) => res.status(status).json({ data });
export async function register(req,res) {
  const id = await registerUser(validate(registerSchema,req.body));
  await issueSession(res,id);
  send(res,await profiles.ownProfile(id),201);
}
export async function login(req,res) {
  const id = await authenticate(validate(loginSchema,req.body));
  await endSession(req,res);
  await issueSession(res,id);
  send(res,await profiles.ownProfile(id));
}
export async function logout(req,res) { await endSession(req,res); send(res,{ loggedOut: true }); }
export async function me(req,res) { send(res,await profiles.ownProfile(req.userId)); }
export async function update(req,res) { send(res,await profiles.updateProfile(req.userId,validate(profileSchema,req.body))); }
export async function skills(req,res) { send(res,await profiles.updateSkills(req.userId,validate(skillsSchema,req.body))); }
export async function links(req,res) { send(res,await profiles.updateLinks(req.userId,validate(linksSchema,req.body))); }
export async function publish(req,res) { send(res,await profiles.setPublished(req.userId,true)); }
export async function unpublish(req,res) { send(res,await profiles.setPublished(req.userId,false)); }
export function validPublicName(value) {
  const parsed = username.safeParse(value);
  if (!parsed.success || parsed.data !== value) throw new HttpError(404,"Profile not found.");
  return parsed.data;
}
export async function publicProfile(req,res) { send(res,await profiles.publicProfile(validPublicName(req.params.username))); }

export async function credentials(req,res) {
  const { rows } = await pool.query("SELECT email,username FROM users WHERE id=$1", [req.userId]);
  if (!rows[0]) throw new HttpError(404,"Account not found.");
  send(res,rows[0]);
}
