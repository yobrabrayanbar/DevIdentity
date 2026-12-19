import express from "express";
import helmet from "helmet";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { pool } from "./db.js";
import { api } from "./routes.js";
import { csrfProtection } from "./sessions.js";
import { errorHandler, HttpError } from "./errors.js";
import { validPublicName } from "./controllers.js";
import { publicProfile } from "./profile-service.js";
import { publicPage } from "./public-page.js";
const root = fileURLToPath(new URL("../", import.meta.url));
export const app = express();
app.disable("x-powered-by");
if (config.trustProxy) app.set("trust proxy", config.trustProxy);
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "https://fonts.googleapis.com"], fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
  imgSrc: ["'self'","data:"], objectSrc: ["'none'"], baseUri: ["'self'"], frameAncestors: ["'none'"]
} }, strictTransportSecurity: config.production ? undefined : false }));
app.use(express.json({ limit: "32kb" }));
app.use("/api", csrfProtection, api);
app.use("/api", (req,res,next) => next(new HttpError(404,"Endpoint not found.")));
app.get("/health", async (req,res) => {
  await pool.query("SELECT 1");
  res.json({ status: "ok" });
});
app.use("/css", express.static(root + "css", { dotfiles: "deny" }));
app.use("/js", express.static(root + "js", { dotfiles: "deny" }));
app.get("/", (req,res) => res.sendFile(root + "index.html"));
app.get("/app", (req,res) => res.sendFile(root + "app.html"));
app.get("/u/:username", async (req,res) => {
  const profile = await publicProfile(validPublicName(req.params.username));
  res.set("Cache-Control","no-store").type("html").send(publicPage(profile,config.origin));
});
app.use((req,res,next) => next(new HttpError(404,"Page not found.")));
app.use(errorHandler);
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await pool.query("SELECT 1");
  const server = app.listen(config.port, () => console.log("DevIdentity listening on", config.port));
  for (const signal of ["SIGINT","SIGTERM"]) process.on(signal, () => {
    server.close(async () => { await pool.end(); process.exit(0); });
  });
}
