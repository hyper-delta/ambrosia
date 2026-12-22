const header = document.querySelector(".header-inner");
const menu = document.querySelector(".menu-toggle");
const nav = document.querySelector(".main-nav");
const compactHeader = matchMedia("(max-width: 720px)");

function setMenu(open) {
  header.dataset.menu = open ? "open" : "closed";
  menu.setAttribute("aria-expanded", String(open));
  menu.querySelector("[data-menu-text]").textContent = open ? "Close" : "Menu";
}

setMenu(false);
menu.hidden = false;
menu.addEventListener("click", (event) => {
  const open = header.dataset.menu !== "open";
  setMenu(open);
  if (open && !event.detail) nav.querySelector("a").focus();
});
nav.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!link || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  setMenu(false);
  if (!compactHeader.matches) return;
  const heading = document.querySelector(link.hash)?.querySelector("h1, h2");
  if (heading) requestAnimationFrame(() => {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  });
});
document.addEventListener("pointerdown", (event) => {
  if (header.dataset.menu === "open" && !header.contains(event.target)) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || header.dataset.menu !== "open") return;
  event.preventDefault();
  setMenu(false);
  menu.focus();
});
compactHeader.addEventListener("change", () => setMenu(false));

const navigation = [...nav.querySelectorAll("a")].map((link) => ({
  link,
  section: document.querySelector(link.hash),
}));
let navigationFramePending = false;

function updateNavigation() {
  navigationFramePending = false;
  document.body.toggleAttribute("data-scrolled", window.scrollY > 24);
  const marker = header.getBoundingClientRect().height + window.innerHeight * .25;
  const active = navigation.findLast(({ section }) => section.getBoundingClientRect().top <= marker);

  navigation.forEach((item) => {
    if (item === active) item.link.setAttribute("aria-current", "location");
    else item.link.removeAttribute("aria-current");
  });
}

function scheduleNavigationUpdate() {
  if (navigationFramePending) return;
  navigationFramePending = true;
  requestAnimationFrame(updateNavigation);
}

window.addEventListener("scroll", scheduleNavigationUpdate, { passive: true });
window.addEventListener("resize", scheduleNavigationUpdate);
updateNavigation();

const brief = document.querySelector(".brief-dialog");
if (typeof brief?.showModal === "function") {
  const form = brief.querySelector(".brief-form");
  const title = brief.querySelector("#brief-title");
  const status = form.querySelector(".form-status");
  const fallback = form.querySelector(".copy-fallback");
  const fallbackText = fallback.querySelector("textarea");
  const recipient = document.querySelector("[data-contact-email]").href;
  const endpoint = form.getAttribute("action");
  const submitLabel = form.querySelector("[data-brief-submit-label]");
  const copyButton = form.querySelector("[data-copy]");
  const sendControls = [...form.elements].filter(field =>
    !field.hidden && !field.readOnly && field !== copyButton);
  const service = form.elements.service;
  let opener;
  let revision = 0;
  let sending = false;

  if (endpoint) {
    brief.querySelector("#brief-description").textContent = "Tell us what you’re planning. We’ll reply to the email address you provide.";
    submitLabel.textContent = "Send project brief";
    copyButton.hidden = true;
  }

  function resetFeedback() {
    revision++;
    if (!sending) status.textContent = "";
    fallback.hidden = true;
  }

  function getBriefDetails() {
    for (const field of [form.elements.name, form.elements.description]) {
      field.setCustomValidity(field.value.trim() ? "" : "Please fill in this field.");
    }
    if (!form.reportValidity()) return null;
    const details = new FormData(form);
    for (const field of ["name", "email", "organisation", "description"]) {
      details.set(field, details.get(field).trim());
    }
    return details;
  }

  function briefSubject(details) {
    return service.selectedIndex > 0
      ? details.get("service") + " project enquiry"
      : "Systems integration project enquiry";
  }

  function draftMessage(details) {
    const organisation = details.get("organisation");
    const area = details.get("service");
    return [
      "Hello Ambrosia Infotech,",
      "",
      "I'd like to discuss a systems integration project.",
      "",
      "Name: " + details.get("name"),
      "Email: " + details.get("email"),
      ...(organisation ? ["Organisation: " + organisation] : []),
      "Area of interest: " + area,
      "",
      details.get("description"),
    ].join("\r\n");
  }

  async function sendBrief(details) {
    const failure = "We couldn’t confirm that your brief was sent. Your details are still here. Try again or email us directly.";
    details.set("subject", briefSubject(details));
    sending = true;
    for (const field of sendControls) field.disabled = true;
    submitLabel.textContent = "Sending…";
    status.textContent = "Sending your project brief.";
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: details,
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      const result = response.ok ? await response.json() : null;
      const accepted = result?.ok === true || result?.success === true || typeof result?.next === "string";
      if (response.ok && accepted && !result.error && !result.errors?.length) {
        form.reset();
        status.textContent = "Project brief submitted. Thank you.";
      } else {
        status.textContent = response.status === 429 ? "Please wait a moment and try again, or email us directly." : failure;
      }
    } catch {
      status.textContent = failure;
    } finally {
      sending = false;
      for (const field of sendControls) field.disabled = false;
      submitLabel.textContent = "Send project brief";
    }
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("[data-brief]");
    if (!link || brief.open || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    opener = link;
    const requested = link.dataset.briefService;
    if (!sending && requested && Array.from(service.options).some((option) => option.value === requested)) service.value = requested;
    resetFeedback();
    brief.showModal();
    title.focus({ preventScroll: true });
  });
  brief.querySelector("[data-close]").addEventListener("click", () => brief.close());
  brief.addEventListener("close", () => {
    if (brief.open) return;
    resetFeedback();
    if (opener?.getClientRects().length) opener.focus({ preventScroll: true });
    opener = undefined;
  });

  form.addEventListener("input", (event) => {
    event.target.setCustomValidity?.("");
    resetFeedback();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (sending) return;
    const details = getBriefDetails();
    if (!details) return;
    resetFeedback();
    if (endpoint) {
      sendBrief(details);
      return;
    }
    const subject = encodeURIComponent(briefSubject(details));
    const message = encodeURIComponent(draftMessage(details));
    status.textContent = "Review and send the draft from your email app. You can also copy the brief into webmail.";
    window.location.href = recipient + "?subject=" + subject + "&body=" + message;
  });

  copyButton.addEventListener("click", async () => {
    const details = getBriefDetails();
    if (!details) return;
    const message = draftMessage(details);
    resetFeedback();
    const copyRevision = revision;

    try {
      await navigator.clipboard.writeText(message);
      if (!brief.open || copyRevision !== revision) return;
      status.textContent = "Brief copied. Paste it into an email to Ambrosia Infotech.";
    } catch {
      if (!brief.open || copyRevision !== revision) return;
      fallback.hidden = false;
      fallbackText.value = message;
      fallbackText.focus();
      fallbackText.select();
      status.textContent = "The brief is selected below. Use your device’s copy command.";
    }
  });
}
