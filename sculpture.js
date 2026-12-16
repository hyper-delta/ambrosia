{
  const hero = document.querySelector(".hero");
  const artwork = hero.querySelector("[data-artwork]");
  const image = artwork.querySelector("img");
  const canvas = artwork.querySelector("canvas");
  const controls = hero.querySelector("[data-render-control]");
  const range = controls.querySelector("input[type='range']");
  const modeButtons = [...controls.querySelectorAll("[data-render-value]")];
  let reveal = Number(range.value);
  let drag;

  function setReveal(amount, snap = false) {
    reveal = Math.min(100, Math.max(0, amount));
    hero.toggleAttribute("data-snap", snap);
    hero.toggleAttribute("data-split", reveal > 0 && reveal < 100);
    hero.style.setProperty("--cut", (100 - reveal).toFixed(3) + "%");
    hero.style.setProperty("--reveal", reveal.toFixed(3) + "%");

    const percentage = Math.round(reveal);
    range.value = percentage;
    let description = percentage + "% ASCII";
    if (reveal === 0) description = "Material artwork";
    if (reveal === 100) description = "ASCII artwork";
    range.setAttribute("aria-valuetext", description);
    modeButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(Number(button.dataset.renderValue) === reveal));
    });
  }

  function activateComparison() {
    const field = window.createAsciiField?.(canvas);
    if (!field?.render(image, "#dafd79")) return;

    setReveal(reveal);
    controls.hidden = false;
    hero.dataset.artworkReady = "";

    range.addEventListener("input", () => setReveal(Number(range.value)));
    modeButtons.forEach((button) => {
      button.addEventListener("click", () => setReveal(Number(button.dataset.renderValue), true));
    });

    artwork.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, reveal, engaged: false };
    });

    artwork.addEventListener("pointermove", (event) => {
      if (drag?.id !== event.pointerId) return;
      const distance = event.clientX - drag.x;
      if (!drag.engaged) {
        const vertical = Math.abs(event.clientY - drag.y);
        if (Math.abs(distance) < Math.max(5, vertical)) return;
        drag.engaged = true;
        artwork.setPointerCapture(event.pointerId);
      }
      setReveal(drag.reveal - distance / artwork.clientWidth * 100);
    });

    function finishDrag(event) {
      if (drag?.id === event.pointerId) drag = undefined;
    }
    artwork.addEventListener("pointerup", finishDrag);
    artwork.addEventListener("pointercancel", finishDrag);
    artwork.addEventListener("lostpointercapture", finishDrag);
    artwork.addEventListener("pointerleave", (event) => {
      if (!drag?.engaged) finishDrag(event);
    });
  }

  if (image.complete) activateComparison();
  else image.addEventListener("load", activateComparison, { once: true });
}
