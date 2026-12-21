(() => {
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const mix = (from, to, t) => from + (to - from) * t;
  const length = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const point = (x, y) => ({ x, y });

  function smooth(value, from, to) {
    const t = clamp((value - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Round the turns in the routed paths, then sample by distance so the light moves evenly.
  function route(points) {
    const path = [{ ...points[0], distance: 0 }];
    function add(next) {
      const last = path[path.length - 1];
      const travel = length(last, next);
      if (travel > .01) path.push({ ...next, distance: last.distance + travel });
    }
    for (let i = 1; i < points.length - 1; i++) {
      const a = points[i - 1];
      const bend = points[i];
      const b = points[i + 1];
      const radius = Math.min(22, length(a, bend) * .45, length(bend, b) * .45);
      if (radius < .5) {
        add(bend);
        continue;
      }
      const from = radius / length(a, bend);
      const to = radius / length(bend, b);
      const start = point(mix(bend.x, a.x, from), mix(bend.y, a.y, from));
      const end = point(mix(bend.x, b.x, to), mix(bend.y, b.y, to));
      add(start);
      for (let step = 1; step <= 6; step++) {
        const t = step / 6;
        const u = 1 - t;
        add(point(
          u * u * start.x + 2 * u * t * bend.x + t * t * end.x,
          u * u * start.y + 2 * u * t * bend.y + t * t * end.y
        ));
      }
    }
    add(points[points.length - 1]);
    return path;
  }

  function atDistance(path, distance) {
    const previous = path[0];
    if (distance <= 0 || path.length < 2) return previous;
    const nextIndex = path.findIndex(node => node.distance >= distance);
    if (nextIndex < 1) return path[path.length - 1];
    const from = path[nextIndex - 1];
    const to = path[nextIndex];
    const t = (distance - from.distance) / (to.distance - from.distance);
    return point(mix(from.x, to.x, t), mix(from.y, to.y, t));
  }

  window.createAmbrosiaFinaleSignal = function createAmbrosiaFinaleSignal(canvas) {
    const context = canvas.getContext("2d");
    if (!context) return null;
    let width = 0;
    let height = 0;

    function resize(nextWidth, nextHeight, ratio = 1) {
      width = nextWidth;
      height = nextHeight;
      const density = Math.min(ratio, 1.75);
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      context.setTransform(density, 0, 0, density, 0, 0);
      context.lineCap = "round";
      context.lineJoin = "round";
    }

    function inks(approach, paper, night) {
      const fade = 12;
      const gradient = context.createLinearGradient(0, 0, 0, height);
      const inside = y => y >= approach.top && y <= approach.bottom;
      gradient.addColorStop(0, inside(0) ? paper : night);
      for (const [y, color] of [
        [approach.top - fade, night], [approach.top + fade, paper],
        [approach.bottom - fade, paper], [approach.bottom + fade, night],
      ]) {
        if (y > 0 && y < height) gradient.addColorStop(y / height, color);
      }
      gradient.addColorStop(1, inside(height) ? paper : night);
      return gradient;
    }

    function stroke(path, from, to, pigment, opacity, weight) {
      if (opacity <= .005 || to <= from) return;
      const last = path[path.length - 1].distance;
      const start = last * from;
      const finish = last * to;
      const first = atDistance(path, start);
      context.beginPath();
      context.moveTo(first.x, first.y);
      for (const bend of path) {
        if (bend.distance > start && bend.distance < finish) context.lineTo(bend.x, bend.y);
      }
      const tip = atDistance(path, finish);
      context.lineTo(tip.x, tip.y);
      context.globalAlpha = opacity;
      context.strokeStyle = pigment;
      context.lineWidth = weight;
      context.stroke();
      return tip;
    }

    function spark(tip, paper, opacity, radius) {
      if (!tip || opacity <= .01 || tip.y < -radius || tip.y > height + radius) return;
      const glow = context.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, radius);
      glow.addColorStop(0, paper ? "rgba(130, 153, 69, .48)" : "rgba(212, 239, 143, .55)");
      glow.addColorStop(1, "rgba(160, 177, 99, 0)");
      context.globalAlpha = opacity;
      context.fillStyle = glow;
      context.fillRect(tip.x - radius, tip.y - radius, radius * 2, radius * 2);
      context.beginPath();
      context.arc(tip.x, tip.y, paper ? 1.9 : 2.3, 0, 2 * Math.PI);
      context.fillStyle = paper ? "#657a43" : "#e2edbb";
      context.fill();
    }

    function render({ origin, approach, contact, plan, milestone, steps, photo, transfer, arrival }) {
      context.clearRect(0, 0, width, height);
      if (!width || !height || !approach || !contact || !plan || !steps || !photo) return;

      const handoff = smooth(transfer, .05, .80);
      const departure = smooth(arrival, .04, .86);
      if (handoff <= 0 && departure <= 0) return;

      const planPort = point(milestone.left + milestone.width * .5 - 8, milestone.top + 7);
      const left = clamp(plan.left * .56, 12, Math.max(12, plan.left - 14));
      const right = clamp(steps.right + (width - steps.right) * .43, width * .57, width - 12);
      const backbone = inks(approach, "#5d7147", "#d4e6a2");
      const warm = inks(approach, "#89784e", "#c2ab74");
      const cool = inks(approach, "#788955", "#b4ce8d");

      if (handoff > 0 && arrival < .53 && Number.isFinite(origin?.x) && Number.isFinite(origin?.y)) {
        const departureFade = 1 - smooth(arrival, .12, .53);
        const withdraw = smooth(transfer, .69, 1);
        const watch = [backbone, warm, cool];
        for (const lane of [1, 2, 0]) {
          const head = smooth(transfer, .051 + lane * .014, .76 + lane * .034);
          if (head <= 0) continue;
          const laneOffset = lane === 1 ? -5 : lane === 2 ? 5 : 0;
          const upperRight = right + laneOffset;
          const upperLeft = left - laneOffset;
          const approachRim = approach.top + 28 + laneOffset;
          const receiver = point(planPort.x, planPort.y + laneOffset * .30);
          const curve = route([
            origin,
            point(Math.max(origin.x + 34, upperRight - 38), origin.y + laneOffset * .75),
            point(upperRight, origin.y + 17 + laneOffset),
            point(upperRight, approachRim),
            point(upperLeft, approachRim),
            point(upperLeft, receiver.y),
            receiver,
          ]);
          // Let the tail clear the dish while the last stretch stays attached to the card.
          const tail = withdraw * .69;
          const opacity = departureFade * mix(lane ? .46 : .88, lane ? .18 : .40, withdraw);
          if (lane === 0) stroke(curve, tail, head, watch[lane], opacity * .14, 4);
          const tip = stroke(curve, tail, head, watch[lane], opacity, lane ? .76 : 1.18);
          if (lane === 0) spark(tip, tip && tip.y >= approach.top && tip.y < approach.bottom,
            opacity * (1 - smooth(transfer, .77, .98)), 10);
        }
      }

      if (departure <= 0) {
        spark(planPort, false, smooth(transfer, .72, .94) * .52, 9);
        context.globalAlpha = 1;
        return;
      }

      const photoPort = point(photo.left - 6, photo.top - 6);
      const photoRail = Math.max(left + 22, photoPort.x - 24);
      const contactRim = contact.top + 33;
      const curve = route([
        planPort,
        point(left, planPort.y),
        point(left, contactRim),
        point(photoRail, contactRim),
        point(photoRail, photoPort.y),
        photoPort,
      ]);
      const strandFade = smooth(arrival, .10, .42);
      const tail = smooth(arrival, .68, 1) * .80;
      const mainAlpha = mix(.70, .81, strandFade);
      stroke(curve, tail, departure, backbone, mainAlpha * .14, 4);
      const tip = stroke(curve, tail, departure, backbone, mainAlpha, 1.18);
      const glow = 1 - smooth(arrival, .87, 1);
      spark(tip, tip && tip.y >= approach.top && tip.y < approach.bottom, mainAlpha * mix(.42, 1, glow), 7 + 4 * glow);
      context.globalAlpha = 1;
    }

    return { resize, render };
  };
})();
