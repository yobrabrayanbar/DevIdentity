const storageKey = "devidentity-theme";

function readPreference() {
  try {
    const value = localStorage.getItem(storageKey);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

export function initTheme(button) {
  const media = window.matchMedia?.("(prefers-color-scheme: dark)");
  let preference = readPreference();
  let theme = document.documentElement.dataset.theme || "light";

  const icons = {
    light: '<path d="M20.5 14.5A9 9 0 0 1 9.5 3.5a9 9 0 1 0 11 11Z"/>',
    dark: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>'
  };
  function applyTheme(next) {
    theme = next;
    document.documentElement.dataset.theme = next;
    button.setAttribute("aria-pressed", String(next === "dark"));
    button.setAttribute("aria-label", next === "dark" ? "Switch to light mode" : "Switch to dark mode");
    button.title = next === "dark" ? "Switch to light mode" : "Switch to dark mode";
    button.innerHTML = '<svg class="theme-icon" viewBox="0 0 24 24" aria-hidden="true">' + icons[next] + '</svg>';
  }

  applyTheme(theme);
  document.addEventListener("click", event => {
    const link = event.target.closest?.("a[data-theme-link]");
    if (!link) return;
    const url = new URL(link.href);
    url.searchParams.set("theme", theme);
    link.href = url.href;
  });
  button.hidden = false;
  button.addEventListener("click", () => {
    preference = theme === "dark" ? "light" : "dark";
    applyTheme(preference);
    try { localStorage.setItem(storageKey, preference); } catch { /* Keep the in-memory choice. */ }
  });
  media?.addEventListener?.("change", (event) => {
    if (!preference) applyTheme(event.matches ? "dark" : "light");
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    preference = readPreference();
    applyTheme(preference || (media?.matches ? "dark" : "light"));
  });
}
