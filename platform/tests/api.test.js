import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { randomUUID, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

test("account, ownership, publishing and security integration", { timeout: 180000 }, async t => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Set TEST_DATABASE_URL to a disposable PostgreSQL database.");
  const admin = new pg.Pool({ connectionString: url });
  const schema = "test_" + randomUUID().replaceAll("-","");
  await admin.query('CREATE SCHEMA "' + schema + '"');
  const scoped = new URL(url);
  scoped.searchParams.set("options", "-csearch_path=" + schema);
  process.env.DATABASE_URL = scoped.toString();
  process.env.APP_ORIGIN = "http://localhost:3000";
  process.env.NODE_ENV = "test";
  process.env.TRUST_PROXY = "0";
  let server, pool;
  try {
    const db = await import("../server/db.js");
    pool = db.pool;
    await pool.query(await readFile(new URL("../server/migrations/001_initial.sql",import.meta.url),"utf8"));
    const { app } = await import("../server/index.js");
    server = app.listen(0,"127.0.0.1");
    await new Promise(resolve=>server.once("listening",resolve));
    const base = "http://127.0.0.1:" + server.address().port;
    async function request(path, {method="GET",body,cookie,origin="http://localhost:3000"}={}) {
      const headers = {};
      if (cookie) headers.cookie = cookie;
      if (method !== "GET") Object.assign(headers,{"content-type":"application/json","x-requested-with":"DevIdentity",origin});
      const res = await fetch(base + path,{method,headers,body:method === "GET" ? undefined : JSON.stringify(body ?? {})});
      const text = await res.text();
      let json; try { json = JSON.parse(text); } catch { json = null; }
      return {status:res.status,json,text,cookie:res.headers.getSetCookie()[0]?.split(";")[0]};
    }
    const register = {fullName:"Test Person",email:"a@example.com",username:"test-person",password:"a secure password",confirmPassword:"a secure password"};
    const post = (path,body,cookie) => request(path,{method:"POST",body,cookie});
    await t.test("registration validation and duplicate constraints", async () => {
      for (const change of [{email:"bad"},{password:"short",confirmPassword:"short"},{confirmPassword:"different"}]) {
        assert.equal((await post("/api/auth/register",{...register,...change})).status,400);
      }
    });
    const a = await post("/api/auth/register",register);
    assert.equal(a.status,201); assert.ok(a.cookie);
    const b = await post("/api/auth/register",{...register,email:"b@example.com",username:"other-person"});
    assert.equal(b.status,201);
    await t.test("duplicates and password storage", async () => {
      assert.equal((await post("/api/auth/register",{...register,username:"another-name"})).status,409);
      assert.equal((await post("/api/auth/register",{...register,email:"new@example.com"})).status,409);
      const hash = (await pool.query("SELECT password_hash FROM users WHERE username=$1",["test-person"])).rows[0].password_hash;
      assert.notEqual(hash,register.password); assert.match(hash,/^\$2/);
    });
    await t.test("authentication, CSRF and private drafts", async () => {
      assert.equal((await request("/api/profile/me")).status,401);
      assert.equal((await post("/api/auth/login",{identifier:"test-person",password:"wrong"})).status,401);
      assert.equal((await post("/api/auth/login",{identifier:"test-person",password:register.password})).status,200);
      assert.equal((await request("/api/profile/me",{method:"PUT",body:{},cookie:a.cookie,origin:"https://evil.example"})).status,403);
      assert.equal((await request("/api/profiles/test-person")).status,404);
      assert.equal((await request("/u/test-person")).status,404);
    });
    const p = {...a.json.data,title:"Engineer",biography:"Building software.",location:"Nairobi",skills:["JavaScript","SQL"],
      socialLinks:[{platform:"github",url:"https://github.com/example"}],showEmail:false,accent:"blue"};
    await t.test("profile updates, ownership and safe rendering", async () => {
      const put = (body,cookie) => request("/api/profile/me",{method:"PUT",body,cookie});
      assert.equal((await put(p,a.cookie)).status,200);
      assert.equal((await put({...p,fullName:"Other Person",username:"other-person",userId:"test-person"},b.cookie)).status,200);
      assert.equal((await request("/api/profile/me",{cookie:a.cookie})).json.data.fullName,"Test Person");
      assert.equal((await put({...p,socialLinks:[{platform:"website",url:"javascript:alert(1)"}]},a.cookie)).status,400);
      assert.equal((await put({...p,biography:"<script>alert(1)</script>"},a.cookie)).status,200);
    });
    await t.test("skills, links and publication lifecycle", async () => {
      assert.equal((await request("/api/profile/me/skills",{method:"PUT",body:["SQL"],cookie:a.cookie})).status,200);
      assert.equal((await request("/api/profile/me/social-links",{method:"PUT",body:[],cookie:a.cookie})).status,200);
      assert.equal((await post("/api/profile/me/publish",{},a.cookie)).status,200);
      const pub = await request("/api/profiles/test-person");
      assert.equal(pub.status,200); assert.equal(pub.json.data.contactEmail,"");
      const page = await request("/u/test-person");
      assert.equal(page.status,200); assert.ok(page.text.includes("&lt;script&gt;")); assert.ok(!page.text.includes("<script>alert(1)</script>"));
      assert.equal((await request("/u/no-such-user")).status,404);
      assert.equal((await post("/api/profile/me/unpublish",{},a.cookie)).status,200);
      assert.equal((await request("/api/profiles/test-person")).status,404);
    });
    await t.test("logout and expiration", async () => {
      assert.equal((await post("/api/auth/logout",{},a.cookie)).status,200);
      assert.equal((await request("/api/profile/me",{cookie:a.cookie})).status,401);
      const token = b.cookie.split("=")[1];
      await pool.query("UPDATE sessions SET expires_at=now()-interval '1 second' WHERE token_hash=$1",[createHash("sha256").update(token).digest("hex")]);
      assert.equal((await request("/api/profile/me",{cookie:b.cookie})).status,401);
    });
    await t.test("sensitive endpoint rate limiting", async () => {
      let status;
      for (let i=0;i<35;i++) status = (await post("/api/auth/register",{})).status;
      assert.equal(status,429);
    });
  } finally {
    if (server) await new Promise(resolve=>server.close(resolve));
    if (pool) await pool.end();
    await admin.query('DROP SCHEMA "' + schema + '" CASCADE');
    await admin.end();
  }
});
