import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
if (!process.env.TEST_DATABASE_URL) throw new Error("Set TEST_DATABASE_URL to a migrated disposable database.");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.NODE_ENV = "test";
process.env.APP_ORIGIN = "http://localhost:3000";
const { app } = await import("../server/index.js");
const { config } = await import("../server/config.js");
const { pool } = await import("../server/db.js");
const username = "ui-test-" + randomUUID().replaceAll("-","").slice(0,16);
const server = app.listen(0,"127.0.0.1");
await new Promise(done=>server.once("listening",done));
config.origin = "http://127.0.0.1:" + server.address().port;
try {
  const child = spawn(process.execPath,["tests/browser-check.mjs"],{stdio:"inherit",env:{...process.env,
    TEST_ACCOUNT_UI:"1",TEST_APP_URL:config.origin,TEST_UI_USERNAME:username}});
  const code = await new Promise((done,reject)=>{child.once("exit",done);child.once("error",reject);});
  if (code !== 0) process.exitCode = 1;
} finally {
  await pool.query("DELETE FROM users WHERE username=$1 AND email=$2",[username,username+"@example.com"]);
  await new Promise(done=>server.close(done));
  await pool.end();
}
