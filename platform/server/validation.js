import { z } from "zod";
export const username = z.string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/, "Use 3–30 lowercase letters, numbers or hyphens.");
const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(10, "Use at least 10 characters.").refine(v => Buffer.byteLength(v, "utf8") <= 72, "Password must be at most 72 UTF-8 bytes.");
export const registerSchema = z.object({ fullName: z.string().trim().min(2).max(100), email, username, password, confirmPassword: z.string() })
  .refine(v => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match." });
export const loginSchema = z.object({ identifier: z.string().trim().min(1).max(254), password: z.string().min(1).max(100) });
const text = (max) => z.string().trim().max(max);
const safeUrl = z.string().trim().max(500).refine(value => {
  try { const u = new URL(value); return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password; }
  catch { return false; }
}, "Enter a valid HTTP or HTTPS URL.");
export const skillsSchema = z.array(z.string().trim().min(1).max(60)).max(20)
  .refine(v => new Set(v.map(s => s.toLowerCase())).size === v.length, "Remove duplicate skills.");
export const linksSchema = z.array(z.object({ platform: z.enum(["github","linkedin","website"]), url: safeUrl })).max(3)
  .refine(v => new Set(v.map(x => x.platform)).size === v.length, "Use one link per platform.")
  .refine(v => v.every(({platform, url}) => {
    try {
      const host = new URL(url).hostname.toLowerCase();
      return platform === "website" || (platform === "github" && host === "github.com") ||
        (platform === "linkedin" && ["linkedin.com","www.linkedin.com"].includes(host));
    } catch { return false; }
  }), "Social URLs must match their platform.");
export const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(100), username,
  title: text(100), biography: text(1200), location: text(100),
  contactEmail: z.union([email, z.literal("")]), showEmail: z.boolean(),
  interests: text(500), technologies: text(500),
  accent: z.enum(["teal","blue","purple","amber"]),
  skills: skillsSchema, socialLinks: linksSchema
});
