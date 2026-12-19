import "dotenv/config";

export const config = {
  port: Number(process.env.PORT || 3000),
  origin: (process.env.APP_ORIGIN || "http://localhost:3000").replace(/\/$/, ""),
  databaseUrl: process.env.DATABASE_URL,
  production: process.env.NODE_ENV === "production",
  trustProxy: Number(process.env.TRUST_PROXY || 0)
};
if (!config.databaseUrl) throw new Error("DATABASE_URL is required.");
const origin = new URL(config.origin);
if (origin.origin !== config.origin || (config.production && origin.protocol !== "https:")) {
  throw new Error("APP_ORIGIN must be an origin, using HTTPS in production.");
}
