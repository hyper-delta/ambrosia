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
  const linkedSections = [...chapters, approach, contact];
  const revealed = new Array(chapters.length).fill(null);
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
  let progressVelocity = 0;
  let previousTime = 0;
  let chapterLine = 0;
  let studyHolds = [];
  let readingLayout = [];
  let jumpTarget = null;

  function softenEdge(value, length) {
    if (value >= length) return value;
    const t = value / length;
    return length * t * t * (2 - t);
  }

  function pace(value) {
    const t = clamp(value);
    return t <= .5 ? softenEdge(t, .16) : 1 - softenEdge(1 - t, .16);
  }

  function measureReadingFrames() {
    const stageHeight = innerHeight - chapterLine;
    const heights = readingFrames.map(content => content.offsetHeight);
    readingFrames.forEach((content, index) => {
      const style = content.parentElement.style;
      const height = `${heights[index]}px`;
      if (height !== style.getPropertyValue("--reading-height")) style.setProperty("--reading-height", height);
    });
    readingLayout = readingFrames.map((content, index) => {
      const parentStyle = getComputedStyle(content.parentElement);
      return {
        height: heights[index],
        line: parseFloat(getComputedStyle(content).top),
        start: content.parentElement.clientTop + parseFloat(parentStyle.paddingTop),
        end: parseFloat(parentStyle.borderBottomWidth) + parseFloat(parentStyle.paddingBottom),
      };
    });
    // Let tall studies scroll far enough to show their photo before the next shape starts moving.
    studyHolds = readingLayout.slice(0, chapters.length).map(({ height, start }) => {
      const settlingDistance = Math.max(0, height + start + 14 - stageHeight);
      return Math.min(stageHeight * .63, settlingDistance + stageHeight * .34);
    });
  }

  function settleReadingFrames(chapterBounds, approachRect) {
    const shoulder = 60;
    [...chapterBounds, approachRect].forEach((bounds, index) => {
      const { line, height, start, end } = readingLayout[index];
      if (!Number.isFinite(line)) return;
      const entering = Math.max(0, bounds.top + start - line);
      const leaving = Math.max(0, line + height + end - bounds.bottom);
      // Ease into and out of the browser's sticky position over a few pixels.
      const adjustment = leaving - softenEdge(leaving, shoulder) - entering + softenEdge(entering, shoulder);
      const offset = `${adjustment.toFixed(2)}px`;
      const style = readingFrames[index].style;
      if (offset !== style.getPropertyValue("--reading-offset")) style.setProperty("--reading-offset", offset);
    });
  }

  function revealChapter({ chapter, seated }) {
    chapters.forEach((article, index) => {
      const value = index < chapter ? "1" : index === chapter ? seated.toFixed(4) : "0";
      if (value === revealed[index]) return;
      revealed[index] = value;
      article.style.setProperty("--study-seated", value);
    });
  }

  function showStage() {
    const active = enabled && Boolean(sculpture) && !contextLost;
    const layoutChanges = active !== sequence.hasAttribute("data-sculpture-ready");
    const linkedSection = layoutChanges
      ? linkedSections.find(section => location.hash === `#${section.id}`)
      : null;
    const scrollInset = linkedSection ? parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) : 0;
    const preserveLink = linkedSection && Math.abs(linkedSection.getBoundingClientRect().top - scrollInset) < 2;
    sequence.toggleAttribute("data-sculpture-ready", active);
    stageLayer.toggleAttribute("data-sculpture-stage-active", active);
    main.toggleAttribute("data-finale-motion", active && Boolean(signal));
    if (layoutChanges) displayedProgress = null;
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
    approach.style.setProperty("--finale-reveal", ease(transfer, .22, .94).toFixed(4));
    contactStage.style.setProperty("--finale-reveal", ease(arrival, .18, .96).toFixed(4));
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

  function followProgress(target, time, jump) {
    const gap = displayedProgress === null ? 0 : target - displayedProgress;
    if (jump || Math.abs(gap) <= .002 || Math.abs(gap) > .94) {
      displayedProgress = target;
      progressVelocity = 0;
      return;
    }
    // A critically damped step keeps wheel impulses from starting a shot at full speed.
    const elapsed = previousTime ? Math.min(time - previousTime, 48) / 1000 : 1 / 60;
    const response = 19;
    if (progressVelocity * gap < 0) progressVelocity = 0;
    const motion = progressVelocity - response * gap;
    const decay = Math.exp(-response * elapsed);
    const remainder = (gap - motion * elapsed) * decay;
    displayedProgress = remainder * gap > 0 ? target - remainder : target;
    progressVelocity = displayedProgress === target ? 0 : (progressVelocity - response * motion * elapsed) * decay;
  }

  function draw(time) {
    frame = 0;
    if (!enabled || contextLost || document.hidden || document.body.hasAttribute("data-world-open")) {
      previousTime = 0;
      progressVelocity = 0;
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
      progressVelocity = 0;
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
      renderedAt = null;
    }

    const chapterBounds = chapters.map(chapter => chapter.getBoundingClientRect());
    const chapterTops = chapterBounds.map(bounds => bounds.top);
    const span = chapterTops.findLastIndex(top => top <= chapterLine);
    const approachRect = approach.getBoundingClientRect();
    settleReadingFrames(chapterBounds, approachRect);
    const stageHeight = innerHeight - chapterLine;
    let progress;
    if (span < 0) {
      progress = pace(1 - (chapterTops[0] - chapterLine) / stageHeight) - 1;
    } else if (span < lastChapter) {
      const distance = chapterTops[span + 1] - chapterTops[span];
      const hold = Math.min(studyHolds[span], distance * .37);
      const arrival = distance - stageHeight * .045;
      progress = span + pace((chapterLine - chapterTops[span] - hold) / Math.max(1, arrival - hold));
    } else {
      const entrySpan = stageHeight * 1.14;
      const fromDish = approachRect.top - chapterTops[lastChapter] - studyHolds[lastChapter];
      const fromApproach = contactRect.top - approachRect.top - stageHeight * .20;
      const entering = (top, distance) => pace(1 - (top - chapterLine) / Math.max(1, Math.min(entrySpan, distance)));
      progress = lastChapter + entering(approachRect.top, fromDish) + entering(contactRect.top, fromApproach);
    }
    const linkedJump = jumpTarget && Math.abs(jumpTarget.getBoundingClientRect().top - chapterLine) < 3;
    jumpTarget = null;
    if (progress === displayedProgress && renderedAt !== null && progress <= lastChapter) {
      previousTime = 0;
      return;
    }

    followProgress(progress, time, linkedJump);

    const sculptureProgress = Math.min(displayedProgress, lastChapter + 1);
    if (sculptureProgress !== renderedAt) {
      const sample = sculpture.render(sculptureProgress);
      revealChapter(sample);
      projection = sample.signal;
      renderedAt = sculptureProgress;
    }
    stageLayer.style.setProperty("--sculpture-progress", clamp(displayedProgress / lastChapter).toFixed(4));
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
  window.addEventListener("hashchange", () => {
    jumpTarget = linkedSections.find(section => location.hash === `#${section.id}`);
    requestDraw();
  });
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
