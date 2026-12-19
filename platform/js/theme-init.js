// Run before stylesheets to restore the theme before the first paint.
(() => {
  const key = "devidentity-theme";
  let saved;
  const url = new URL(location.href);
  const incoming = url.searchParams.get("theme");
  try {
    if (incoming === "light" || incoming === "dark") localStorage.setItem(key, incoming);
    saved = localStorage.getItem(key);
  } catch { /* Storage may be blocked. */ }
  if (incoming === "light" || incoming === "dark") {
    saved = incoming;
    url.searchParams.delete("theme");
    history.replaceState(null, "", url);
  }
  const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  document.documentElement.dataset.theme =
    saved === "light" || saved === "dark" ? saved : systemDark ? "dark" : "light";
})();
