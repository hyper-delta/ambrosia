function initializeSignalTrace(selectStage) {
  const board = document.querySelector(".signal-board");
  const tabs = [...board.querySelectorAll(".stage-tab")];
  const status = board.querySelector(".signal-playback-status");
  const controls = board.querySelector(".signal-playback");
  const button = controls.querySelector("button");
  const label = button.querySelector("[data-playback-label]");
  const holdDuration = 900;
  const travelDuration = 1100;
  const stageDuration = holdDuration + travelDuration;
  const totalDuration = stageDuration * (tabs.length - 1) + holdDuration;
  let startedAt = 0;
  let elapsed = 0;
  let selectedIndex = -1;
  let frame = 0;

  function setPlayback(state, buttonLabel, message) {
    board.dataset.playback = state;
    label.textContent = buttonLabel;
    status.textContent = message;
  }

  function drawTrace(now) {
    elapsed = Math.min(Math.max(now - startedAt, 0), totalDuration);
    const stageIndex = Math.floor(elapsed / stageDuration);
    const currentStage = tabs[stageIndex];
    if (stageIndex !== selectedIndex) {
      selectedIndex = stageIndex;
      const stageId = currentStage.getAttribute("aria-controls");
      selectStage(stageId, { animate: true });
      status.textContent = currentStage.dataset.traceStatus;
    }

    const segment = Math.max((elapsed % stageDuration - holdDuration) / travelDuration, 0);
    const progress = (stageIndex + segment) / (tabs.length - 1);
    board.style.setProperty("--trace", progress);

    if (elapsed === totalDuration) {
      setPlayback("complete", "Run trace again", "Trace complete");
    } else {
      frame = requestAnimationFrame(drawTrace);
    }
  }

  function pauseTrace() {
    cancelAnimationFrame(frame);
    setPlayback("paused", "Resume trace", "Trace paused");
  }

  button.addEventListener("click", () => {
    const state = board.dataset.playback;
    if (state === "running") {
      pauseTrace();
      return;
    }

    if (state !== "paused") {
      elapsed = 0;
      selectedIndex = -1;
    }
    startedAt = performance.now() - elapsed;
    const stage = tabs[Math.floor(elapsed / stageDuration)];
    setPlayback("running", "Pause trace", stage.dataset.traceStatus);
    drawTrace(performance.now());
  });

  const selectionObserver = new MutationObserver(() => {
    const activeIndex = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
    if (board.dataset.playback === "ready" || activeIndex === selectedIndex) return;
    cancelAnimationFrame(frame);
    setPlayback("ready", "Run signal trace", "Ready to trace");
    board.style.removeProperty("--trace");
  });
  tabs.forEach((tab) => selectionObserver.observe(tab, { attributes: true, attributeFilter: ["aria-selected"] }));

  board.addEventListener("focusin", (event) => {
    if (board.dataset.playback === "running" && !controls.contains(event.target)) pauseTrace();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && board.dataset.playback === "running") pauseTrace();
  });

  setPlayback("ready", "Run signal trace", "Ready to trace");
  status.hidden = false;
  controls.hidden = false;
}

if (typeof selectApproachStage === "function") {
  initializeSignalTrace(selectApproachStage);
}
