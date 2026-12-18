{
  const journey = document.querySelector(".journey");
  const chapters = Array.from(journey.querySelectorAll("[data-world-chapter]"));
  const arrival = chapters[0];
  let activeChapter = -1;
  let frame = 0;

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

  window.addEventListener("scroll", requestJourney, { passive: true });
  window.addEventListener("resize", requestJourney);
  window.addEventListener("pageshow", requestJourney);
  arrival.addEventListener("world:closed", () => {
    activeChapter = -1;
    requestJourney();
  });
  requestJourney();
}
