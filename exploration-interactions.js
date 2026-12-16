window.createAmbrosiaRoomInteractions = function createAmbrosiaRoomInteractions({
  THREE, root, equipment, rooms, requestRender, motion,
}) {
  const dock = root.querySelector("[data-room-interactions]");
  const markers = root.querySelector("[data-world-markers]");
  const announcement = root.querySelector("[data-room-announcement]");
  const projected = new THREE.Vector3();
  const heading = new THREE.Vector3();
  const offset = new THREE.Vector3();
  let active;
  let hovered;

  const bays = equipment.filter(({ hotspots }) => hotspots?.length).map((bay) => {
    const room = rooms.find(({ id }) => id === bay.id);
    bay.group.updateWorldMatrix(true, true);
    const panel = document.createElement("div");
    panel.className = "explorer-action-row";
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", room.label + " controls");
    panel.hidden = true;
    const spots = bay.hotspots.map((spot) => {
      const marker = document.createElement("span");
      marker.className = "explorer-equipment-point";
      marker.setAttribute("aria-hidden", "true");
      marker.hidden = true;
      markers.append(marker);

      const button = document.createElement("button");
      button.type = "button";
      button.className = "explorer-action";
      button.dataset.roomAction = spot.id;
      button.textContent = spot.label;
      button.addEventListener("focus", () => marker.toggleAttribute("data-point-active", true));
      button.addEventListener("blur", () => marker.toggleAttribute("data-point-active", hovered?.marker === marker));
      button.addEventListener("click", () => {
        const result = spot.activate(performance.now(), motion.matches);
        if (typeof result === "string") announcement.textContent = result;
        requestRender();
      });
      panel.append(button);
      return { ...spot, point: spot.position.clone().applyMatrix4(bay.group.matrixWorld), button, marker };
    });
    dock.append(panel);
    return { room, panel, spots, effects: bay.effects || [] };
  });

  function leaveHover() {
    if (!hovered) return;
    hovered.marker.toggleAttribute("data-point-active", document.activeElement === hovered.button);
    hovered.marker.removeAttribute("data-point-hovered");
    hovered.button.removeAttribute("data-room-hover");
    hovered = undefined;
  }

  function deactivate(bay) {
    bay.panel.hidden = true;
    for (const { marker } of bay.spots) {
      marker.hidden = true;
      marker.removeAttribute("data-point-active");
    }
    for (const effect of bay.effects) effect.clear();
  }

  function setView(camera, travelling) {
    const { x, z } = camera.position;
    const next = travelling ? undefined : bays.find(({ room }) => x * room.side > 3.09 &&
      Math.abs(z - room.z) < 3.22 && root.dataset.room === room.id);
    if (next !== active) {
      leaveHover();
      if (active) {
        if (active.panel.contains(document.activeElement)) {
          root.querySelector("[data-explorer-canvas]").focus({ preventScroll: true });
        }
        deactivate(active);
      }
      active = next;
      dock.hidden = !next;
      announcement.textContent = "";
      if (next) next.panel.hidden = false;
    }
    if (!active) return;

    camera.getWorldDirection(heading);
    for (const { point, marker } of active.spots) {
      projected.copy(point).project(camera);
      const depth = offset.subVectors(point, camera.position).dot(heading);
      const visible = depth > .60 && projected.z < 1 && Math.abs(projected.x) < .88 &&
        projected.y > -.61 && projected.y < .65;
      if (marker.hidden === visible) marker.hidden = !visible;
      if (!visible) continue;
      marker.style.left = ((projected.x + 1) * 50).toFixed(2) + "%";
      marker.style.top = ((1 - projected.y) * 50).toFixed(2) + "%";
    }
  }

  function hover(ray, surfaceDepth, now) {
    if (!ray || !active || motion.matches) {
      leaveHover();
      return;
    }
    let nearest;
    let best = 1;
    for (const spot of active.spots) {
      if (!spot.hover || spot.marker.hidden) continue;
      const radius = spot.radius || .35;
      const depth = offset.subVectors(spot.point, ray.origin).dot(ray.direction);
      if (depth <= 0 || depth > surfaceDepth + radius) continue;
      const score = ray.distanceSqToPoint(spot.point) / (radius * radius);
      if (score >= best) continue;
      nearest = spot;
      best = score;
    }
    if (nearest === hovered) return;
    leaveHover();
    if (!nearest) return;
    hovered = nearest;
    hovered.marker.setAttribute("data-point-active", "");
    hovered.marker.setAttribute("data-point-hovered", "");
    hovered.button.setAttribute("data-room-hover", "");
    hovered.activate(now, false);
  }

  function update(now) {
    let moving = false;
    for (const effect of active?.effects || []) {
      if (effect.update(now)) moving = true;
    }
    return moving;
  }

  function clear() {
    leaveHover();
    if (active) deactivate(active);
    active = undefined;
    dock.hidden = true;
    announcement.textContent = "";
  }

  return { setView, hover, update, clear, get hoveringEquipment() { return Boolean(hovered); } };
};
