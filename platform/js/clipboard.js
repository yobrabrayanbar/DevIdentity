async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Try the selection-based fallback if permission was denied.
    }
  }
  const previousFocus = document.activeElement;
  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true;
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.append(field);
  let copied = false;
  try {
    field.select();
    copied = typeof document.execCommand === "function" && document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    field.remove();
    previousFocus?.focus();
  }
  return copied;
}

export function initClipboard(button, emailLink, feedback) {
  let timer;
  const label = button.querySelector("span");
  const email = emailLink.getAttribute("href").slice("mailto:".length);
  button.hidden = false;
  button.addEventListener("click", async () => {
    button.disabled = true;
    clearTimeout(timer);
    try {
      const copied = await copyText(email);
      label.textContent = copied ? "Copied" : "Copy email";
      feedback.textContent = copied
        ? "Email address copied to clipboard."
        : "Could not copy. Select the email address to copy it manually.";
    } catch {
      label.textContent = "Copy email";
      feedback.textContent = "Could not copy. Select the email address to copy it manually.";
    } finally {
      button.disabled = false;
      timer = setTimeout(() => {
        label.textContent = "Copy email";
        feedback.textContent = "";
      }, 3500);
    }
  });
}
