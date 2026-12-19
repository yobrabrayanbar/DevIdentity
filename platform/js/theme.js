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

  function applyTheme(next) {
    theme = next;
    document.documentElement.dataset.theme = next;
    button.setAttribute("aria-pressed", String(next === "dark"));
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
