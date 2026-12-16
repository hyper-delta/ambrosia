{
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  for (const inspector of document.querySelectorAll("[data-service-inspector]")) {
    const points = [...inspector.querySelectorAll(".service-notes li")];
    const pins = document.createElement("div");
    pins.className = "service-pins";
    pins.setAttribute("role", "group");
    pins.setAttribute("aria-label", "Inspect an integration point");

    const announcement = document.createElement("span");
    announcement.className = "service-announcement";
    announcement.setAttribute("role", "status");

    let selected = -1;
    const controls = points.map((point, index) => {
      const label = point.querySelector("h4").textContent;
      const horizontal = point.style.getPropertyValue("--pin-x");
      const number = String(index + 1).padStart(2, "0");
      point.dataset.index = number;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "service-pin";
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-controls", point.id);
      button.style.setProperty("--pin-x", horizontal);
      button.style.setProperty("--pin-y", point.style.getPropertyValue("--pin-y"));
      button.toggleAttribute("data-label-left", Number.parseFloat(horizontal) > 54);

      const numberLabel = document.createElement("span");
      numberLabel.textContent = number;
      numberLabel.setAttribute("aria-hidden", "true");
      const visibleLabel = document.createElement("span");
      visibleLabel.className = "service-pin-label";
      visibleLabel.textContent = label;
      visibleLabel.setAttribute("aria-hidden", "true");
      button.append(numberLabel, visibleLabel);

      button.addEventListener("click", () => select(index));
      pins.append(button);
      return button;
    });

    function select(index, announce = true) {
      if (index === selected) return;
      selected = index;

      controls.forEach((button, buttonIndex) => {
        const active = buttonIndex === selected;
        button.setAttribute("aria-pressed", String(active));
        points[buttonIndex].toggleAttribute("data-active", active);
        points[buttonIndex].setAttribute("aria-hidden", String(!active));
      });

      if (announce) {
        const point = points[index];
        announcement.textContent = controls[index].getAttribute("aria-label") + ". " + point.querySelector("p").textContent;
        if (!calm.matches) {
          point.getAnimations().forEach((animation) => animation.cancel());
          point.animate([{ opacity: .48, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], {
            duration: 230,
            easing: "ease-out",
          });
        }
      }
    }

    pins.addEventListener("keydown", (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const index = controls.indexOf(event.target);
      if (index === -1) return;

      let next;
      switch (event.key) {
        case "ArrowRight":
        case "ArrowDown":
          next = (index + 1) % controls.length;
          break;
        case "ArrowLeft":
        case "ArrowUp":
          next = (index + controls.length - 1) % controls.length;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = controls.length - 1;
          break;
        default:
          return;
      }
      event.preventDefault();
      controls[next].focus({ preventScroll: true });
      select(next);
    });

    inspector.querySelector(".service-photo").append(pins);
    inspector.append(announcement);
    inspector.querySelector("[data-inspector-instruction]").hidden = false;
    inspector.setAttribute("data-inspector-ready", "");
    select(0, false);
  }
}
