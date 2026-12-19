const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
})[c]);
const labels = { github: "GitHub", linkedin: "LinkedIn", website: "Website" };
export function publicPage(p, origin) {
  const e = escape;
  const initials = p.fullName.split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase();
  const skills = p.skills.map(s=>`<li><span>${e(s)}</span></li>`).join("");
  const links = p.socialLinks.map(l=>`<a class="btn" href="${e(l.url)}" target="_blank" rel="noopener noreferrer">${e(labels[l.platform] || l.platform)}</a>`).join("");
  const email = p.showEmail && p.contactEmail ? `<a class="btn btn-primary" href="mailto:${e(p.contactEmail)}" title="${e(p.contactEmail)}">Email me</a>` : "";
  return `<!doctype html><html lang="en" data-accent="${e(p.accent)}"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${e(p.fullName)} · ${e(p.title)} | DevIdentity</title>
    <meta name="description" content="${e(p.biography.slice(0,160))}">
    <meta property="og:title" content="${e(p.fullName)} | DevIdentity">
    <meta property="og:description" content="${e(p.biography.slice(0,160))}">
    <meta property="og:url" content="${e(origin+p.path)}">
    <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;700&display=swap">
    <script src="/js/theme-init.js"></script><link rel="stylesheet" href="/css/themes.css">
    <link rel="stylesheet" href="/css/styles.css"><link rel="stylesheet" href="/css/responsive.css">
    <link rel="stylesheet" href="/css/accounts.css"><link rel="stylesheet" href="/css/design.css"><script type="module" src="/js/public.js"></script>
    </head><body><header class="site-header">
    <div class="header-inner">
      <a class="brand" href="https://yobrabrayanbar.github.io/DevIdentity/" data-theme-link><img class="brand-mark" src="/css/brand.svg" alt="" width="36" height="36"><span class="brand-word">Dev<b>Identity</b><span class="brand-dot">.</span></span></a>
      <div class="header-actions">
        <nav class="site-nav" aria-label="Account navigation">
          <a class="btn btn-primary" href="/app#register" data-theme-link>Create yours</a>
        </nav>
        <button class="theme-toggle" type="button" aria-label="Dark theme" aria-pressed="false" hidden>Theme</button>
      </div>
    </div>
  </header>
    <main class="page"><article class="profile-card"><div class="card-banner" aria-hidden="true"><span class="banner-label">DEVELOPER PROFILE</span></div>
    <div class="card-content"><header class="identity"><div class="avatar">${e(initials)}</div><div class="availability"><span class="status-dot"></span> Published profile</div><div class="identity-details">
    <h1 class="name">${e(p.fullName)}</h1><p class="role">${e(p.title)}</p><p class="location">${e(p.location)}</p></div></header>
    <section class="profile-section"><h2>About</h2><p class="intro">${e(p.biography)}</p></section>
    <section class="profile-section"><h2>Technical skills</h2><ul class="skills">${skills}</ul></section>
    ${p.interests ? `<section class="profile-section"><h2>Interests</h2><p class="intro">${e(p.interests)}</p></section>` : ""}
    ${p.technologies ? `<section class="profile-section"><h2>Technologies</h2><p class="intro">${e(p.technologies)}</p></section>` : ""}
    ${email || links ? `<section class="profile-section"><h2>Contact &amp; links</h2><div class="contact-row">${email}${links}</div></section>` : ""}
    </div></article><footer class="site-footer">Made with <strong>DevIdentity</strong></footer></main></body></html>`;
}
