import { initTheme } from "./theme.js";
import { initClipboard } from "./clipboard.js";

function initLinkedIn(section) {
  const button = section.querySelector(".linkedin-button");
  const dialog = document.querySelector("#linkedin-profile");
  if (typeof dialog.showModal !== "function") return;
  const link = dialog.querySelector(".linkedin-link");
  const configured = section.dataset.linkedinUrl.trim();
  if (!configured) return;
  let url;
  try { url = new URL(configured); } catch { return; }
  if (url.protocol !== "https:" || !["linkedin.com", "www.linkedin.com"].includes(url.hostname) ||
      !/^\/in\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname) || url.username || url.password) return;
  link.href = url.href;
  button.hidden = false;
  button.addEventListener("click", () => dialog.showModal());
  dialog.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => button.focus());
}

// Initialize independent controls separately so one failure cannot disable the other.
for (const initialize of [
  () => initTheme(document.querySelector("button.theme-toggle")),
  () => initClipboard(
    document.querySelector(".copy-button"),
    document.querySelector(".email-link"),
    document.querySelector(".feedback")
  ),
  () => initLinkedIn(document.querySelector(".contact")),
  () => {
    const dialog = document.querySelector("#example-details");
    document.querySelector("[data-open-example]")?.addEventListener("click", event => { event.preventDefault(); dialog.showModal(); });
    dialog?.querySelector(".dialog-close")?.addEventListener("click", () => dialog.close());
  }
]) {
  try {
    initialize();
  } catch (error) {
    console.error("DevIdentity initialization failed:", error);
  }
}
