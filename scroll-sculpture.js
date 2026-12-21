(() => {
  const segmentCount = 12;
  const segmentSteps = 9;
  const turn = Math.PI * 2;
  const angles = turn / segmentCount;
  const cameraDistance = 9.6;
  const detailStrength = { edge: .34, seam: .14, rim: .73, cable: .9, signal: .45 };
  const crossSection = [
    [-.5, -.34], [-.5, .27], [-.39, .5], [.39, .5],
    [.5, .27], [.5, -.34], [.39, -.5], [-.39, -.5],
  ];
  const poses = [
    { yaw: -.42, pitch: .31, roll: -.15, tint: [232, 214, 166] },
    { yaw: .59, pitch: .32, roll: -.13, tint: [188, 227, 165] },
    { yaw: -.37, pitch: .31, roll: .19, tint: [167, 218, 220] },
    { yaw: .67, pitch: .38, roll: -.19, tint: [219, 231, 183] },
  ];

  const clamp = (value, maximum = 1) => Math.max(0, Math.min(value, maximum));
  const mix = (from, to, amount) => from + (to - from) * amount;
  const smooth = (value) => value * value * value * (value * (value * 6 - 15) + 10);

  function iris(index, along, across, thickness) {
    const radius = .69 + 1.29 * along;
    const theta = index * angles + across * angles * .91 + .53 * (1 - along) ** 1.42;
    const z = -.24 + .44 * (1 - along) ** 1.65 + .07 * Math.sin(along * Math.PI);
    return [radius * Math.cos(theta), radius * Math.sin(theta), z + thickness * .18];
  }

  function rack(index, along, across, thickness) {
    const bay = index % 4 === 0 ? .16 : 0;
    const x = (along - .5) * 3.44 + bay;
    const y = (index - 5.5) * .262 + across * .2;
    return [x, y, -.16 + bay * .72 + thickness * .73];
  }

  function patch(index, along, across, thickness) {
    const column = index % 3 - 1;
    const row = 1.5 - Math.floor(index / 3);
    return [
      column * 1.26 + (along - .5) * 1.09,
      row * .68 + across * .44,
      -.18 + (1 - Math.abs(column)) * .14 + thickness * .46,
    ];
  }

  function dish(index, along, across, thickness) {
    const radius = .26 + 1.73 * along;
    const theta = index * angles + across * angles * .93 - .065 * (1 - along);
    return [
      radius * Math.cos(theta),
      radius * Math.sin(theta),
      -.47 + .77 * (radius / 2) ** 2 + thickness * .12,
    ];
  }

  const forms = [iris, rack, patch, dish];

  function positionInForms(index, along, across, depth) {
    return forms.map((form) => form(index, along, across, depth));
  }

  window.createAmbrosiaScrollSculpture = function createAmbrosiaScrollSculpture(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const vertices = [];
    const faces = [];
    const details = [];
    const drawList = [];
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let scale = 1;
    let yawSin = 0;
    let yawCos = 1;
    let pitchSin = 0;
    let pitchCos = 1;
    let rollSin = 0;
    let rollCos = 1;

    function vertex(positions) {
      const projected = { positions, x: 0, y: 0, z: 0, screenX: 0, screenY: 0 };
      vertices.push(projected);
      return projected;
    }

    function addFace(points, material, variant = 0, stage = null) {
      faces.push({ points, material, variant, stage, z: 0, light: 0, reflection: 0, opacity: 1 });
    }

    function addDetail(points, material, stage = null, width = 1) {
      for (let index = 1; index < points.length; index++) {
        details.push({ points: [points[index - 1], points[index]], material, stage, width, z: 0, opacity: 1 });
      }
    }

    for (let index = 0; index < segmentCount; index++) {
      const along = Array.from({ length: segmentSteps + 1 }, (_, step) => (
        crossSection.map(([across, depth]) => vertex(positionInForms(index, step / segmentSteps, across, depth)))
      ));
      const variant = index % 4 === 0 ? .27 : index % 2 === 0 ? .12 : 0;

      for (let step = 0; step < segmentSteps; step++) {
        for (let side = 0; side < crossSection.length; side++) {
          const next = (side + 1) % crossSection.length;
          addFace([along[step][side], along[step + 1][side], along[step + 1][next], along[step][next]], side === 2 ? "front" : "housing", variant);
        }
      }
      addFace(along[0], "end", variant);
      addFace([...along[segmentSteps]].reverse(), "end", variant);

      const strip = (start, end, low, high, material) => {
        const outline = [[start, low], [end, low], [end, high], [start, high]];
        addFace(outline.map(([u, v]) => vertex(positionInForms(index, u, v, .518))), material);
      };
      for (let slice = 0; slice < segmentSteps - 2; slice++) {
        strip((slice + 1) / segmentSteps, (slice + 2) / segmentSteps, -.25, -.12, "inset");
      }
      strip(.83, .89, .11, .29, "indicator");
      strip(.105, .137, .18, .29, "pin");

      for (const side of [0, 3, 5]) {
        addDetail(along.map((cut) => cut[side]), side === 3 ? "edge" : "seam", null, .65);
      }
    }

    function createTrim(stage, inner, outer, z, material) {
      const slices = 64;
      const outline = Array.from({ length: slices }, (_, index) => {
        const theta = turn * index / slices;
        return [inner, outer].map(radius => {
          const point = [Math.cos(theta) * radius, Math.sin(theta) * radius, z];
          return vertex([point, point, point, point]);
        });
      });
      for (let index = 0; index < slices; index++) {
        const next = (index + 1) % slices;
        addFace([outline[index][0], outline[index][1], outline[next][1], outline[next][0]], material, 0, stage);
      }
      addDetail([...outline.map(pair => pair[1]), outline[0][1]], "rim", stage, .78);
    }

    createTrim(0, 1.985, 2.058, -.255, "housing");
    createTrim(0, .63, .675, .164, "edge");
    createTrim(3, 1.99, 2.051, .31, "edge");

    function routePoint(start, end, lift, t) {
      const u = 1 - t;
      return [
        mix(start[0], end[0], smooth(t)),
        mix(start[1], end[1], t) - Math.sin(Math.PI * t) * lift,
        mix(start[2], end[2], t) + 3.2 * t * u * lift,
      ];
    }

    for (const [from, to, lift] of [[0, 4, .33], [2, 7, .23], [3, 10, .35], [5, 8, .22], [6, 11, .27]]) {
      const start = patch(from, .66, -.13, .61);
      const end = patch(to, .30, .12, .61);
      const cable = Array.from({ length: 31 }, (_, index) => {
        const point = routePoint(start, end, lift, index / 30);
        return vertex([point, point, point, point]);
      });
      addDetail(cable, "cable", 2, 2.3);
    }

    for (const [radius, depth] of [[.12, .73], [.27, .78], [.62, .91], [.95, 1.05]]) {
      const points = Array.from({ length: 49 }, (_, index) => {
        const theta = turn * index / 48;
        const point = [Math.cos(theta) * radius, Math.sin(theta) * radius, depth];
        return vertex([point, point, point, point]);
      });
      addDetail(points, radius < .3 ? "rim" : "signal", 3, radius < .3 ? 1.3 : .7);
    }

    function project(point, stage, next, amount) {
      const from = point.positions[stage];
      const to = point.positions[next];
      const x = mix(from[0], to[0], amount);
      const y = mix(from[1], to[1], amount);
      const z = mix(from[2], to[2], amount);
      const horizontal = x * yawCos + z * yawSin;
      const yawDepth = z * yawCos - x * yawSin;
      const vertical = y * pitchCos - yawDepth * pitchSin;
      point.z = y * pitchSin + yawDepth * pitchCos;
      point.x = horizontal * rollCos - vertical * rollSin;
      point.y = horizontal * rollSin + vertical * rollCos;
      const perspective = scale * cameraDistance / (cameraDistance - point.z);
      point.screenX = width * .50 + point.x * perspective;
      point.screenY = height * .49 - point.y * perspective;
    }

    function prepareFace(face) {
      const [a, b, c] = face.points;
      const ux = b.x - a.x;
      const uy = b.y - a.y;
      const uz = b.z - a.z;
      const vx = c.x - b.x;
      const vy = c.y - b.y;
      const vz = c.z - b.z;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const length = Math.hypot(nx, ny, nz);
      if (length < .000001 || nz * (cameraDistance - a.z) - nx * a.x - ny * a.y < 0) return false;

      face.light = clamp((-.51 * nx + .51 * ny + .69 * nz) / length);
      face.reflection = clamp((-.27 * nx + .32 * ny + .91 * nz) / length) ** 11;
      face.z = face.points.reduce((sum, point) => sum + point.z, 0) / face.points.length;
      return true;
    }

    function paintFace(face, tint) {
      const { points, light, reflection, material, variant, opacity } = face;
      let r = 21 + light * 57 + reflection * 75;
      let g = 29 + light * 64 + reflection * 75;
      let b = 26 + light * 56 + reflection * 71;
      if (material === "front" || material === "edge") {
        r = mix(r, tint[0], .18 + variant);
        g = mix(g, tint[1], .17 + variant);
        b = mix(b, tint[2], .14 + variant);
      }
      if (material === "inset") {
        r *= .22;
        g *= .26;
        b *= .26;
      } else if (material === "indicator" || material === "pin") {
        [r, g, b] = tint.map(channel => channel * (material === "indicator" ? .96 : .61));
      } else if (material === "end") {
        r *= .76;
        g *= .81;
        b *= .81;
      }

      const paint = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
      ctx.globalAlpha = opacity;
      ctx.fillStyle = paint;
      ctx.strokeStyle = paint;
      ctx.lineWidth = material === "inset" || material === "pin" || material === "indicator" ? .15 : .68;
      ctx.beginPath();
      ctx.moveTo(points[0].screenX, points[0].screenY);
      for (let index = 1; index < points.length; index++) ctx.lineTo(points[index].screenX, points[index].screenY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    function paintDetail(detail, accent) {
      const [start, end] = detail.points;
      ctx.globalAlpha = detail.opacity * detailStrength[detail.material];
      ctx.strokeStyle = detail.material === "seam" ? "#0c1a14" : accent;
      ctx.lineWidth = detail.width * cameraDistance / (cameraDistance - detail.z);
      ctx.beginPath();
      ctx.moveTo(start.screenX, start.screenY);
      ctx.lineTo(end.screenX, end.screenY);
      ctx.stroke();
    }

    function resize(nextWidth, nextHeight, ratio = 1) {
      if (!Number.isFinite(nextWidth) || !Number.isFinite(nextHeight) || nextWidth <= 0 || nextHeight <= 0) return;
      const nextRatio = Math.max(1, Math.min(1.75, ratio) || 1);
      if (width === nextWidth && height === nextHeight && pixelRatio === nextRatio) return;
      width = nextWidth;
      height = nextHeight;
      pixelRatio = nextRatio;
      scale = Math.min(width * .213, height * .221);
      canvas.width = Math.ceil(width * pixelRatio);
      canvas.height = Math.ceil(height * pixelRatio);
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    }

    function render(progress) {
      if (!width || !height) return;
      const value = clamp(Number.isFinite(progress) ? progress : 0, 3);
      const stage = Math.floor(value);
      const next = Math.min(3, stage + 1);
      const amount = smooth(value - stage);
      const phase = poses[stage];
      const following = poses[next];
      const yaw = mix(phase.yaw, following.yaw, amount) + Math.sin(Math.PI * value) * .08;
      const pitch = mix(phase.pitch, following.pitch, amount) - Math.sin(Math.PI * value) * .085;
      const roll = mix(phase.roll, following.roll, amount);
      yawSin = Math.sin(yaw);
      yawCos = Math.cos(yaw);
      pitchSin = Math.sin(pitch);
      pitchCos = Math.cos(pitch);
      rollSin = Math.sin(roll);
      rollCos = Math.cos(roll);
      const tint = phase.tint.map((channel, index) => Math.round(mix(channel, following.tint[index], amount)));
      const accent = `rgb(${tint.join(",")})`;
      const opacityFor = (only) => only === null ? 1 : 1 - smooth(clamp(Math.abs(value - only) * 1.55));
      vertices.forEach(point => project(point, stage, next, amount));

      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
      drawList.length = 0;
      for (const face of faces) {
        face.opacity = opacityFor(face.stage);
        if (face.opacity > .007 && prepareFace(face)) drawList.push(face);
      }
      for (const detail of details) {
        detail.opacity = opacityFor(detail.stage);
        if (detail.opacity <= .007) continue;
        detail.z = (detail.points[0].z + detail.points[1].z) * .5 + .007;
        drawList.push(detail);
      }
      drawList.sort((a, b) => a.z - b.z);
      for (const shape of drawList) {
        if (shape.points.length === 2) paintDetail(shape, accent);
        else paintFace(shape, tint);
      }
      ctx.globalAlpha = 1;
    }

    return { resize, render };
  };
})();
