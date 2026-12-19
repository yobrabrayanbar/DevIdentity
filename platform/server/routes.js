import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import * as c from "./controllers.js";
import { requireSession } from "./sessions.js";
export const api = Router();
const authLimit = rateLimit({ windowMs: 15*60*1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false,
  message: { error: { message: "Too many attempts. Please try again later." } } });
api.post("/auth/register",authLimit,c.register);
api.post("/auth/login",authLimit,c.login);
api.post("/auth/logout",c.logout);
api.get("/auth/me",requireSession,c.me);
api.get("/auth/credentials",requireSession,c.credentials);
api.get("/profile/me",requireSession,c.me);
api.put("/profile/me",requireSession,c.update);
api.put("/profile/me/skills",requireSession,c.skills);
api.put("/profile/me/social-links",requireSession,c.links);
api.post("/profile/me/publish",requireSession,c.publish);
api.post("/profile/me/unpublish",requireSession,c.unpublish);
api.get("/profiles/:username",(req,res,next) => {
  res.set("Access-Control-Allow-Origin", "https://yobrabrayanbar.github.io");
  res.vary("Origin");
  next();
},c.publicProfile);
