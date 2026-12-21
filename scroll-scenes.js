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
  const main = sequence.closest("main");
  const stageLayer = main.querySelector("[data-sculpture-stage]");
  const canvas = stageLayer.querySelector("[data-scroll-sculpture]");
  const stage = stageLayer.querySelector(".service-sequence__sticky");
  const signalCanvas = main.querySelector("[data-finale-signal]");
  const approach = main.querySelector(".finale-approach");
  const approachFrame = approach.querySelector(".finale-approach__grid");
  const contact = main.querySelector(".finale-contact");
  const contactStage = contact.querySelector("[data-finale-scene]");
  const plan = approach.querySelector(".finale-plan");
  const firstMilestone = plan.querySelector(".finale-plan__stop");
  const steps = approach.querySelector(".finale-steps");
  const photo = contactStage.querySelector(".finale-contact__image");
  const chapters = [...sequence.querySelectorAll(".service-study")];
  const chapterFrames = chapters.map(chapter => chapter.querySelector(".service-study__inner"));
  const readingFrames = [...chapterFrames, approachFrame];
  const tour = document.querySelector(".exploration");
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const lastChapter = chapters.length - 1;
  const ease = (value, start, end) => {
    const t = clamp((value - start) / (end - start));
    return t * t * (3 - 2 * t);
  };
  let sculpture;
  let signal;
  let projection;
  let renderedAt = null;
  let enabled = false;
  let loading = false;
  let unavailable = false;
  let contextLost = false;
  let resize = true;
  let frame = 0;
  let displayedProgress = null;
  let previousTime = 0;
  let chapterLine = 0;
  let studyHolds = [];

  function measureReadingFrames() {
    const stageHeight = innerHeight - chapterLine;
    const heights = readingFrames.map(content => content.offsetHeight);
    readingFrames.forEach((content, index) => {
      const style = content.parentElement.style;
      const height = `${heights[index]}px`;
      if (height !== style.getPropertyValue("--reading-height")) style.setProperty("--reading-height", height);
    });
    // Let tall studies scroll far enough to show their photo before the next shape starts moving.
    studyHolds = chapterFrames.map((content, index) => {
      const sectionInset = parseFloat(getComputedStyle(chapters[index]).paddingTop);
      const settlingDistance = Math.max(0, heights[index] + sectionInset + 14 - stageHeight);
      return Math.min(stageHeight * .63, settlingDistance + stageHeight * .34);
    });
  }

  function setProgress(element, property, progress) {
    const value = progress.toFixed(4);
    if (element.style.getPropertyValue(property) !== value) element.style.setProperty(property, value);
  }

  function paintStudies({ chapter, seated }, progress) {
    chapters.forEach((article, index) => {
      const visibility = index < chapter ? 1 : index === chapter ? seated : 0;
      const leaving = clamp(progress - index);
      const nextSeated = index + 1 < chapter ? 1 : index + 1 === chapter ? seated : 0;
      // The photo starts to drift with the parts, then leaves as the next shape locks.
      const photoExit = index === lastChapter
        ? ease(leaving, .24, .87)
        : .44 * ease(leaving, .31, .67) + .56 * ease(nextSeated, .02, .96);
      setProgress(article, "--study-seated", visibility);
      setProgress(article, "--study-title-exit", ease(leaving, .13, .57));
      setProgress(article, "--study-details-exit", ease(leaving, .24, .73));
      setProgress(article, "--study-photo-exit", photoExit);
    });
  }

  function showStage() {
    const active = enabled && Boolean(sculpture) && !contextLost;
    const layoutChanges = active !== sequence.hasAttribute("data-sculpture-ready");
    const linkedSection = layoutChanges
      ? [...chapters, approach, contact].find(section => location.hash === `#${section.id}`)
      : null;
    const scrollInset = linkedSection ? parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) : 0;
    const preserveLink = linkedSection && Math.abs(linkedSection.getBoundingClientRect().top - scrollInset) < 2;
    sequence.toggleAttribute("data-sculpture-ready", active);
    stageLayer.toggleAttribute("data-sculpture-stage-active", active);
    main.toggleAttribute("data-finale-motion", active && Boolean(signal));
    if (active) {
      chapterLine = parseFloat(getComputedStyle(stage).top) + 1;
      measureReadingFrames();
    }
    if (preserveLink) window.scrollBy(0, linkedSection.getBoundingClientRect().top - scrollInset);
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
      if (sculpture) signal = window.createAmbrosiaFinaleSignal?.(signalCanvas);
      showStage();
    } catch {
      unavailable = true;
    } finally {
      loading = false;
    }
  }

  function revealFinale(transfer, arrival, approachRect, contactRect) {
    setProgress(stageLayer, "--sculpture-opacity", 1 - ease(transfer, .12, .78));
    setProgress(approach, "--finale-reveal", ease(transfer, .22, .94));
    setProgress(approach, "--finale-exit", ease(arrival, .11, .69));
    setProgress(contactStage, "--finale-reveal", ease(arrival, .18, .96));
    const traceVisible = Boolean(signal && projection && transfer > 0);
    signalCanvas.toggleAttribute("data-signal-visible", traceVisible);
    if (!traceVisible) return;

    const frame = canvas.getBoundingClientRect();
    signal.render({
      origin: {
        x: frame.left + projection.x * frame.width,
        y: frame.top + projection.y * frame.height,
      },
      approach: approachRect,
      contact: contactRect,
      plan: plan.getBoundingClientRect(),
      milestone: firstMilestone.getBoundingClientRect(),
      steps: steps.getBoundingClientRect(),
      photo: photo.getBoundingClientRect(),
      transfer,
      arrival,
    });
  }

  function draw(time) {
    frame = 0;
    if (!enabled || contextLost || document.hidden || document.body.hasAttribute("data-world-open")) {
      previousTime = 0;
      return;
    }
    const rect = sequence.getBoundingClientRect();
    if (!sculpture) {
      if (contact.getBoundingClientRect().bottom > 0 && rect.top < innerHeight + 480) loadSculpture();
      return;
    }
    const contactRect = contact.getBoundingClientRect();
    if (contactRect.bottom <= 0 || rect.top >= innerHeight) {
      signalCanvas.removeAttribute("data-signal-visible");
      displayedProgress = null;
      previousTime = 0;
      return;
    }

    if (resize) {
      stageLayer.style.setProperty("--sculpture-start", `${rect.top - main.getBoundingClientRect().top}px`);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      sculpture.resize(width, height, Math.min(devicePixelRatio || 1, 1.7));
      signal?.resize(signalCanvas.clientWidth, signalCanvas.clientHeight, Math.min(devicePixelRatio || 1, 1.5));
      chapterLine = parseFloat(getComputedStyle(stage).top) + 1;
      measureReadingFrames();
      resize = false;
      displayedProgress = null;
      renderedAt = null;
    }

    const chapterTops = chapters.map(chapter => chapter.getBoundingClientRect().top);
    const span = chapterTops.findLastIndex(top => top <= chapterLine);
    const approachRect = approach.getBoundingClientRect();
    const stageHeight = innerHeight - chapterLine;
    let progress;
    if (span < 0) {
      progress = -clamp((chapterTops[0] - chapterLine) / (innerHeight - chapterLine));
    } else if (span < lastChapter) {
      const distance = chapterTops[span + 1] - chapterTops[span];
      const hold = Math.min(studyHolds[span], distance * .37);
      const arrival = distance - stageHeight * .045;
      progress = span + clamp((chapterLine - chapterTops[span] - hold) / Math.max(1, arrival - hold));
    } else {
      const entrySpan = stageHeight * 1.14;
      const fromDish = approachRect.top - chapterTops[lastChapter] - studyHolds[lastChapter];
      const fromApproach = contactRect.top - approachRect.top - stageHeight * .20;
      const entering = (top, distance) => clamp(1 - (top - chapterLine) / Math.max(1, Math.min(entrySpan, distance)));
      progress = lastChapter + entering(approachRect.top, fromDish) + entering(contactRect.top, fromApproach);
    }
    if (progress === displayedProgress && progress <= lastChapter) {
      previousTime = 0;
      return;
    }

    const interval = previousTime ? Math.min(time - previousTime, 48) : 16.7;
    const distanceToTarget = displayedProgress === null ? 0 : progress - displayedProgress;
    displayedProgress = Math.abs(distanceToTarget) <= .002
      ? progress
      : displayedProgress + distanceToTarget * (1 - Math.exp(-interval / 96));

    const sculptureProgress = Math.min(displayedProgress, lastChapter + 1);
    if (sculptureProgress !== renderedAt) {
      const sample = sculpture.render(sculptureProgress);
      paintStudies(sample, sculptureProgress);
      projection = sample.signal;
      renderedAt = sculptureProgress;
    }
    setProgress(stageLayer, "--sculpture-progress", clamp(displayedProgress / lastChapter));
    const closing = displayedProgress - lastChapter;
    revealFinale(clamp(closing), clamp(closing - 1), approachRect, contactRect);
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
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(changeSize);
    observer.observe(main);
    observer.observe(sequence);
    readingFrames.forEach(content => observer.observe(content));
  }
  setStage();
})();
