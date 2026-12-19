import { initTheme } from "./theme.js";
initTheme(document.querySelector("button.theme-toggle"));
const $ = selector => document.querySelector(selector);
const views = ["auth","dashboard","editor","preview"];
const editor = $("#editor-form");
let profile = null;
let previewReturn = "dashboard";
const publicUrl = username => "https://yobrabrayanbar.github.io/DevIdentity/?user=" + encodeURIComponent(username);
async function showCredentials() {
  const data = await api("/auth/credentials");
  $("#credential-username").textContent = data.username;
  $("#credential-email").textContent = data.email;
  $("#credentials-dialog").showModal();
}
function openRequestedCredentials() {
  if (location.hash === "#credentials" && !$("#credentials-dialog").open) run(showCredentials);
}
function show(view) {
  for (const name of views) $("#" + name + "-view").hidden = name !== view;
  $("#workspace").hidden = view === "auth";
  $("#logout").hidden = view === "auth";
  $("#account-initials").hidden = view === "auth";
  document.querySelectorAll("[data-view]").forEach(b => {
    if (b.dataset.view === view) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  window.scrollTo(0,0);
}
function notice(message = "") { $("#notice").textContent = message; }
async function api(path, method = "GET", body) {
  const options = { method, credentials: "same-origin", headers: {} };
  if (method !== "GET") {
    options.headers = { "Content-Type": "application/json", "X-Requested-With": "DevIdentity" };
    options.body = JSON.stringify(body ?? {});
  }
  const response = await fetch("/api" + path, options);
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && profile) { profile = null; auth("login"); }
    const error = new Error(result.error?.message || "Request failed.");
    error.fields = result.error?.fields;
    throw error;
  }
  return result.data;
}
function auth(mode) {
  show("auth");
  $("#login-form").hidden = mode !== "login";
  $("#register-form").hidden = mode !== "register";
  document.querySelectorAll("[data-auth]").forEach(b=>b.setAttribute("aria-pressed", String(b.dataset.auth === mode)));
  $("#auth-foot-label").textContent = mode === "login" ? "New here?" : "Already have an account?";
  $("#auth-foot-action").textContent = mode === "login" ? "Create an account" : "Sign in";
  $("#auth-foot-action").onclick = ()=>{notice(); auth(mode === "login" ? "register" : "login");};
}
function dashboard() {
  if (!profile) return auth("login");
  show("dashboard");
  $("#editor-view").hidden = false;
  fillEditor();
  $("#account-initials").textContent = profile.fullName.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase();
  $("#welcome").textContent = "Hi, " + profile.fullName.trim().split(/\s+/)[0];
  const checks = [profile.title,profile.biography,profile.location,profile.skills.length,profile.technologies];
  const completion = checks.filter(Boolean).length * 20;
  $("#completion").textContent = completion + "%";
  $("#completion-bar").style.width = completion + "%";
  $("#publication").textContent = profile.published ? "Published" : "Draft";
  $("#share-url").textContent = profile.published ? publicUrl(profile.username) : "Publish your profile to activate its shareable URL.";
  $("#copy-link").disabled = !profile.published;
  $("#public-link").hidden = !profile.published;
  $("#link-visibility").textContent = profile.published ? "Visible to everyone" : "Private draft";
  if (profile.published) $("#public-link").href = publicUrl(profile.username);
  else $("#public-link").removeAttribute("href");
  $("#publish-profile").textContent = profile.published ? "Unpublish" : "Publish profile";
}
function fillEditor() {
  const fields = ["fullName","username","title","location","biography","interests","technologies","accent","contactEmail"];
  for (const key of fields) editor.elements[key].value = profile[key] || "";
  editor.elements.skills.value = profile.skills.join("\n");
  editor.elements.showEmail.checked = profile.showEmail;
  for (const platform of ["github","linkedin","website"]) {
    editor.elements[platform].value = profile.socialLinks.find(l=>l.platform===platform)?.url || "";
  }
  renderLive();
}
function readEditor() {
  const f = new FormData(editor);
  const p = Object.fromEntries(["fullName","username","title","location","biography","interests","technologies","accent","contactEmail"].map(k=>[k,String(f.get(k)||"").trim()]));
  p.showEmail = f.has("showEmail");
  p.skills = String(f.get("skills")).split("\n").map(s=>s.trim()).filter(Boolean);
  p.socialLinks = ["github","linkedin","website"].filter(k=>String(f.get(k)).trim()).map(platform=>({platform,url:String(f.get(platform)).trim()}));
  return p;
}
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
const platformLabels = { github: "GitHub", linkedin: "LinkedIn", website: "Website" };
function buildCard(p, headingTag = "h1") {
  const card = element("article",undefined,"profile-card");
  card.dataset.accent = p.accent;
  const banner = element("div",undefined,"card-banner");
  banner.setAttribute("aria-hidden","true");
  banner.append(element("span","DEVELOPER PROFILE","banner-label"));
  card.append(banner);
  const content = element("div",undefined,"card-content");
  const header = element("header",undefined,"identity");
  header.append(element("div",p.fullName.split(/\s+/).slice(0,2).map(s=>s[0]||"").join("").toUpperCase(),"avatar"));
  const detail = element("div");
  detail.append(element(headingTag,p.fullName,"name"),element("p",p.title,"role"),element("p",p.location,"location"));
  const status = element("div","Profile preview","availability");
  const dot = element("span",undefined,"status-dot"); status.prepend(dot);
  header.append(status);
  detail.className = "identity-details";
  header.append(detail); content.append(header);
  for (const [title,values] of [["About",[p.biography]],["Technical skills",p.skills],["Interests",[p.interests]],["Technologies",[p.technologies]]]) {
    if (!values.some(Boolean)) continue;
    const section = element("section",undefined,"profile-section");
    section.append(element("h2",title));
    if (title === "Technical skills") {
      const list = element("ul",undefined,"skills");
      values.forEach(v=>list.append(element("li",v))); section.append(list);
    } else section.append(element("p",values[0],"intro"));
    content.append(section);
  }
  const contact = element("section",undefined,"profile-section");
  const row = element("div",undefined,"contact-row");
  if (p.showEmail && p.contactEmail) {
    const link = element("a","Email me","btn btn-primary");
    link.href = "mailto:" + p.contactEmail; link.title = p.contactEmail;
    row.append(link);
  }
  for (const item of p.socialLinks) {
    try {
      const url = new URL(item.url);
      if (!["https:","http:"].includes(url.protocol) || url.username || url.password) continue;
      const link = element("a",platformLabels[item.platform] || item.platform,"btn");
      link.href = url.href; link.target = "_blank"; link.rel = "noopener noreferrer"; row.append(link);
    } catch { /* Incomplete URLs are omitted from the preview. */ }
  }
  if (row.children.length) { contact.append(element("h2","Contact & links"),row); content.append(contact); }
  card.append(content);
  return card;
}
function renderLive() { $("#live-preview").replaceChildren(buildCard(readEditor(),"h2")); }
function preview(p, from) {
  previewReturn = from;
  $("#preview-card").replaceChildren(buildCard(p)); show("preview");
}
async function run(action, button) {
  notice();
  if (button) button.disabled = true;
  try { await action(); }
  catch (error) {
    const fields = error.fields?.fieldErrors;
    const details = fields ? Object.entries(fields).filter(([,v])=>v.length).map(([k,v])=>k + ": " + v.join(" ")).join(" ") : "";
    notice(error.message + (details ? " " + details : ""));
  } finally { if (button) button.disabled = false; }
}
document.querySelectorAll("[data-auth]").forEach(b=>b.addEventListener("click",()=>{notice(); auth(b.dataset.auth);}));
document.querySelectorAll("[data-password-toggle]").forEach(b=>b.addEventListener("change",()=>{
  b.closest("form").querySelectorAll('[name="password"],[name="confirmPassword"]').forEach(i=>i.type=b.checked?"text":"password");
}));
for (const mode of ["login","register"]) {
  $("#" + mode + "-form").addEventListener("submit",event=>{
    event.preventDefault();
    const form = event.currentTarget;
    run(async ()=>{
      profile = await api("/auth/" + mode,"POST",Object.fromEntries(new FormData(form)));
      form.reset(); dashboard(); notice(mode === "register" ? "Account created. Complete your profile to publish." : "Signed in."); openRequestedCredentials();
    },form.querySelector('[type="submit"]'));
  });
}
$("#edit-profile").onclick = ()=>{notice(); if ($("#editor-view").hidden) { fillEditor(); $("#editor-view").hidden = false; } $("#editor-view").scrollIntoView({behavior:"smooth"});};
$("#cancel-edit").onclick = ()=>{notice(); dashboard();};
$("#nav-overview").onclick = ()=>{notice(); dashboard();};
editor.addEventListener("input", renderLive);
editor.addEventListener("submit",event=>{
  event.preventDefault();
  $("#publish-profile").disabled = true;
  run(async ()=>{profile = await api("/profile/me","PUT",readEditor()); dashboard(); notice("Profile saved.");},editor.querySelector('[type="submit"]'))
    .finally(()=>{$("#publish-profile").disabled = false;});
});
$("#preview-profile").onclick = ()=>{notice(); preview(profile,"dashboard");};
$("#preview-edits").onclick = ()=>{notice(); preview(readEditor(),"editor");};
$("#back-preview").onclick = ()=>{notice(); previewReturn === "editor" ? (show("dashboard"), $("#editor-view").hidden = false, $("#editor-view").scrollIntoView()) : dashboard();};
$("#publish-profile").onclick = event=>run(async ()=>{
  profile = await api("/profile/me/" + (profile.published?"unpublish":"publish"),"POST");
  dashboard(); notice(profile.published ? "Profile published." : "Profile unpublished.");
},event.currentTarget);
$("#logout").onclick = event=>run(async ()=>{
  await api("/auth/logout","POST"); profile = null; auth("login"); notice("Signed out.");
},event.currentTarget);
$("#copy-link").onclick = event=>run(async ()=>{
  await navigator.clipboard.writeText(publicUrl(profile.username)); notice("Share link copied.");
},event.currentTarget);
$("#credentials").onclick = () => run(showCredentials);
$("#close-credentials").onclick = () => $("#credentials-dialog").close();
window.addEventListener("hashchange", () => { if (profile && location.hash === "#credentials" && !$("#credentials-dialog").open) run(showCredentials); });
try { profile = await api("/auth/me"); dashboard(); openRequestedCredentials(); }
catch (error) { auth(location.hash === "#register" ? "register" : "login"); if (error.message && !error.message.includes("expired")) notice(error.message); }
