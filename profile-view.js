// Published profiles are read from the public API. No account credentials are sent.
(async () => {
  const username = new URLSearchParams(location.search).get("user");
  if (!username) return;
  const exampleLink = document.querySelector('a[href="#example"]');
  if (exampleLink) exampleLink.href = location.pathname + "#example";
  const main = document.querySelector("main");
  const make = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const labels = { github: "GitHub", linkedin: "LinkedIn", website: "Website" };
  main.replaceChildren(make("p", "Loading profile…", "intro"));
  if (!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(username)) {
    main.replaceChildren(make("p", "Profile not found."));
    return;
  }
  try {
    const response = await fetch("https://devidentity-platform.onrender.com/api/profiles/" + encodeURIComponent(username), { credentials: "omit" });
    if (!response.ok) throw new Error("Profile unavailable");
    const { data: p } = await response.json();
    const card = make("article", undefined, "profile-card");
    card.dataset.accent = p.accent;
    const banner = make("div", undefined, "card-banner");
    banner.setAttribute("aria-hidden", "true");
    banner.append(make("span", "DEVELOPER PROFILE", "banner-label"));
    card.append(banner);
    const content = make("div", undefined, "card-content");
    const header = make("header", undefined, "identity");
    header.append(make("div", p.fullName.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join("").toUpperCase(), "avatar"));
    const status = make("div", undefined, "availability");
    status.append(make("span", undefined, "status-dot"), document.createTextNode("Published profile"));
    header.append(status);
    const details = make("div", undefined, "identity-details");
    details.append(make("h1", p.fullName, "name"), make("p", p.title, "role"), make("p", p.location, "location"));
    header.append(details); content.append(header);
    const section = title => {
      const el = make("section", undefined, "profile-section");
      el.append(make("h2", title)); content.append(el); return el;
    };
    section("About").append(make("p", p.biography, "intro"));
    const list = make("ul", undefined, "skills");
    p.skills.forEach(skill => list.append(make("li", skill)));
    section("Technical skills").append(list);
    if (p.interests) section("Interests").append(make("p", p.interests, "intro"));
    if (p.technologies) section("Technologies").append(make("p", p.technologies, "intro"));
    const links = make("div", undefined, "contact-row");
    if (p.showEmail && p.contactEmail) {
      const a = make("a", "Email me", "btn btn-primary"); a.href = "mailto:" + p.contactEmail; a.title = p.contactEmail; links.append(a);
    }
    for (const item of p.socialLinks) {
      try {
        const url = new URL(item.url);
        if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) continue;
        const a = make("a", labels[item.platform] || item.platform, "btn"); a.href = url.href;
        a.target = "_blank"; a.rel = "noopener noreferrer"; links.append(a);
      } catch { /* Skip invalid URLs. */ }
    }
    if (links.children.length) section("Contact & links").append(links);
    card.append(content);
    main.replaceChildren(card, make("footer", "Made with DevIdentity", "site-footer"));
    document.title = p.fullName + " | DevIdentity";
  } catch {
    const home = make("a", "Return to home", "btn");
    home.href = location.pathname;
    main.replaceChildren(make("h1", "Profile unavailable"), make("p", "This profile may be unpublished or temporarily unavailable."), home);
  }
})();
