(() => {
  const preferences = matchMedia("(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference) and (not (forced-colors: active))");
  const root = document.documentElement;
  const overlay = document.createElement("div");
  overlay.className = "site-pointer";
  overlay.setAttribute("aria-hidden", "true");
  overlay.innerHTML = `
    <canvas class="pointer-canvas"></canvas>
    <span class="pointer-needle"></span>
    <span class="pointer-datum"></span>
  `;

  const art = window.createAmbrosiaPointerArt?.(overlay.querySelector("canvas"));
  if (!art) return;
  document.body.append(overlay);

  const nativeTargets = "input, textarea, select, :disabled, [aria-disabled=true], [contenteditable]:not([contenteditable='false']), [draggable=true], .skip-link, video[controls], audio[controls]";
  const controls = "a[href], button, summary, [role=button]";
  const portals = "[data-tour-room], [data-world-enter], [data-world-guide], [data-destination], .explorer-marker";
  const viewport = "[data-exploring] [data-explorer-canvas]";
  const tones = { default: "#f2ebde", action: "#f3e9d5", portal: "#e4cf9a", view: "#e9e8d8", drag: "#e4c58f" };
  const clamp = (value) => Math.max(0, Math.min(1, value));
  const echoDuration = 325;

  let x = 0;
  let y = 0;
  let speed = 0;
  let angle = 0;
  let bearing = 0;
  let movedAt = -Infinity;
  let pressedAt = -Infinity;
  let focusedAt = -Infinity;
  let press = 0;
  let driftX = 0;
  let driftY = 0;
  let previousFrame = 0;
  let frame = 0;
  let ready = false;
  let dirty = false;
  let covered;
  let held;
  let focus;
  let surfaceMode = "off";
  let mode = "default";
  let previousMode = "default";
  let changedAt = -Infinity;
  let tone;
  let worldMode = "off";
  let worldX;
  let worldY;

  function cueWorld(nextMode, pulse = false) {
    if (!pulse && nextMode === worldMode && (nextMode === "off" || (x === worldX && y === worldY))) return;
    worldMode = nextMode;
    worldX = x;
    worldY = y;
    document.dispatchEvent(new CustomEvent("ambrosia:pointer", { detail: { x, y, mode: nextMode, speed, pulse } }));
  }

  function cover(element) {
    if (covered === element) return;
    covered?.removeAttribute("data-pointer-covered");
    covered = element;
    covered?.setAttribute("data-pointer-covered", "");
  }

  function hide() {
    cueWorld("off");
    if (surfaceMode !== "off") {
      root.removeAttribute("data-art-pointer");
      cover();
      art.clear();
    }
    surfaceMode = "off";
    mode = previousMode = "default";
    focus = undefined;
    pressedAt = focusedAt = changedAt = -Infinity;
    press = driftX = driftY = 0;
  }

  function reset() {
    ready = dirty = false;
    held = undefined;
    speed = 0;
    movedAt = -Infinity;
    previousFrame = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    hide();
  }

  function targetAtPointer() {
    if (document.querySelector("dialog[open]") || x < 0 || y < 0 || x >= root.clientWidth || y >= root.clientHeight) return;
    const element = document.elementFromPoint(x, y);
    if (!element) return;
    if (held?.view?.matches(viewport)) return { element, mode: "drag" };
    if (element.closest(nativeTargets)) return;
    const control = element.closest(controls);
    if (control) return { element, mode: control.matches(portals) ? "portal" : "action" };
    return { element, mode: element.matches(viewport) ? "view" : "default" };
  }

  function schedule() {
    if (ready && !frame) frame = requestAnimationFrame(draw);
  }

  function refresh() {
    if (!ready) return;
    dirty = true;
    schedule();
  }

  function draw(now) {
    frame = 0;
    const dt = previousFrame ? Math.max(1, Math.min(34, now - previousFrame)) : 16;
    previousFrame = now;

    const entering = surfaceMode === "off";
    if (dirty) {
      dirty = false;
      const target = targetAtPointer();
      if (!target) {
        hide();
        return;
      }
      surfaceMode = target.mode;
      if (surfaceMode !== "view") focus = undefined;
      overlay.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      cover(target.element);
      cueWorld(surfaceMode === "view" || surfaceMode === "drag" ? surfaceMode : "off");
    }
    if (surfaceMode === "off") return;

    const nextMode = surfaceMode === "view" && focus ? "signal" : surfaceMode;
    if (entering || mode !== nextMode) {
      previousMode = mode;
      mode = nextMode;
      changedAt = entering ? -Infinity : now;
      overlay.dataset.mode = mode;
    }
    const nextTone = mode === "signal" ? focus.tone : tones[mode];
    if (tone !== nextTone) {
      tone = nextTone;
      overlay.style.setProperty("--pointer-tint", tone);
    }

    const targetPressure = held ? 1 : 0;
    press += (targetPressure - press) * (1 - Math.exp(-dt / (held ? 28 : 52)));
    if (Math.abs(targetPressure - press) < .006) press = targetPressure;
    const attenuation = Math.max(0, 1 - (now - movedAt) / 110);
    const charge = clamp(speed / 1.65) * attenuation ** 1.3;
    const follow = 1 - Math.exp(-dt / 38);
    if (charge > .018) bearing += Math.atan2(Math.sin(angle - bearing), Math.cos(angle - bearing)) * follow;
    const drift = -4.7 * charge;
    driftX += (Math.cos(bearing) * drift - driftX) * follow;
    driftY += (Math.sin(bearing) * drift - driftY) * follow;
    if (!charge && Math.hypot(driftX, driftY) < .045) driftX = driftY = 0;
    const transition = clamp((now - changedAt) / 185);
    const echo = clamp((now - pressedAt) / echoDuration);
    const lock = mode === "signal" ? Math.max(0, 1 - (now - focusedAt) / 320) : 0;
    overlay.style.setProperty("--pointer-press", press.toFixed(3));
    art.draw({ mode, previousMode, transition, charge, angle: bearing, press, echo, lock, tone, driftX, driftY });
    if (entering) root.setAttribute("data-art-pointer", "");
    if (charge > 0 || driftX || driftY || press !== targetPressure || transition < 1 || echo < 1 || lock > 0) schedule();
  }

  function track(event) {
    if (!preferences.matches || event.pointerType !== "mouse") {
      if (ready) reset();
      return;
    }
    if (!event.isPrimary) return;
    if (!held && (event.buttons & 1) && event.type !== "pointerdown") {
      if (ready) reset();
      return;
    }

    const dx = event.clientX - x;
    const dy = event.clientY - y;
    if (event.type === "pointermove" && (dx || dy)) {
      const now = performance.now();
      const elapsed = now - movedAt;
      const distance = Math.hypot(dx, dy);
      const lastSpeed = elapsed < 72 ? speed : 0;
      speed = .32 * lastSpeed + .68 * Math.min(4, distance / Math.max(5, Math.min(34, elapsed)));
      if (distance > .8) {
        angle = Math.atan2(dy, dx);
        if (elapsed > 110) bearing = angle;
      }
      movedAt = now;
    }
    x = event.clientX;
    y = event.clientY;
    if (!ready) {
      ready = true;
      speed = 0;
      art.resize();
    }
    refresh();
  }

  function release(event) {
    if (held?.id !== event.pointerId) return;
    held = undefined;
    if (event.type === "pointerup") track(event);
    else refresh();
  }

  document.addEventListener("pointermove", track, { passive: true });
  document.addEventListener("pointerover", track, { passive: true });
  document.addEventListener("pointerout", (event) => {
    if (event.pointerType === "mouse" && !event.relatedTarget) reset();
  });
  document.addEventListener("pointerdown", (event) => {
    track(event);
    if (!ready || !event.isPrimary || event.button !== 0) return;
    const target = targetAtPointer();
    if (!target || target.mode === "default") {
      reset();
      return;
    }
    const view = event.target.closest(viewport);
    held = { id: event.pointerId, view };
    pressedAt = performance.now();
    if (view) cueWorld("drag", true);
    schedule();
  }, { passive: true });
  document.addEventListener("pointerup", release, { passive: true });
  document.addEventListener("lostpointercapture", release, { passive: true });
  document.addEventListener("pointercancel", reset);
  document.addEventListener("contextmenu", reset);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Tab") reset();
  }, true);
  document.addEventListener("ambrosia:pointer-focus", ({ detail }) => {
    if (!ready || surfaceMode !== "view") return;
    if (detail?.key === focus?.key) return;
    focus = detail || undefined;
    if (focus) focusedAt = performance.now();
    schedule();
  });
  window.addEventListener("blur", reset);
  window.addEventListener("scroll", refresh, { passive: true, capture: true });
  window.addEventListener("resize", () => {
    if (ready) art.resize();
    refresh();
  }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) reset(); });
  preferences.addEventListener("change", reset);

  const states = new MutationObserver(refresh);
  states.observe(document.body, { attributes: true, attributeFilter: ["data-world-open"] });
  states.observe(document.querySelector(".header-inner"), { attributes: true, attributeFilter: ["data-menu"] });
  document.querySelectorAll("dialog").forEach((dialog) => states.observe(dialog, { attributes: true, attributeFilter: ["open"] }));
})();
