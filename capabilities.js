(() => {
  const directory = document.querySelector("[data-system-directory]");
  if (!directory) return;

  const preview = directory.querySelector(".systems-preview");
  const caption = preview.querySelector("[data-system-caption]");
  const links = [...directory.querySelectorAll("[data-system-preview]")];
  const shots = new Map(Array.from(preview.querySelectorAll("[data-system-shot]"), (image) => [image.dataset.systemShot, image]));
  let active = directory.querySelector("[data-previewing]");
  let requested = active;

  function show(link) {
    const id = link?.dataset.systemPreview;
    const image = shots.get(id);
    if (!image?.complete || !image.naturalWidth) return;
    active?.removeAttribute("data-previewing");
    link.setAttribute("data-previewing", "");
    preview.dataset.activeSystem = id;
    caption.textContent = image.dataset.systemShotLabel;
    active = link;
  }

  function select(link) {
    if (!link || link === requested) return;
    requested = link;
    const image = shots.get(link.dataset.systemPreview);
    if (image && !image.complete) image.loading = "eager";
    show(link);
  }

  shots.forEach((image) => image.addEventListener("load", () => {
    if (requested?.dataset.systemPreview === image.dataset.systemShot) show(requested);
  }));

  directory.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || (!event.movementX && !event.movementY)) return;
    select(event.target.closest("[data-system-preview]"));
  }, { passive: true });
  directory.addEventListener("focusin", (event) => select(event.target.closest("[data-system-preview]")));

  function followHash() {
    select(links.find((link) => link.hash === location.hash));
  }

  window.addEventListener("hashchange", followHash);
  followHash();
})();
