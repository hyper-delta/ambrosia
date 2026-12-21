(() => {
  const tour = document.querySelector(".exploration");
  const entry = tour.querySelector("[data-world-enter]");
  const status = tour.querySelector("[data-tour-status]");
  const dependencies = [
    "assets/pbr-textures.js",
    "exploration-materials.js",
    "exploration-architecture.js",
    "exploration-passage.js",
    "exploration-av.js",
    "exploration-broadcast.js",
    "exploration-telecom.js",
    "exploration-systems.js",
    "exploration-fibre.js",
    "exploration-interactions.js",
    "exploration-controls.js",
    "exploration-pointer.js",
  ];
  const canPreload = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  let preparation;
  let ready = false;
  let unavailable = false;
  let pending;
  let hoverTimer;
  let threeScript;

  function loadScript(path) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = path;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Could not load " + path));
      document.head.append(script);
    });
  }

  window.loadAmbrosiaThree = function loadAmbrosiaThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    threeScript ??= loadScript("vendor/three.bundle.js").then(() => window.THREE).catch(error => {
      threeScript = undefined;
      throw error;
    });
    return threeScript;
  };

  function startRuntime() {
    return new Promise((resolve, reject) => {
      const lifetime = new AbortController();
      const { signal } = lifetime;
      const timer = setTimeout(() => finish(new Error("The 3D tour took too long to start.")), 30000);

      function finish(error) {
        clearTimeout(timer);
        lifetime.abort();
        if (error) reject(error);
        else resolve();
      }

      tour.addEventListener("world:runtime-ready", () => finish(), { once: true, signal });
      tour.addEventListener("world:runtime-unavailable", () => finish(new Error("The 3D renderer is unavailable.")), { once: true, signal });
      loadScript("exploration.js").catch(finish);
    });
  }

  function loadTour() {
    if (!preparation) {
      preparation = Promise.all([window.loadAmbrosiaThree(), ...dependencies.map(loadScript)]).then(startRuntime).then(() => {
        ready = true;
        return true;
      }).catch(() => {
        unavailable = true;
        return false;
      });
    }
    return preparation;
  }

  function endPending() {
    if (!pending) return;
    pending.trigger.removeAttribute("aria-busy");
    pending = undefined;
    status.textContent = "";
  }

  function enter(request) {
    const { room, trigger } = request;
    tour.dispatchEvent(new CustomEvent("world:activate", { detail: { room, trigger } }));
  }

  entry.hidden = false;
  entry.addEventListener("pointerenter", () => {
    if (!canPreload.matches || navigator.connection?.saveData) return;
    hoverTimer = setTimeout(loadTour, 220);
  });
  entry.addEventListener("pointerleave", () => clearTimeout(hoverTimer));
  window.addEventListener("hashchange", endPending);
  window.addEventListener("pagehide", endPending);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") endPending();
  });

  document.addEventListener("click", async (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const trigger = event.target.closest("[data-world-enter], [data-tour-room]");
    if (!trigger) return;
    if (unavailable || tour.hasAttribute("data-world-lost")) {
      status.textContent = "The 3D tour is unavailable in this browser. The capabilities are available below.";
      if (trigger !== entry) return;
      event.preventDefault();
      status.tabIndex = -1;
      status.focus({ preventScroll: true });
      return;
    }
    event.preventDefault();
    const room = trigger.dataset.tourRoom || "arrival";
    const request = { room, trigger };
    endPending();
    if (ready) {
      enter(request);
      return;
    }

    pending = request;
    trigger.setAttribute("aria-busy", "true");
    status.textContent = "Loading the 3D environment…";
    const loaded = await loadTour();
    if (pending !== request) return;
    endPending();
    if (loaded) {
      enter(request);
      return;
    }
    status.textContent = "The 3D tour is unavailable in this browser. The capabilities are available below.";
    if (trigger !== entry) {
      tour.scrollIntoView({ block: "start" });
      status.tabIndex = -1;
      status.focus({ preventScroll: true });
    }
  });
})();
