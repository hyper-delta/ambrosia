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
  if (!sequence || !window.createAmbrosiaScrollSculpture) return;
  const canvas = sequence.querySelector("[data-scroll-sculpture]");
  const stage = sequence.querySelector(".service-sequence__sticky");
  const chapters = [...sequence.querySelectorAll(".service-study")];
  const tour = document.querySelector(".exploration");
  const clamp = (value) => Math.min(1, Math.max(0, value));
  let sculpture;
  let enabled = false;
  let resize = true;
  let frame = 0;
  let lastProgress = -1;

  function draw() {
    frame = 0;
    if (!enabled || document.hidden || document.body.hasAttribute("data-world-open")) return;
    const rect = sequence.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= innerHeight) return;

    if (resize) {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      sculpture.resize(width, height, Math.min(devicePixelRatio || 1, 1.7));
      resize = false;
      lastProgress = -1;
    }

    const viewpoint = stage.getBoundingClientRect().top + stage.clientHeight * .5;
    const centres = chapters.map((chapter) => {
      const { top, height } = chapter.getBoundingClientRect();
      return top + height / 2;
    });
    const span = Math.max(0, centres.findLastIndex((centre) => centre <= viewpoint));
    const distance = centres[span + 1] - centres[span];
    const progress = span + (distance > 0 ? clamp((viewpoint - centres[span]) / distance) : 0);
    if (Math.abs(progress - lastProgress) < .001) return;
    lastProgress = progress;
    sculpture.render(progress);
    sequence.style.setProperty("--sculpture-progress", (progress / (chapters.length - 1)).toFixed(4));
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
    if (enabled) sculpture ??= window.createAmbrosiaScrollSculpture(canvas);
    enabled = enabled && Boolean(sculpture);
    sequence.toggleAttribute("data-sculpture-ready", enabled);
    changeSize();
  }

  window.addEventListener("scroll", requestDraw, { passive: true });
  window.addEventListener("resize", changeSize, { passive: true });
  window.addEventListener("pageshow", changeSize);
  document.addEventListener("visibilitychange", requestDraw);
  tour?.addEventListener("world:closed", requestDraw);
  moving.addEventListener("change", setStage);
  desktopStage.addEventListener("change", setStage);
  setStage();
})();
