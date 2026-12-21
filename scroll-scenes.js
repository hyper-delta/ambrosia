(() => {
  const moving = matchMedia("(prefers-reduced-motion: no-preference)");
  const desktopStage = matchMedia("(min-width: 950px) and (min-height: 530px)");
  const reveals = [...document.querySelectorAll("[data-scroll-reveal]")];

  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.setAttribute("data-scroll-active", "");
        revealObserver.unobserve(target);
      }
    }, { rootMargin: "0px 0px -12% 0px" });

    function configureReveals() {
      revealObserver.disconnect();
      for (const item of reveals) {
        if (!moving.matches) {
          item.removeAttribute("data-scroll-pending");
        } else if (!item.hasAttribute("data-scroll-active")) {
          if (item.getBoundingClientRect().top < innerHeight * .88) {
            item.setAttribute("data-scroll-active", "");
          } else {
            item.setAttribute("data-scroll-pending", "");
            revealObserver.observe(item);
          }
        }
      }
    }

    moving.addEventListener("change", configureReveals);
    configureReveals();
  }

  const sequence = document.querySelector("[data-service-sequence]");
  if (!sequence || !window.loadAmbrosiaThree || !window.createAmbrosiaScrollSculpture) return;
  const canvas = sequence.querySelector("[data-scroll-sculpture]");
  const stage = sequence.querySelector(".service-sequence__sticky");
  const chapters = [...sequence.querySelectorAll(".service-study")];
  const revealed = new Array(chapters.length).fill(null);
  const tour = document.querySelector(".exploration");
  const clamp = (value) => Math.min(1, Math.max(0, value));
  let sculpture;
  let enabled = false;
  let loading = false;
  let unavailable = false;
  let contextLost = false;
  let resize = true;
  let frame = 0;
  let displayedProgress = null;
  let previousTime = 0;
  let chapterLine = 0;

  function revealChapter({ chapter, seated }) {
    chapters.forEach((article, index) => {
      const value = index < chapter ? "1" : index === chapter ? seated.toFixed(4) : "0";
      if (value === revealed[index]) return;
      revealed[index] = value;
      article.style.setProperty("--study-seated", value);
    });
  }

  function showStage() {
    sequence.toggleAttribute("data-sculpture-ready", enabled && Boolean(sculpture) && !contextLost);
    changeSize();
  }

  async function loadSculpture() {
    if (loading || unavailable) return;
    loading = true;
    try {
      const THREE = await window.loadAmbrosiaThree();
      if (!enabled) return;
      sculpture = window.createAmbrosiaScrollSculpture(canvas, THREE);
      unavailable = !sculpture;
      showStage();
    } catch {
      unavailable = true;
    } finally {
      loading = false;
    }
  }

  function draw(time) {
    frame = 0;
    if (!enabled || contextLost || document.hidden || document.body.hasAttribute("data-world-open")) {
      previousTime = 0;
      return;
    }
    const rect = sequence.getBoundingClientRect();
    if (!sculpture) {
      if (rect.bottom > 0 && rect.top < innerHeight + 480) loadSculpture();
      return;
    }
    if (rect.bottom <= 0 || rect.top >= innerHeight) {
      displayedProgress = null;
      previousTime = 0;
      return;
    }

    if (resize) {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      sculpture.resize(width, height, Math.min(devicePixelRatio || 1, 1.7));
      chapterLine = parseFloat(getComputedStyle(stage).top) + 1;
      resize = false;
      displayedProgress = null;
    }

    const chapterTops = chapters.map(chapter => chapter.getBoundingClientRect().top);
    const span = chapterTops.findLastIndex(top => top <= chapterLine);
    let progress;
    if (span < 0) {
      progress = -clamp((chapterTops[0] - chapterLine) / (innerHeight - chapterLine));
    } else {
      const distance = chapterTops[span + 1] - chapterTops[span];
      progress = span + (distance > 0 ? clamp((chapterLine - chapterTops[span]) / distance) : 0);
    }
    if (progress === displayedProgress) {
      previousTime = 0;
      return;
    }

    const interval = previousTime ? Math.min(time - previousTime, 48) : 16.7;
    const distanceToTarget = displayedProgress === null ? 0 : progress - displayedProgress;
    displayedProgress = Math.abs(distanceToTarget) <= .002
      ? progress
      : displayedProgress + distanceToTarget * (1 - Math.exp(-interval / 57));

    revealChapter(sculpture.render(displayedProgress));
    sequence.style.setProperty("--sculpture-progress", clamp(displayedProgress / (chapters.length - 1)).toFixed(4));
    previousTime = displayedProgress === progress ? 0 : time;
    if (previousTime) requestDraw();
  }

  function requestDraw() {
    if (enabled && !frame && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function changeSize() {
    resize = true;
    requestDraw();
  }

  function setStage() {
    enabled = moving.matches && desktopStage.matches;
    showStage();
  }

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    contextLost = true;
    showStage();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    showStage();
  });
  window.addEventListener("scroll", requestDraw, { passive: true });
  window.addEventListener("resize", changeSize, { passive: true });
  window.addEventListener("pageshow", changeSize);
  document.addEventListener("visibilitychange", requestDraw);
  tour?.addEventListener("world:closed", requestDraw);
  moving.addEventListener("change", setStage);
  desktopStage.addEventListener("change", setStage);
  setStage();
})();
