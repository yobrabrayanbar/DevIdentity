import { pool, transaction } from "./db.js";
import { HttpError } from "./errors.js";

async function readProfile(db, condition, value, publicOnly = false) {
  const { rows } = await db.query(`
    SELECT p.*, u.full_name, u.username FROM profiles p JOIN users u ON u.id=p.user_id
    WHERE ${condition}=$1 ${publicOnly ? "AND p.is_published=true" : ""}`, [value]);
  if (!rows[0]) throw new HttpError(404, "Profile not found.");
  const p = rows[0];
  const [skills, links] = await Promise.all([
    db.query("SELECT skill_name FROM skills WHERE profile_id=$1 ORDER BY display_order", [p.id]),
    db.query("SELECT platform,url FROM social_links WHERE profile_id=$1 ORDER BY platform", [p.id])
  ]);
  return {
    fullName: p.full_name, username: p.username, title: p.professional_title,
    biography: p.biography, location: p.location, interests: p.interests,
    technologies: p.technologies, accent: p.accent_colour,
    contactEmail: publicOnly && !p.show_email ? "" : p.contact_email,
    showEmail: p.show_email, published: p.is_published,
    skills: skills.rows.map(s => s.skill_name), socialLinks: links.rows,
    path: "/u/" + p.username
  };
}
export const ownProfile = id => readProfile(pool, "p.user_id", id);
export const publicProfile = username => readProfile(pool, "u.username", username, true);

async function lockProfile(db, userId) {
  const result = await db.query("SELECT id FROM profiles WHERE user_id=$1 FOR UPDATE", [userId]);
  if (!result.rowCount) throw new HttpError(404, "Profile not found.");
  return result.rows[0].id;
}
async function replaceSkills(db, id, skills) {
  await db.query("DELETE FROM skills WHERE profile_id=$1", [id]);
  for (let i=0; i<skills.length; i++) {
    await db.query("INSERT INTO skills(profile_id,skill_name,display_order) VALUES($1,$2,$3)", [id,skills[i],i]);
  }
}
async function replaceLinks(db, id, links) {
  await db.query("DELETE FROM social_links WHERE profile_id=$1", [id]);
  for (const link of links) {
    await db.query("INSERT INTO social_links(profile_id,platform,url) VALUES($1,$2,$3)", [id,link.platform,link.url]);
  }
}
export async function updateProfile(userId, p) {
  await transaction(async db => {
    const id = await lockProfile(db, userId);
    await db.query("UPDATE users SET full_name=$1,username=$2,updated_at=now() WHERE id=$3", [p.fullName,p.username,userId]);
    await db.query(`UPDATE profiles SET professional_title=$1,biography=$2,location=$3,contact_email=$4,
      show_email=$5,interests=$6,technologies=$7,accent_colour=$8,updated_at=now() WHERE id=$9`,
      [p.title,p.biography,p.location,p.contactEmail,p.showEmail,p.interests,p.technologies,p.accent,id]);
    await replaceSkills(db,id,p.skills);
    await replaceLinks(db,id,p.socialLinks);
    await ensurePublishedComplete(db, id);
  });
  return ownProfile(userId);
}
async function ensurePublishedComplete(db, id, publishing = false) {
  const { rows } = await db.query(`SELECT is_published, professional_title, biography, location, show_email,contact_email,
    EXISTS(SELECT 1 FROM skills WHERE profile_id=profiles.id) AS has_skills FROM profiles WHERE id=$1`, [id]);
  const p = rows[0];
  if ((publishing || p.is_published) && (!p.professional_title || !p.biography || !p.location || !p.has_skills || (p.show_email && !p.contact_email))) {
    throw new HttpError(400, "Add a title, biography, location and at least one skill before publishing. Include an email if you display it.");
  }
}
export async function updateSkills(userId, skills) {
  await transaction(async db => {
    const id = await lockProfile(db,userId);
    await replaceSkills(db,id,skills);
    await ensurePublishedComplete(db,id);
  });
  return ownProfile(userId);
}
export async function updateLinks(userId, links) {
  await transaction(async db => {
    const id = await lockProfile(db,userId);
    await replaceLinks(db,id,links);
  });
  return ownProfile(userId);
}
export async function setPublished(userId, published) {
  await transaction(async db => {
    const id = await lockProfile(db,userId);
    if (published) await ensurePublishedComplete(db,id,true);
    await db.query("UPDATE profiles SET is_published=$1,updated_at=now() WHERE id=$2", [published,id]);
  });
  return ownProfile(userId);
}
