import { initTheme } from "./theme.js";

initTheme(document.querySelector(".header-actions .theme-toggle"));

// The landing page and shared links both read published profiles from the API.
const DEFAULT_PROFILE = "muendobrian";
const params = new URLSearchParams(location.search);
const username = params.has("user") ? params.get("user") : DEFAULT_PROFILE;
const main = document.querySelector("main");
const labels = { github: "GitHub", linkedin: "LinkedIn", website: "Website" };

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function state(message, retry = false) {
  const panel = make("div", undefined, "profile-card");
  const body = make("div", undefined, "dialog-content");
  const text = make("p", message, "intro");
  text.setAttribute("role", "status");
  body.append(text);
  if (retry) {
    const button = make("button", "Retry", "btn");
    button.type = "button";
    button.addEventListener("click", loadProfile);
    body.append(button);
  }
  panel.append(body);
  main.replaceChildren(panel);
}

function renderProfile(p) {
  const card = make("article", undefined, "profile-card");
  card.dataset.accent = p.accent;
  const banner = make("div", undefined, "card-banner");
  banner.setAttribute("aria-hidden", "true");
  banner.append(make("span", "DEVELOPER PROFILE", "banner-label"));
  card.append(banner);
  const content = make("div", undefined, "card-content");
  const header = make("header", undefined, "identity");
  const initials = p.fullName.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join("").toUpperCase();
  header.append(make("div", initials, "avatar"));
  const status = make("div", undefined, "availability");
  status.append(make("span", undefined, "status-dot"), document.createTextNode("Published profile"));
  header.append(status);
  const details = make("div", undefined, "identity-details");
  details.append(make("h1", p.fullName, "name"));
  if (p.title) details.append(make("p", p.title, "role"));
  if (p.location) details.append(make("p", p.location, "location"));
  header.append(details);
  content.append(header);
  const section = title => {
    const element = make("section", undefined, "profile-section");
    element.append(make("h2", title));
    content.append(element);
    return element;
  };
  if (p.biography) section("About").append(make("p", p.biography, "intro"));
  if (p.skills.length) {
    const list = make("ul", undefined, "skills");
    p.skills.forEach(skill => list.append(make("li", skill)));
    section("Technical skills").append(list);
  }
  if (p.interests) section("Interests").append(make("p", p.interests, "intro"));
  if (p.technologies) section("Technologies").append(make("p", p.technologies, "intro"));
  const links = make("div", undefined, "contact-row");
  if (p.showEmail && p.contactEmail) {
    const link = make("a", "Email me", "btn btn-primary");
    link.href = "mailto:" + p.contactEmail;
    links.append(link);
  }
  for (const item of p.socialLinks) {
    try {
      const url = new URL(item.url);
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) continue;
      const link = make("a", labels[item.platform] || item.platform, "btn");
      link.href = url.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      links.append(link);
    } catch { /* Ignore invalid links. */ }
  }
  if (links.children.length) section("Contact & links").append(links);
  card.append(content);
  main.replaceChildren(card, make("footer", "Made with DevIdentity", "site-footer"));
  document.title = p.fullName + " | DevIdentity";
}

async function loadProfile() {
  if (!username || !/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(username)) {
    state("Profile not found.");
    return;
  }
  state("Loading published profile…");
  try {
    const response = await fetch(
      "https://devidentity-platform.onrender.com/api/profiles/" + encodeURIComponent(username),
      { credentials: "omit", cache: "no-store" }
    );
    if (response.status === 404) {
      state("This profile is unavailable or has been unpublished.");
      return;
    }
    if (!response.ok) throw new Error("Profile unavailable");
    const { data } = await response.json();
    renderProfile(data);
  } catch {
    state("The profile could not be loaded. Please try again.", true);
  }
}

loadProfile();
