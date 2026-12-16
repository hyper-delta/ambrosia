{
  const journey = document.querySelector(".journey");
  const chapters = Array.from(journey.querySelectorAll("[data-world-chapter]"));
  const arrival = chapters[0];
  const art = arrival.querySelector(".arrival-art");
  const responsiveLight = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  let activeChapter = -1;
  let frame = 0;
  let lightFrame = 0;
  let lightX = 0;
  let lightY = 0;

  function updateJourney() {
    frame = 0;
    if (document.body.hasAttribute("data-world-open")) return;
    const marker = innerHeight * .48;
    const index = chapters.findLastIndex((chapter) => chapter.getBoundingClientRect().top <= marker);
    const next = Math.max(0, index);
    if (next === activeChapter) return;
    activeChapter = next;
    journey.dispatchEvent(new CustomEvent("world:chapter", { bubbles: true, detail: { index: next } }));
  }

  function requestJourney() {
    if (!frame) frame = requestAnimationFrame(updateJourney);
  }

  function paintLight() {
    lightFrame = 0;
    if (arrival.hasAttribute("data-exploring")) return;
    const { left, top, width, height } = arrival.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (lightX - left) / width));
    const y = Math.max(0, Math.min(1, (lightY - top) / height));
    art.style.setProperty("--arrival-x", (x * 100).toFixed(1) + "%");
    art.style.setProperty("--arrival-y", (y * 100).toFixed(1) + "%");
    arrival.toggleAttribute("data-arrival-lit", x > .42);
  }

  function resetLight() {
    arrival.removeAttribute("data-arrival-lit");
    cancelAnimationFrame(lightFrame);
    lightFrame = 0;
  }

  arrival.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || !responsiveLight.matches || arrival.hasAttribute("data-exploring")) return;
    lightX = event.clientX;
    lightY = event.clientY;
    if (!lightFrame) lightFrame = requestAnimationFrame(paintLight);
  }, { passive: true });
  arrival.addEventListener("pointerleave", resetLight);
  arrival.addEventListener("world:activate", resetLight);
  responsiveLight.addEventListener("change", resetLight);
  window.addEventListener("scroll", requestJourney, { passive: true });
  window.addEventListener("resize", requestJourney);
  window.addEventListener("pageshow", requestJourney);
  arrival.addEventListener("world:closed", () => {
    activeChapter = -1;
    requestJourney();
  });
  requestJourney();
}
