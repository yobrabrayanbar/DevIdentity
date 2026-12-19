// Dependency-free Chromium smoke tests. Set BROWSER_PATH to Chrome or Edge.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, writeFile, mkdtemp, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = fileURLToPath(new URL("../", import.meta.url)).replace(/[\\/]$/, "");
const candidates = [
  process.env.BROWSER_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium"
].filter(Boolean);
let executable;
for (const path of candidates) {
  try { await access(path); executable = path; break; } catch {}
}
if (!executable) throw new Error("Set BROWSER_PATH to a Chrome or Edge executable.");
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    const path = resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    if (!path.startsWith(root + sep)) throw new Error("Invalid path");
    const data = await readFile(pathname === "/" && process.env.STANDALONE_HTML ? process.env.STANDALONE_HTML : path);
    res.writeHead(200, { "Content-Type": types[extname(path)] || "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const url = process.env.TEST_APP_URL || "http://127.0.0.1:" + server.address().port;
const directory = await mkdtemp(join(tmpdir(), "devidentity-test-"));
const browser = spawn(executable, [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  ...(process.env.CHROMIUM_TEST_COMPAT === "1"
    ? ["--disable-breakpad", "--disable-crash-reporter", "--no-sandbox"] : []),
  "--user-data-dir=" + directory, "--remote-debugging-port=0", "about:blank"
], { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
let browserError = "";
browser.stderr.on("data", (chunk) => { browserError += chunk.toString(); });
browser.on("error", (error) => { browserError += error.message; });
let sequence = 0;
const pending = new Map();
const errors = [];
let socket;
async function connect() {
  let endpoint;
  for (let i = 0; i < 600; i++) {
    const advertised = browserError.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (advertised) { endpoint = advertised[1]; break; }
    if (browser.exitCode !== null) break;
    try {
      const [port, path] = (await readFile(join(directory, "DevToolsActivePort"), "utf8")).trim().split("\n");
      endpoint = "ws://127.0.0.1:" + port + path;
      break;
    } catch { await new Promise((done) => setTimeout(done, 100)); }
  }
  if (!endpoint) throw new Error("Browser did not start its debugging endpoint: " + browserError.slice(-1500));
  socket = new WebSocket(endpoint);
  await new Promise((done, reject) => {
    socket.addEventListener("open", done, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject, timer } = pending.get(message.id);
      clearTimeout(timer);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
    } else if (message.method === "Runtime.exceptionThrown") {
      errors.push(message.params.exceptionDetails.text);
    }
  });
}
function command(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error("Timed out: " + method)); }, 12000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
}
try {
  await connect();
  const version = await command("Browser.getVersion");
  const { targetId } = await command("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await command("Target.attachToTarget", { targetId, flatten: true });
  const send = (method, params) => command(method, params, sessionId);
  async function evaluate(expression) {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  }
  await send("Page.enable");
  await send("Runtime.enable");
  if (process.env.TEST_ACCOUNT_UI === "1") {
    async function waitFor(expression) {
      for (let i=0; i<150; i++) {
        if (await evaluate(expression)) return;
        await new Promise(done=>setTimeout(done,100));
      }
      const state = await evaluate("({notice:document.querySelector('#notice')?.textContent, editorHidden:document.querySelector('#editor-view')?.hidden, invalid:[...document.querySelectorAll('#editor-form :invalid')].map(e=>({name:e.name,message:e.validationMessage})), publication:document.querySelector('#publication')?.textContent})");
      throw new Error("Timed out waiting for " + expression + " " + JSON.stringify(state));
    }
    await send("Page.navigate",{url:url + "/app"});
    await waitFor("!!document.querySelector('#auth-view:not([hidden])')");
    await evaluate("document.querySelector('[data-auth=register]').click()");
    const name = process.env.TEST_UI_USERNAME;
    const values = {fullName:"Browser Test",email:name+"@example.com",username:name,password:"a secure password",confirmPassword:"a secure password"};
    await evaluate(`(() => { const f=document.querySelector('#register-form'); for(const [k,v] of Object.entries(${JSON.stringify(values)})) f.elements[k].value=v; f.requestSubmit(); })()`);
    await waitFor("!!document.querySelector('#dashboard-view:not([hidden])')");
    await evaluate("document.querySelector('#edit-profile').click()");
    await evaluate("(() => { const f=document.querySelector('#editor-form'); f.elements.title.value='Engineer'; f.elements.location.value='Nairobi'; f.elements.biography.value='Building software.'; f.elements.skills.value='JavaScript'; document.querySelector('#preview-edits').click(); })()");
    await waitFor("!!document.querySelector('#preview-view:not([hidden])')");
    await evaluate("document.querySelector('#back-preview').click(); document.querySelector('#editor-form').requestSubmit()");
    await waitFor("document.querySelector('#notice').textContent === 'Profile saved.'");
    await evaluate("document.querySelector('#publish-profile').click()");
    await waitFor("document.querySelector('#publication').textContent === 'Published'");
    assert.ok((await evaluate("document.querySelector('#share-url').textContent")).endsWith("/DevIdentity/?user=" + name));
    await evaluate("document.querySelector('#publish-profile').click()");
    await waitFor("document.querySelector('#publication').textContent === 'Draft'");
    await evaluate("document.querySelector('#logout').click()");
    await waitFor("!!document.querySelector('#auth-view:not([hidden])')");
    assert.deepEqual(errors,[]);
    console.log(version.product + ": registration, editor, preview, publish, unpublish and logout UI passed");
  } else {
  async function navigate() {
    await send("Page.navigate", { url });
    for (let i = 0; i < 100; i++) {
      if (await evaluate("!!document.querySelector('.theme-toggle:not([hidden])')")) return;
      await new Promise((done) => setTimeout(done, 100));
    }
    throw new Error("Application failed to initialize");
  }
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
  await navigate();
  assert.equal(await evaluate("document.documentElement.dataset.theme"), "dark");
  assert.equal(await evaluate("document.querySelector('h1').textContent"), "Brian Baraka Muendo");
  assert.equal(await evaluate("document.querySelectorAll('.skills li').length"), 3);
  assert.equal(await evaluate("document.querySelector('#linkedin-profile').open"), false);
  await evaluate("document.querySelector('.linkedin-button').click()");
  assert.equal(await evaluate("document.querySelector('#linkedin-profile').open"), true);
  assert.equal(await evaluate("document.querySelector('.linkedin-link').href"), "https://www.linkedin.com/in/muendo-baraka-330b262a3/");
  await evaluate("document.querySelector('.dialog-close').click()");
  assert.equal(await evaluate("document.querySelector('#linkedin-profile').open"), false);
  console.log("LinkedIn summary opens on demand and closes");
  await evaluate("document.querySelector('.theme-toggle').click()");
  assert.equal(await evaluate("document.documentElement.dataset.theme"), "light");
  assert.equal(await evaluate("document.querySelector('.theme-toggle').getAttribute('aria-pressed')"), "false");
  await navigate();
  assert.equal(await evaluate("document.documentElement.dataset.theme"), "light");
  await evaluate("document.querySelector('.theme-toggle').click()");
  assert.equal(await evaluate("document.querySelector('.theme-toggle').getAttribute('aria-pressed')"), "true");
  console.log(version.product + ": system theme, toggle, persistence and profile passed");
  await command("Browser.grantPermissions", { origin: url, permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] });
  await evaluate("document.querySelector('.copy-button').click()");
  for (let i = 0; i < 30 && !(await evaluate("document.querySelector('.feedback').textContent")); i++) {
    await new Promise((done) => setTimeout(done, 100));
  }
  assert.match(await evaluate("document.querySelector('.feedback').textContent"), /copied to clipboard/);
  assert.equal(await evaluate("navigator.clipboard.readText()"), "muendobrian153@gmail.com");
  assert.equal(await evaluate("document.querySelector('.email-link').getAttribute('href')"), "mailto:muendobrian153@gmail.com");
  console.log("Clipboard write/read and mailto destination passed");
  await evaluate("document.activeElement.blur()");
  for (let i=0; i<5 && await evaluate("document.activeElement.className !== 'theme-toggle'"); i++) {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  }
  assert.equal(await evaluate("document.activeElement.className"), "theme-toggle");
  assert.equal(await evaluate("document.activeElement.matches(':focus-visible')"), true);
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  assert.equal(await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"), true);
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.theme-toggle')).transitionDuration"), "0s");
  await evaluate("Object.defineProperty(navigator, 'clipboard', {configurable:true, value:{writeText:async()=>{throw Error('denied')}}}); document.execCommand=()=>false; document.querySelector('.copy-button').click()");
  for (let i = 0; i < 30 && !(await evaluate("document.querySelector('.feedback').textContent.includes('Could not copy')")); i++) {
    await new Promise((done) => setTimeout(done, 100));
  }
  assert.match(await evaluate("document.querySelector('.feedback').textContent"), /Could not copy/);
  assert.equal(await evaluate("document.querySelector('.copy-button span').textContent"), "Copy email");
  console.log("Keyboard focus, reduced motion and clipboard failure passed");
  function luminance(hex) {
    const channels = hex.trim().replace("#", "").match(/../g).map((part) => parseInt(part, 16) / 255)
      .map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  }
  for (const theme of ["dark", "light"]) {
    if (await evaluate("document.documentElement.dataset.theme") !== theme) {
      await evaluate("document.querySelector('.theme-toggle').click()");
    }
    const tokens = await evaluate("Object.fromEntries(['--surface','--text','--secondary','--accent-soft','--accent-ink','--button','--button-text'].map(k=>[k,getComputedStyle(document.documentElement).getPropertyValue(k).trim()]))");
    for (const [foreground, background] of [["--text","--surface"],["--secondary","--surface"],["--accent-ink","--accent-soft"],["--button-text","--button"]]) {
      const values = [luminance(tokens[foreground]), luminance(tokens[background])].sort((a,b) => b-a);
      assert.ok((values[0]+0.05)/(values[1]+0.05) >= 4.5, "Low contrast: " + theme + " " + foreground);
    }
  for (const width of [320, 375, 430, 768, 1024, 1280, 1440]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
    const layout = await evaluate("({width:window.innerWidth, client:document.documentElement.clientWidth, scroll:document.documentElement.scrollWidth, clipped:[...document.querySelectorAll('.identity,.skills li,.contact-row')].some(e=>e.scrollWidth>e.clientWidth+1)})");
    assert.equal(layout.width, width);
    assert.ok(layout.scroll <= layout.client, "Horizontal overflow at " + width);
    assert.equal(layout.clipped, false, "Component overflow at " + width);
    console.log(theme + " viewport " + width + "px passed");
  }
  }
  if (process.env.SCREENSHOT_PATH) {
    const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
    await writeFile(process.env.SCREENSHOT_PATH, Buffer.from(shot.data, "base64"));
  }
  assert.deepEqual(errors, []);
  console.log("No uncaught runtime exceptions");
  }
} finally {
  socket?.close();
  browser.kill();
  server.close();
  // The directory was created by mkdtemp above and is restricted to the temp root.
  if (resolve(directory).startsWith(resolve(tmpdir()) + sep + "devidentity-test-")) {
    await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
}
