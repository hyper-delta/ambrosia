window.createAmbrosiaControls = function createAmbrosiaControls({ camera, canvas, world, root, requestRender, onRoomChange, reducedMotion }) {
  const entrance = { x: 0, y: .92, z: 10.5, yaw: 0, pitch: .237 };
  const passageEyeHeight = 1.57;
  const rooms = world.rooms.map(room => ({ ...room, side: room.side === 'left' || Number(room.side) < 0 ? -1 : 1 }));
  const corridorHalfWidth = 2.85;
  const mouthHalfLength = 3;
  const wallClearance = .3;
  const nearLimit = (world.front ?? 13) - .8;
  const farLimit = (world.end ?? -60) + 1.5;
  const firstBay = rooms.reduce((nearest, room) => Math.max(nearest, room.z), farLimit);
  const arrivalBoundary = (entrance.z + firstBay) / 2;
  const pose = { ...entrance };
  const movementKeys = { w: 'forward', arrowup: 'forward', s: 'back', arrowdown: 'back', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' };
  const interactive = 'input, textarea, select, button, a[href], [contenteditable]:not([contenteditable="false"]), dialog, nav, [role="dialog"], [role="navigation"], [role="menu"], [role="listbox"], [role="tab"], [role="slider"], [role="button"]';
  const preference = reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)');
  const buttons = Array.from(root.querySelectorAll('[data-move]'));
  const routePanel = root.querySelector?.('[data-tour-route]');
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const keys = new Set();
  const pointers = new Map();
  const taps = new Map();
  const touchAction = canvas.style.touchAction;
  const distance = Math.hypot;
  let enabled = false;
  let currentRoom = 'arrival';
  let yawTarget = entrance.yaw;
  let pitchTarget = entrance.pitch;
  let yawVelocity = 0;
  let pitchVelocity = 0;
  let velocityX = 0;
  let velocityZ = 0;
  let wheelX = 0;
  let wheelZ = 0;
  let riseFrom = entrance.y;
  let riseDistance = 0;
  let look;
  let trip;
  let routeProgress = -1;

  function showRouteProgress(progress) {
    if (!routePanel) return;
    if (progress === undefined) {
      if (routeProgress >= 0) routePanel.removeAttribute('data-travelling');
      routeProgress = -1;
      return;
    }
    if (routeProgress < 0) routePanel.setAttribute('data-travelling', '');
    const percent = Math.round(progress * 200) / 200;
    if (routeProgress === percent) return;
    routeProgress = percent;
    routePanel.style.setProperty('--tour-progress', percent);
  }

  function prefersStillness() {
    if (typeof preference === 'function') return Boolean(preference());
    return typeof preference === 'boolean' ? preference : Boolean(preference.matches);
  }

  function applyPose() {
    camera.position.set(pose.x, pose.y, pose.z);
    camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
  }

  function syncLook() {
    yawTarget = pose.yaw;
    pitchTarget = pose.pitch;
    yawVelocity = 0;
    pitchVelocity = 0;
  }

  function report(id) {
    if (currentRoom === id) return;
    currentRoom = id;
    onRoomChange(id);
  }

  function reportPhysicalRoom() {
    const room = roomAt(pose.x, pose.z);
    if (room) {
      report(room.id);
      return;
    }
    if (pose.z > arrivalBoundary) {
      report('arrival');
      return;
    }
    const nearest = rooms.reduce((closest, room) => !closest || Math.abs(room.z - pose.z) < Math.abs(closest.z - pose.z) ? room : closest, null);
    const last = rooms.find(room => room.id === currentRoom);
    if (nearest && (!last || Math.abs(nearest.z - pose.z) + .7 < Math.abs(last.z - pose.z))) report(nearest.id);
  }

  function roomAt(x, z) {
    if (Math.abs(x) <= corridorHalfWidth) return undefined;
    return rooms.find(room => {
      const sideX = room.side * x;
      const offset = z - room.z;
      const extended = room.id === 'it' && room.rearExtent > mouthHalfLength;
      if (sideX <= corridorHalfWidth || sideX > (extended ? 6.65 : 6)) return false;
      const mouthRear = (room.openingRear ?? mouthHalfLength + wallClearance) - wallClearance;
      if (offset <= mouthHalfLength && offset >= -mouthRear) return true;
      return extended && offset < -mouthRear && offset >= wallClearance - room.rearExtent
        && sideX >= room.extensionX + wallClearance;
    });
  }

  function walkable(x, z) {
    if (z > nearLimit || z < farLimit) return false;
    return Math.abs(x) <= corridorHalfWidth || Boolean(roomAt(x, z));
  }

  function advance(dx, dz) {
    const startX = pose.x;
    const startZ = pose.z;
    const samples = Math.max(1, Math.ceil(distance(dx, dz) / .12));
    const stepX = dx / samples;
    const stepZ = dz / samples;
    for (let i = 0; i < samples; i++) {
      if (walkable(pose.x + stepX, pose.z + stepZ)) {
        pose.x += stepX;
        pose.z += stepZ;
      } else {
        if (walkable(pose.x + stepX, pose.z)) pose.x += stepX;
        if (walkable(pose.x, pose.z + stepZ)) pose.z += stepZ;
      }
    }
    if (pose.y < passageEyeHeight) {
      riseDistance += distance(pose.x - startX, pose.z - startZ);
      pose.y = mix(riseFrom, passageEyeHeight, ease(riseDistance / 3.8));
    }
  }

  function localDirection(active) {
    const forward = Number(active.has('forward')) - Number(active.has('back'));
    const right = Number(active.has('right')) - Number(active.has('left'));
    const length = distance(forward, right) || 1;
    const sine = Math.sin(pose.yaw);
    const cosine = Math.cos(pose.yaw);
    return { x: (right * cosine - forward * sine) / length, z: (-right * sine - forward * cosine) / length };
  }

  function clearInput() {
    keys.clear();
    taps.clear();
    velocityX = 0;
    velocityZ = 0;
    wheelX = 0;
    wheelZ = 0;
    const drag = look;
    look = undefined;
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    const holds = Array.from(pointers);
    pointers.clear();
    for (const [id, hold] of holds) {
      if (hold.button.hasPointerCapture(id)) hold.button.releasePointerCapture(id);
    }
  }

  function preset() {
    trip = undefined;
    showRouteProgress();
    clearInput();
    Object.assign(pose, entrance);
    resetRise();
    syncLook();
    applyPose();
    report('arrival');
    requestRender();
    return { ...entrance };
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    canvas.style.touchAction = enabled ? 'none' : touchAction;
    if (!enabled) preset();
    else requestRender();
  }

  function stopTrip() {
    if (!trip) return;
    velocityX = trip.velocityX * .22;
    velocityZ = trip.velocityZ * .22;
    trip = undefined;
    showRouteProgress();
    resetRise();
    syncLook();
    reportPhysicalRoom();
  }

  function poseFor(room) {
    if (!room) return { ...entrance };
    const portrait = canvas.clientWidth / canvas.clientHeight < .8;
    if (room.id === 'it') {
      return { x: room.side * 4.88, y: 1.58, z: room.z + 2.96, yaw: -room.side * (portrait ? .88 : .53), pitch: -.047 };
    }
    if (room.id === 'av') {
      return { x: -3.74, y: 1.51, z: room.z + (portrait ? .45 : 1.1), yaw: Math.PI / 2 - (portrait ? .08 : .26), pitch: .055 };
    }
    if (room.id === 'broadcast') {
      return { x: -3.69, y: 1.6, z: room.z + (portrait ? .42 : 1.25), yaw: Math.PI / 2 - (portrait ? .10 : .32), pitch: portrait ? .065 : .11 };
    }
    if (room.id === 'telecom') {
      return { x: 3.66, y: 1.63, z: room.z + (portrait ? .24 : -.12), yaw: portrait ? -1.69 : -1.51, pitch: .09 };
    }
    return { x: room.side * 4.45, y: 1.65, z: room.z + .36, yaw: -room.side * Math.PI / 2 - .24, pitch: -.035 };
  }

  function nearestYaw(from, to) {
    const difference = to - from;
    return from + Math.atan2(Math.sin(difference), Math.cos(difference));
  }

  function mix(from, to, amount) {
    return from + (to - from) * amount;
  }

  function ease(value) {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  }

  function resetRise() {
    riseFrom = pose.y;
    riseDistance = 0;
  }

  function pointBetween(from, to, amount) {
    return { x: mix(from.x, to.x, amount), z: mix(from.z, to.z, amount) };
  }

  function routePoints(room, target) {
    const points = [{ x: pose.x, z: pose.z }];
    function add(point) {
      const previous = points.at(-1);
      if (distance(point.x - previous.x, point.z - previous.z) > .01) points.push(point);
    }
    const steps = Math.max(1, Math.ceil(distance(target.x - pose.x, target.z - pose.z) / .12));
    let direct = true;
    for (let i = 1; i <= steps; i++) {
      const position = pointBetween(pose, target, i / steps);
      if (!walkable(position.x, position.z)) {
        direct = false;
        break;
      }
    }
    if (!direct) {
      const origin = roomAt(pose.x, pose.z);
      if (origin) {
        // The deep server aisle sits behind the basalt wall. Retrace it to
        // the door before crossing into the passage.
        const mouthRear = (origin.openingRear ?? mouthHalfLength + wallClearance) - wallClearance;
        const exitZ = pose.z < origin.z - mouthRear ? origin.z : pose.z;
        if (exitZ !== pose.z) add({ x: pose.x, z: exitZ });
        add({ x: 0, z: exitZ });
      }
      if (room) add({ x: 0, z: target.z });
    }
    add({ x: target.x, z: target.z });
    return points;
  }

  function samplePath(points) {
    const samples = [{ ...points[0], distance: 0, time: 0 }];
    function sample(point) {
      const previous = samples.at(-1);
      const step = distance(point.x - previous.x, point.z - previous.z);
      if (step > .001) samples.push({ ...point, distance: previous.distance + step });
    }
    function line(to) {
      const from = samples.at(-1);
      const count = Math.max(1, Math.ceil(distance(to.x - from.x, to.z - from.z) / .12));
      for (let i = 1; i <= count; i++) sample(pointBetween(from, to, i / count));
    }
    for (let i = 1; i < points.length - 1; i++) {
      const previous = points[i - 1];
      const corner = points[i];
      const next = points[i + 1];
      const incoming = distance(corner.x - previous.x, corner.z - previous.z);
      const outgoing = distance(next.x - corner.x, next.z - corner.z);
      const inset = Math.min(2.35, incoming * .46, outgoing * .46);
      const enter = pointBetween(corner, previous, inset / incoming);
      const exit = pointBetween(corner, next, inset / outgoing);
      const count = Math.max(5, Math.ceil(2 * inset / .1));
      const arc = [];
      for (let step = 0; step <= count; step++) {
        const t = step / count;
        const incomingPoint = pointBetween(enter, corner, t);
        const outgoingPoint = pointBetween(corner, exit, t);
        arc.push(pointBetween(pointBetween(incomingPoint, corner, t), pointBetween(corner, outgoingPoint, t), t));
      }
      if (arc.every(point => walkable(point.x, point.z))) {
        line(enter);
        arc.forEach(sample);
      } else {
        line(corner);
      }
    }
    line(points.at(-1));
    return samples;
  }

  function planTiming(samples, initialVelocity) {
    const limit = 12.5;
    const acceleration = 6.4;
    const deceleration = 6.8;
    const last = samples.length - 1;
    for (let i = 0; i <= last; i++) {
      const before = samples[Math.max(0, i - 1)];
      const after = samples[Math.min(last, i + 1)];
      const yaw = Math.atan2(before.x - after.x, before.z - after.z);
      samples[i].yaw = nearestYaw(i ? samples[i - 1].yaw : pose.yaw, yaw);
    }
    for (let i = 0; i <= last; i++) {
      const before = samples[Math.max(0, i - 1)];
      const after = samples[Math.min(last, i + 1)];
      const curvature = Math.abs(after.yaw - before.yaw) / (after.distance - before.distance);
      samples[i].speed = Math.min(limit, Math.sqrt(5.5 / Math.max(curvature, .001)), 1.95 / Math.max(curvature, .001));
    }
    const first = samples[0];
    first.speed = Math.max(0, Math.min(first.speed, -Math.sin(first.yaw) * initialVelocity.x - Math.cos(first.yaw) * initialVelocity.z));
    for (let i = 1; i <= last; i++) {
      const before = samples[i - 1];
      const point = samples[i];
      point.speed = Math.min(point.speed, Math.sqrt(before.speed ** 2 + 2 * acceleration * (point.distance - before.distance)));
    }
    samples[last].speed = 0;
    for (let i = last - 1; i >= 0; i--) {
      const point = samples[i];
      const after = samples[i + 1];
      point.speed = Math.min(point.speed, Math.sqrt(after.speed ** 2 + 2 * deceleration * (after.distance - point.distance)));
    }
    for (let i = 1; i <= last; i++) {
      const before = samples[i - 1];
      const point = samples[i];
      point.time = before.time + 2 * (point.distance - before.distance) / (point.speed + before.speed);
    }
  }

  function routeTo(room, target, initialVelocity) {
    const points = routePoints(room, target);
    const samples = samplePath(points);
    const end = samples.at(-1);
    if (samples.length < 3) {
      // Very short moves only need one framing change. Avoid a zero-speed two-sample path.
      const facing = nearestYaw(pose.yaw, target.yaw);
      return { samples: [], duration: Math.max(.52, Math.abs(facing - pose.yaw) * .83), facing };
    }
    planTiming(samples, initialVelocity);

    // Look down the passage while backing out of a room. This keeps the camera
    // from taking the long way around just to match its initial lateral travel.
    const exit = Math.abs(pose.x) > corridorHalfWidth
      ? samples.find(point => Math.abs(point.x) < .035 && Math.abs(Math.sin(point.yaw)) < .12)
      : undefined;
    if (exit) {
      const offset = nearestYaw(pose.yaw, exit.yaw) - exit.yaw;
      if (offset) samples.forEach(point => { point.yaw += offset; });
    }
    const departureFacing = (exit || samples[0]).yaw;
    const facing = nearestYaw(end.yaw, target.yaw);
    return {
      samples,
      duration: end.time,
      facing,
      departureFacing,
      departureUntil: exit?.time || 0,
      departure: Math.max(.65, Math.abs(departureFacing - pose.yaw) * .83),
      arrival: Math.max(.78, Math.abs(facing - end.yaw) * .83),
    };
  }

  function goTo(id) {
    const room = rooms.find(candidate => candidate.id === id);
    if (id !== 'arrival' && !room) return false;
    const target = poseFor(room);
    const initialVelocity = { x: trip?.velocityX ?? velocityX, z: trip?.velocityZ ?? velocityZ };
    clearInput();
    if (prefersStillness()) {
      trip = undefined;
      showRouteProgress();
      Object.assign(pose, target);
      resetRise();
      syncLook();
      applyPose();
    } else {
      const route = routeTo(room, target, initialVelocity);
      trip = { ...route, from: { ...pose }, index: 0, startedAt: performance.now(), target, velocityX: initialVelocity.x, velocityZ: initialVelocity.z };
      showRouteProgress(0);
    }
    report(id);
    requestRender();
    return true;
  }

  function stepTrip(now) {
    const elapsed = Math.max(0, (now - trip.startedAt) / 1000);
    if (prefersStillness() || elapsed >= trip.duration) {
      Object.assign(pose, trip.target);
      pose.yaw = trip.facing;
      trip = undefined;
      showRouteProgress(1);
      showRouteProgress();
      resetRise();
      syncLook();
      applyPose();
      return false;
    }
    const progress = elapsed / trip.duration;
    showRouteProgress(progress);
    if (!trip.samples.length) {
      const amount = ease(progress);
      pose.x = mix(trip.from.x, trip.target.x, amount);
      pose.z = mix(trip.from.z, trip.target.z, amount);
      pose.yaw = mix(trip.from.yaw, trip.facing, amount);
    } else {
      let to = trip.samples[trip.index + 1];
      while (elapsed >= to.time && trip.index < trip.samples.length - 2) to = trip.samples[++trip.index + 1];
      const from = trip.samples[trip.index];
      const interval = to.time - from.time;
      const time = elapsed - from.time;
      const rate = (to.speed - from.speed) / interval;
      const delta = time * (from.speed + rate * time * .5);
      const amount = Math.min(1, delta / (to.distance - from.distance));
      const speed = from.speed + rate * time;
      const depart = ease(elapsed / Math.min(trip.departure, trip.duration));
      const arrive = ease(1 + (elapsed - trip.duration) / Math.min(trip.arrival, trip.duration));
      const heading = elapsed < trip.departureUntil ? trip.departureFacing : mix(from.yaw, to.yaw, amount);
      pose.x = mix(from.x, to.x, amount);
      pose.z = mix(from.z, to.z, amount);
      pose.yaw = mix(trip.from.yaw, mix(heading, trip.facing, arrive), depart);
      const spacing = to.distance - from.distance;
      trip.velocityX = (to.x - from.x) / spacing * speed;
      trip.velocityZ = (to.z - from.z) / spacing * speed;
    }
    const landing = ease(1 + (elapsed - trip.duration) / Math.min(1.55, trip.duration));
    if (trip.target.y < passageEyeHeight) {
      pose.y = mix(trip.from.y, trip.target.y, landing);
    } else if (trip.from.y < passageEyeHeight) {
      const rise = ease(elapsed / Math.min(1.62, trip.duration));
      pose.y = mix(mix(trip.from.y, passageEyeHeight, rise), trip.target.y, landing);
    } else {
      pose.y = mix(trip.from.y, trip.target.y, ease(progress));
    }
    pose.pitch = mix(trip.from.pitch, trip.target.pitch, ease(progress));
    applyPose();
    return true;
  }

  function dampLook(value, speed, target, dt) {
    const response = 31;
    const error = value - target;
    const correction = speed + response * error;
    const decay = Math.exp(-response * dt);
    const next = target + (error + correction * dt) * decay;
    const velocity = (speed - response * correction * dt) * decay;
    return Math.abs(target - next) < .00015 && Math.abs(velocity) < .012 ? [target, 0] : [next, velocity];
  }

  function tick(seconds, now = performance.now()) {
    const dt = Math.max(0, Math.min(.105, seconds));
    if (trip) return stepTrip(now);
    if (!enabled) return false;

    const directions = new Set(Array.from(keys, key => movementKeys[key]));
    for (const hold of pointers.values()) directions.add(hold.direction);
    for (const hold of taps.values()) directions.add(hold.direction);
    const wanted = localDirection(directions);
    const moving = hasMomentum() || Boolean(wanted.x || wanted.z);
    const looking = pose.yaw !== yawTarget || pose.pitch !== pitchTarget;
    if (!moving && !looking) return false;

    const still = prefersStillness();
    if (looking) {
      if (still) {
        pose.yaw = yawTarget;
        pose.pitch = pitchTarget;
        syncLook();
      } else {
        [pose.yaw, yawVelocity] = dampLook(pose.yaw, yawVelocity, yawTarget, dt);
        [pose.pitch, pitchVelocity] = dampLook(pose.pitch, pitchVelocity, pitchTarget, dt);
      }
    }
    if (moving) {
      const direction = localDirection(directions);
      const speed = 3.8;
      const desiredX = direction.x * speed;
      const desiredZ = direction.z * speed;
      const response = 9;
      const weight = still ? 1 : 1 - Math.exp(-response * dt);
      const inertia = still ? 0 : weight / response;
      const stepX = desiredX * dt + (velocityX - desiredX) * inertia;
      const stepZ = desiredZ * dt + (velocityZ - desiredZ) * inertia;
      velocityX = mix(velocityX, desiredX, weight);
      velocityZ = mix(velocityZ, desiredZ, weight);
      if (Math.abs(velocityX) < .005) velocityX = 0;
      if (Math.abs(velocityZ) < .005) velocityZ = 0;
      const wheelWeight = still ? 1 : 1 - Math.exp(-12 * dt);
      const wheelStepX = wheelX * wheelWeight;
      const wheelStepZ = wheelZ * wheelWeight;
      wheelX -= wheelStepX;
      wheelZ -= wheelStepZ;
      if (Math.abs(wheelX) < .001) wheelX = 0;
      if (Math.abs(wheelZ) < .001) wheelZ = 0;
      advance(stepX + wheelStepX, stepZ + wheelStepZ);
      reportPhysicalRoom();
    }
    applyPose();
    return Boolean(wanted.x || wanted.z || hasMomentum() || pose.yaw !== yawTarget || pose.pitch !== pitchTarget);
  }

  function hasMomentum() {
    return Boolean(velocityX || velocityZ || wheelX || wheelZ);
  }

  function nudge(direction) {
    const vector = localDirection(new Set([direction]));
    if (prefersStillness()) {
      advance(vector.x * .42, vector.z * .42);
      reportPhysicalRoom();
      applyPose();
    } else {
      wheelX += vector.x * .36;
      wheelZ += vector.z * .36;
    }
    requestRender();
  }

  window.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    if (!enabled || !movementKeys[key] || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.target.closest?.(interactive)) return;
    event.preventDefault();
    stopTrip();
    keys.add(key);
    requestRender();
  }, options);
  window.addEventListener('keyup', event => {
    if (keys.delete(event.key.toLowerCase())) requestRender();
  }, options);
  window.addEventListener('blur', () => { clearInput(); requestRender(); }, options);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInput(); requestRender(); } }, options);

  canvas.addEventListener('pointerdown', event => {
    if (!enabled || !event.isPrimary || event.button !== 0) return;
    if (canvas.hasAttribute('tabindex')) canvas.focus({ preventScroll: true });
    look = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  }, options);
  canvas.addEventListener('pointermove', event => {
    if (look?.id !== event.pointerId) return;
    const dx = event.clientX - look.x;
    const dy = event.clientY - look.y;
    if (!dx && !dy) return;
    stopTrip();
    const sensitivity = event.pointerType === 'touch' ? .0042 : .0035;
    yawTarget -= dx * sensitivity;
    pitchTarget = Math.max(-1.02, Math.min(.92, pitchTarget - dy * sensitivity));
    look.x = event.clientX;
    look.y = event.clientY;
    requestRender();
  }, options);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => { if (look?.id === event.pointerId) look = undefined; }, options);
  }

  canvas.addEventListener('wheel', event => {
    if (!enabled || event.defaultPrevented || event.ctrlKey || event.metaKey || !event.deltaY || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
    event.preventDefault();
    stopTrip();
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    const amount = Math.min(1.35, Math.abs(event.deltaY) * scale * .006);
    const direction = event.deltaY > 0 ? 'forward' : 'back';
    const vector = localDirection(new Set([direction]));
    if (prefersStillness()) {
      advance(vector.x * amount, vector.z * amount);
      reportPhysicalRoom();
      applyPose();
    } else {
      wheelX += vector.x * amount;
      wheelZ += vector.z * amount;
      const total = distance(wheelX, wheelZ);
      if (total > 3) {
        wheelX *= 3 / total;
        wheelZ *= 3 / total;
      }
    }
    requestRender();
  }, { ...options, passive: false });

  for (const button of buttons) {
    const direction = button.dataset.move;
    if (!Object.values(movementKeys).includes(direction)) continue;
    button.addEventListener('pointerdown', event => {
      if (!enabled || event.button !== 0) return;
      stopTrip();
      pointers.set(event.pointerId, { button, direction, time: performance.now() });
      button.setPointerCapture(event.pointerId);
      requestRender();
    }, options);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, event => {
        const hold = pointers.get(event.pointerId);
        if (!hold) return;
        pointers.delete(event.pointerId);
        if (type === 'pointerup' && performance.now() - hold.time < 115) nudge(hold.direction);
        else requestRender();
      }, options);
    }
    button.addEventListener('keydown', event => {
      if (!enabled || (event.key !== ' ' && event.key !== 'Enter') || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (taps.has(button)) return;
      stopTrip();
      taps.set(button, { direction, time: performance.now() });
      requestRender();
    }, options);
    button.addEventListener('keyup', event => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      const hold = taps.get(button);
      if (!hold) return;
      event.preventDefault();
      taps.delete(button);
      if (performance.now() - hold.time < 115) nudge(hold.direction);
      else requestRender();
    }, options);
    button.addEventListener('blur', () => { if (taps.delete(button)) requestRender(); }, options);
    button.addEventListener('click', event => {
      if (enabled && event.detail === 0) { stopTrip(); nudge(direction); }
    }, options);
  }

  function destroy() {
    listeners.abort();
    clearInput();
    trip = undefined;
    showRouteProgress();
    enabled = false;
    canvas.style.touchAction = touchAction;
  }

  applyPose();
  return { setEnabled, goTo, preset, tick, destroy };
};
