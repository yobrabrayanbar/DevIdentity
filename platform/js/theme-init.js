// Run before stylesheets to restore the theme before the first paint.
(() => {
  const key = "devidentity-theme";
  let saved;
  try { saved = localStorage.getItem(key); } catch { /* Storage may be blocked. */ }
  const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  document.documentElement.dataset.theme =
    saved === "light" || saved === "dark" ? saved : systemDark ? "dark" : "light";
})();
