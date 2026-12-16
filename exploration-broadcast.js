window.buildAmbrosiaBroadcast = function buildAmbrosiaBroadcast(bay, _room, kit) {
  const {
    THREE, solid, lamp, screenMaterial, labelPlate, tabletop,
    heavy, brushed, trim, graphite, wool,
  } = kit;
  const wall = 5.22;
  const previewX = -1.49;
  const programX = 1.28;
  const screenY = 2.93;
  const shroud = solid(0x171c1d, .68, .24);
  const acoustic = solid(0x202627, .92, .08);
  const aluminium = solid(0x343839, .47, .60);
  const rubber = solid(0x111617, .86, .09);
  const obsidian = solid(0x191f1e, .37, .44);
  const deskSkin = solid(0x302d28, .52, .48);
  const switchBody = solid(0x292f2c, .58, .44);
  const warm = lamp(0xe7bd86, 1.14);
  const pathway = lamp(0x668c76, .33);
  const keyTints = [
    lamp(0x4a5651, .10), lamp(0x8f9b92, .29), lamp(0x86b9a3, .48),
    lamp(0xb4cdd5, .48), lamp(0xd8a977, .53), lamp(0xa84c32, .68),
  ];
  const previewTally = lamp(0x74d9af, .48);
  const programTally = lamp(0xef6e45, .64);
  const takeTally = lamp(0xfaac6b, .34);
  const sourceTallies = [lamp(0x87caae, .32), lamp(0xa8bdec, .70)];
  const feedNames = ["CITY CAM", "STUDIO CAM"];

  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function finishTexture(material, woven) {
    const canvas = document.createElement("canvas");
    canvas.width = 192;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const draw = random(woven ? 803 : 823);
    ctx.fillStyle = "#ddddda";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let stroke = 0; stroke < 520; stroke++) {
      ctx.fillStyle = stroke % 2 ? "rgba(255,255,255,.33)" : "rgba(97,101,96,.28)";
      ctx.fillRect(draw() * canvas.width, draw() * canvas.height,
        1 + draw() * (woven ? 5 : 38), .45 + draw() * .95);
    }
    if (woven) {
      ctx.fillStyle = "rgba(37,53,49,.22)";
      for (let x = 2; x < canvas.width; x += 4) {
        ctx.fillRect(x, 0, 1, canvas.height);
      }
    }
    material.map = new THREE.CanvasTexture(canvas);
    material.map.colorSpace = THREE.SRGBColorSpace;
    material.map.anisotropy = 4;
  }

  finishTexture(aluminium, false);
  finishTexture(acoustic, true);
  const chairWeave = wool.clone();
  finishTexture(chairWeave, true);

  function gradient(ctx, x, y, farX, farY, colors) {
    const paint = ctx.createLinearGradient(x, y, farX, farY);
    colors.forEach(([position, color]) => paint.addColorStop(position, color));
    return paint;
  }

  function city(ctx, width, height, relay = false) {
    const rand = random(relay ? 5402 : 1262);
    const horizon = height * .62;
    ctx.fillStyle = gradient(ctx, 0, 0, 0, height, [[0, "#202f48"], [.40, "#637a94"], [.65, "#d2a796"], [1, "#293947"]]);
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 56; i++) {
      const left = rand() * width;
      const y = height * (.09 + rand() * .41);
      const span = width * (.027 + rand() * .24);
      ctx.fillStyle = i % 2 ? "rgba(219,194,173,.08)" : "rgba(37,49,69,.10)";
      ctx.fillRect(left, y, span, 1 + height * rand() * .025);
    }

    const water = height * (relay ? .77 : .80);
    ctx.fillStyle = gradient(ctx, 0, horizon, 0, height, [[0, "#6c747a"], [.41, "#313e4a"], [1, "#101c27"]]);
    ctx.fillRect(0, horizon, width, height - horizon);
    for (let i = 0; i < 255; i++) {
      const y = water + rand() * (height - water);
      ctx.fillStyle = i % 3 === 0 ? "rgba(224,159,109,.19)" : "rgba(147,184,198,.12)";
      ctx.fillRect(rand() * width, y, 1 + rand() * width * .068, Math.max(.6, (y - water) / 48));
    }

    for (let layer = 0; layer < 3; layer++) {
      const footing = horizon + layer * height * .065;
      for (let x = -7; x < width + 4;) {
        const building = width * (.013 + rand() * .049);
        const h = height * (.031 + (rand() ** 1.6) * (.15 + layer * .052));
        const y = footing - h;
        const tones = ["#505564", "#2e3c49", "#22333f"];
        ctx.fillStyle = tones[layer];
        ctx.fillRect(x, y, building, h);
        if (rand() > .68) {
          ctx.fillRect(x + building * .28, y - h * .12, building * .43, h * .16);
          ctx.fillRect(x + building * .46, y - h * .33, Math.max(1, width * .002), h * .21);
        }
        for (let row = y + height * .016; row < footing - 2; row += Math.max(3, height * .022)) {
          for (let col = x + 2; col < x + building - 1; col += Math.max(3, width * .008)) {
            if (rand() < .43 + layer * .13) continue;
            ctx.fillStyle = layer === 2 ? "#c1ab8a" : "#9b9897";
            ctx.fillRect(col, row, Math.max(1, width * .0028), Math.max(1, height * .0047));
          }
        }
        x += building + width * rand() * .018;
      }
    }
    ctx.fillStyle = "#27343d";
    ctx.fillRect(0, water - height * .040, width, height * .024);
    for (let i = 0; i < 34; i++) {
      ctx.fillStyle = i % 3 === 0 ? "#f4c286" : "#a89a98";
      ctx.fillRect(width * i / 33, water - height * .051, width * .0023, height * .004);
    }
  }

  function studio(ctx, width, height) {
    ctx.fillStyle = gradient(ctx, 0, 0, 0, height, [[0, "#262b34"], [.49, "#1b2125"], [1, "#383133"]]);
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#43434b";
    ctx.fillRect(width * .255, height * .19, width * .49, height * .48);
    ctx.fillStyle = gradient(ctx, 0, 0, width, height, [[0, "#574b50"], [.38, "#a07a68"], [.64, "#695b63"], [1, "#526676"]]);
    ctx.fillRect(width * .269, height * .209, width * .463, height * .428);
    for (let i = 0; i < 43; i++) {
      const x = width * (.274 + i * .0106);
      ctx.fillStyle = i % 3 === 1 ? "rgba(24,25,30,.33)" : "rgba(246,202,160,.15)";
      ctx.fillRect(x, height * .22, 1 + width * .0023, height * .414);
    }
    ctx.fillStyle = gradient(ctx, 0, height * .68, 0, height, [[0, "#28242a"], [.45, "#464040"], [1, "#20222a"]]);
    ctx.beginPath();
    ctx.moveTo(width * .256, height * .64);
    ctx.lineTo(width * .744, height * .64);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    for (const [x, y, end, color] of [
      [.13, .09, .39, "rgba(157,201,229,.24)"],
      [.43, .06, .46, "rgba(248,201,158,.23)"],
      [.71, .06, .61, "rgba(233,179,153,.28)"],
      [.89, .12, .58, "rgba(152,199,237,.24)"],
    ]) {
      ctx.fillStyle = gradient(ctx, width * x, height * y, width * end, height * .77, [[0, color], [1, "rgba(247,218,190,0)"]]);
      ctx.beginPath();
      ctx.moveTo(width * (x - .015), height * y);
      ctx.lineTo(width * (x + .017), height * y);
      ctx.lineTo(width * (end + .11), height * .78);
      ctx.lineTo(width * (end - .10), height * .78);
      ctx.fill();
      ctx.fillStyle = "#fff1d6";
      ctx.fillRect(width * (x - .008), height * y, width * .016, Math.max(1, height * .008));
    }

    ctx.fillStyle = "#211b21";
    ctx.fillRect(width * .351, height * .642, width * .298, height * .022);
    for (const x of [.43, .59]) {
      ctx.fillRect(width * x, height * .66, width * .016, height * .13);
    }
    ctx.fillStyle = "#776151";
    ctx.fillRect(width * .363, height * .625, width * .275, height * .024);
    ctx.fillStyle = "#171d23";
    for (const x of [.14, .79]) {
      ctx.fillRect(width * x, height * .54, width * .055, height * .054);
      ctx.fillRect(width * (x + .027), height * .59, width * .009, height * .226);
      ctx.fillRect(width * (x + .011), height * .807, width * .046, Math.max(2, height * .012));
    }
  }

  function scope(ctx, width, height, kind) {
    ctx.fillStyle = "#111c21";
    ctx.fillRect(0, 0, width, height);
    const vectors = kind === "VECTOR";
    const side = width * (vectors ? .67 : .78);
    ctx.strokeStyle = "#374953";
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(i * side / 8, height * .10);
      ctx.lineTo(i * side / 8, height * .90);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(width * .035, height * (.10 + .80 * i / 8));
      ctx.lineTo(side, height * (.10 + .80 * i / 8));
      ctx.stroke();
    }
    if (vectors) {
      ctx.beginPath();
      ctx.arc(side * .53, height * .49, height * .32, 0, Math.PI * 2);
      ctx.stroke();
    }
    const rand = random(vectors ? 31 : 107);
    for (let channel = 0; channel < 4; channel++) {
      ctx.strokeStyle = ["#6dd6a1", "#80bdde", "#cfc083", "#cc8795"][channel];
      ctx.globalAlpha = .32 + channel * .13;
      ctx.beginPath();
      for (let step = 0; step <= 126; step++) {
        const travel = step / 126;
        const noise = rand() - .5;
        const x = vectors ? side * (.53 + .27 * Math.cos(travel * 43 + channel) * (travel + .08)) : side * (.05 + .93 * travel);
        const y = vectors ? height * (.49 + .25 * Math.sin(travel * 43 + channel) * (travel + .06)) :
          height * (.28 + .12 * channel + .066 * Math.sin(travel * 29 - channel) + .093 * noise * Math.sin(travel * Math.PI));
        if (step) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 5; i++) {
      const x = side + width * .027 * i + width * .025;
      const bar = height * (.41 + i * .037);
      ctx.fillStyle = "#487a63";
      ctx.fillRect(x, height * .19, width * .014, height * .64);
      ctx.fillStyle = "#73d79e";
      ctx.fillRect(x, height * .83 - bar, width * .014, bar);
      ctx.fillStyle = "#d9c47d";
      ctx.fillRect(x, height * .83 - bar, width * .014, height * .035);
    }
  }

  function paintScreen(ctx, width, height, feed, name, status = "") {
    const band = Math.max(16, height * .095);
    const contentHeight = height - band;
    ctx.clearRect(0, 0, width, height);
    if (feed === 0 || feed === 3) city(ctx, width, contentHeight, feed === 3);
    else if (feed === 1) studio(ctx, width, contentHeight);
    else scope(ctx, width, contentHeight, feed === 2 ? "VECTOR" : "WAVEFORM");
    ctx.fillStyle = "#151b20";
    ctx.fillRect(0, contentHeight, width, band);
    ctx.fillStyle = status === "PROGRAM" ? "#f38c6f" : status === "PREVIEW" ? "#90d8b6" : "#778d95";
    ctx.fillRect(width * .015, contentHeight + band * .22, width * .009, band * .55);
    ctx.font = `500 ${band * .44}px Consolas, monospace`;
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#cbdad9";
    ctx.fillText(status ? status + "  /  " + name : name, width * .038, contentHeight + band * .51);
    ctx.fillStyle = "#92a6aa";
    ctx.textAlign = "right";
    ctx.fillText("1080 / 50p", width * .975, contentHeight + band * .51);
    ctx.textAlign = "left";
  }

  function feedMonitor(feed, title, width, height, status) {
    let canvas, context;
    const material = screenMaterial((ctx, w, h) => {
      context = ctx;
      canvas = { width: w, height: h };
      paintScreen(ctx, w, h, feed, title, status);
    }, width, height);
    return {
      material,
      change(next) {
        if (next === feed) return;
        feed = next;
        paintScreen(context, canvas.width, canvas.height, next, feedNames[next], status);
        material.map.needsUpdate = true;
      },
    };
  }

  function monitor(u, y, w, width, height, material, tally, large = false) {
    bay.block(shroud, [u, y, w + .02], [width + .081, height + .078, .158]);
    bay.block(obsidian, [u, y, w - .065], [width + .039, height + .043, .026]);
    bay.panel(material, u, y, w - .081, width, height);
    bay.block(tally, [u + width * .42, y + height / 2 + .022, w - .082], [large ? .072 : .029, .009, .012]);
    for (const x of [-1, 1]) {
      bay.block(aluminium, [u + x * (width / 2 + .025), y - height * .37, w - .075], [.009, .022, .013]);
    }
  }

  const backProfile = new THREE.Shape();
  backProfile.moveTo(-.206, -.18);
  backProfile.quadraticCurveTo(-.25, -.17, -.254, -.11);
  backProfile.lineTo(-.272, .174);
  backProfile.quadraticCurveTo(-.273, .237, -.205, .248);
  backProfile.quadraticCurveTo(0, .272, .208, .245);
  backProfile.quadraticCurveTo(.269, .232, .269, .172);
  backProfile.lineTo(.248, -.123);
  backProfile.quadraticCurveTo(.238, -.173, .198, -.181);
  backProfile.closePath();
  const chairBack = new THREE.ExtrudeGeometry(backProfile, {
    depth: .022, bevelEnabled: true, bevelSize: .023, bevelThickness: .011, bevelSegments: 2, curveSegments: 8, steps: 1,
  });
  const chairSurround = solid(0x252c2d, .59, .43);

  function operatorSeat(u, w) {
    bay.place(chairBack, chairSurround, [u, .836, w - .12], [1, 1, 1], [-.139, 0, 0]);
    bay.place(chairBack, chairWeave, [u, .845, w - .136], [.91, .885, 1], [-.138, 0, 0]);
    bay.block(rubber, [u, .467, w + .014], [.49, .075, .44]);
    bay.ball(chairWeave, [u, .511, w + .018], [.242, .058, .207]);
    bay.block(graphite, [u, .508, w - .105], [.18, .086, .24]);
    bay.round(aluminium, [u, .283, w + .029], [.074, .292, .074]);
    bay.round(shroud, [u, .230, w + .029], [.096, .142, .096]);
    bay.block(shroud, [u, .615, w - .147], [.073, .237, .056], [-.26, 0, 0]);
    for (const side of [-1, 1]) {
      bay.block(shroud, [u + side * .264, .572, w + .017], [.041, .19, .045], [.18, 0, 0]);
      bay.block(rubber, [u + side * .261, .655, w + .047], [.080, .033, .237]);
    }
    for (let castor = 0; castor < 5; castor++) {
      const angle = castor * Math.PI * 2 / 5;
      const x = u + Math.sin(angle) * .257;
      const z = w + .029 + Math.cos(angle) * .257;
      bay.link(chairSurround, [u, .139, w + .029], [x, .066, z], .026);
      bay.disk(rubber, [x, .041, z], [.038, .037, .041], [0, angle, Math.PI / 2]);
      bay.disk(aluminium, [x, .044, z + .018], [.017, .006, .016], [Math.PI / 2, angle, 0]);
    }
  }

  // The monitor wall is set into a rear carrier with cable ducts and shadow gaps.
  bay.block(heavy, [0, 2.37, 5.57], [5.62, 2.77, .18]);
  for (const [y, height] of [[1.36, .17], [2.25, .06], [3.66, .128], [4.02, .21]]) {
    bay.block(aluminium, [0, y, 5.35], [5.49, height, .26]);
    bay.block(rubber, [0, y - height * .24, 5.211], [5.40, .032, .016]);
  }
  for (const x of [-2.72, 0, 2.72]) {
    bay.block(shroud, [x, 2.61, 5.35], [.095, 2.34, .19]);
  }
  for (let i = 0; i < 64; i++) {
    const x = -2.68 + i * .084;
    bay.block(graphite, [x, 4.02, 5.203], [.039, .127, .022]);
  }

  for (const side of [-1, 1]) {
    bay.block(acoustic, [side * 3.154, 2.18, 3.85], [.085, 3.69, 3.74]);
    for (let slat = 0; slat < 40; slat++) {
      const w = 2.065 + slat * .086;
      bay.block(slat % 4 === 0 ? aluminium : shroud, [side * 3.085, 2.23, w], [.076, 3.6, .035]);
    }
    bay.block(aluminium, [side * 3.05, .19, 3.85], [.17, .077, 3.63]);
    bay.block(rubber, [side * 3.03, 3.93, 3.85], [.19, .138, 3.64]);
    for (const w of [2.05, 4.05]) {
      bay.block(rubber, [side * 2.53, 4.095, w], [.53, .102, 1.9]);
      bay.block(aluminium, [side * 2.48, 4.033, w], [.071, .021, 1.32]);
      bay.block(warm, [side * 2.48, 4.018, w], [.027, .008, 1.29]);
    }
  }
  for (const w of [2.88, 4.13, 5.33]) {
    bay.block(shroud, [0, 4.176, w], [5.94, .118, .105]);
  }

  const previewDisplay = feedMonitor(1, "STUDIO CAM", 672, 390, "PREVIEW");
  const programDisplay = feedMonitor(0, "CITY CAM", 736, 390, "PROGRAM");
  monitor(previewX, screenY, wall, 1.96, 1.13, previewDisplay.material, previewTally, true);
  monitor(programX, screenY, wall, 2.54, 1.19, programDisplay.material, programTally, true);
  const inputs = [
    [0, "01 / CITY CAM"], [2, "02 / VECTOR"], [1, "03 / STUDIO CAM"],
    [4, "04 / WAVEFORM"], [3, "05 / RELAY"], [2, "06 / AUDIO"],
  ];
  inputs.forEach(([feed, title], index) => {
    const source = feedMonitor(feed, title, 360, 224);
    const tally = index === 0 ? sourceTallies[0] : index === 2 ? sourceTallies[1] : pathway;
    monitor((index - 2.5) * .886, 1.93, wall + .009, .81, .475, source.material, tally);
  });

  // Offset control consoles, meter ledges and individually capped faders.
  tabletop(bay, 0, .937, 3.66, 5.29, 1.04);
  bay.block(deskSkin, [0, .971, 3.089], [5.27, .043, .105]);
  bay.block(aluminium, [0, .955, 3.033], [5.13, .017, .019]);
  bay.block(graphite, [0, .747, 4.055], [5.11, .137, .217]);
  bay.block(heavy, [0, .375, 4.075], [4.89, .61, .096]);
  bay.block(pathway, [0, .236, 4.012], [4.74, .017, .019]);
  for (const x of [-2.46, -.88, .88, 2.46]) {
    bay.block(heavy, [x, .458, 3.73], [.128, .888, .679]);
    bay.block(aluminium, [x, .053, 3.55], [.217, .064, .625]);
  }

  const boardAngle = .16;
  const heightAt = (w) => 1.056 + (w - 3.415) * boardAngle;
  const boardRotation = [boardAngle, 0, 0];
  for (const u of [-1.76, 0, 1.76]) {
    bay.block(obsidian, [u, 1.034, 3.49], [u ? 1.31 : 1.93, .102, .677], boardRotation);
    bay.block(switchBody, [u, heightAt(3.49), 3.49], [u ? 1.27 : 1.89, .038, .637], boardRotation);
  }
  const slotHeight = heightAt(3.36) + .025;
  for (let index = 0; index < 31; index++) {
    const x = -2.335 + index * .154;
    const spacing = index > 8 && index < 22 ? .045 : .06;
    bay.block(rubber, [x, slotHeight, 3.335], [.021, .012, .236], boardRotation);
    for (const step of [-.085, -.044, 0, .044, .085]) {
      bay.block(aluminium, [x + .025, heightAt(3.335 + step) + .024, 3.335 + step], [.013, .004, .003]);
    }
    const w = 3.33 + ((index * 7) % 9 - 4) * .019;
    bay.block(brushed, [x, heightAt(w) + .038, w], [.060, .025, .038], boardRotation);
    bay.block(graphite, [x, heightAt(w) + .052, w], [.060, .007, .011], boardRotation);
    bay.round(rubber, [x, heightAt(3.53) + .047, 3.53], [.055, .042, .055]);
    bay.round(aluminium, [x, heightAt(3.53) + .072, 3.53], [.035, .009, .035]);
    for (let row = 0; row < 3; row++) {
      const p = 3.603 + row * .060;
      const key = keyTints[(index * 3 + row * 7 + Math.floor(index / 4)) % keyTints.length];
      bay.block(key, [x, heightAt(p) + .042, p], [spacing, .021, .038], boardRotation);
    }
  }
  bay.block(rubber, [.68, heightAt(3.293) + .044, 3.293], [.189, .055, .101], boardRotation);
  bay.block(takeTally, [.68, heightAt(3.293) + .075, 3.293], [.135, .019, .074], boardRotation);
  const takeLabel = labelPlate("TAKE", "TO PROGRAM", "#e6ad79");
  bay.place(new THREE.PlaneGeometry(.214, .057), takeLabel, [.68, heightAt(3.202) + .024, 3.202], [1, 1, 1], [-Math.PI / 2 + boardAngle, 0, 0]);

  for (const [u, feed] of [[-2.04, 2], [-1.30, 4], [1.28, 2], [2.02, 4]]) {
    const detail = feedMonitor(feed, feed === 2 ? "VECTOR / A" : "WAVEFORM / A", 392, 220);
    monitor(u, 1.29, 4.029, .665, .355, detail.material, pathway);
    bay.block(graphite, [u, 1.069, 4.08], [.071, .165, .079]);
    bay.block(brushed, [u, 1.006, 4.05], [.272, .028, .222]);
  }
  for (const [index, u] of [-1.72, 0, 1.69].entries()) {
    operatorSeat(u, index % 2 ? 2.22 : 2.35);
    const cluster = u - .09;
    for (let cable = 0; cable < 4; cable++) {
      bay.wire(cable === 0 ? trim : rubber, [
        [cluster + cable * .029, .805, 4.011], [cluster + .07 + cable * .029, .635, 4.129],
        [cluster + .13 + cable * .017, .356, 4.222], [cluster + .18 + cable * .021, .086, 4.341],
        [cluster + .46 + cable * .024, .080, 4.553], [cluster + .69 + cable * .027, .24, 4.936],
      ], .007, 20);
    }
  }

  for (const side of [-1, 1]) {
    const u = side * 2.815;
    bay.block(heavy, [u, 2.809, 5.13], [.235, .757, .285]);
    bay.block(shroud, [u, 2.81, 4.982], [.189, .671, .027]);
    for (const [y, size] of [[2.589, .087], [2.822, .081], [3.055, .051]]) {
      bay.disk(rubber, [u, y, 4.965], [size, .021, size], [Math.PI / 2, 0, 0]);
      bay.disk(graphite, [u, y, 4.949], [size * .82, .012, size * .82], [Math.PI / 2, 0, 0]);
      bay.disk(aluminium, [u, y, 4.942], [size * .31, .013, size * .31], [Math.PI / 2, 0, 0]);
    }
  }

  function signalPath(points, color) {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    const length = curve.getLength();
    bay.wire(rubber, points, .0075, 52, 6);
    const head = { value: 0 };
    const strength = { value: 0 };
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { head, strength, color: { value: new THREE.Color(color) }, metres: { value: length } },
      vertexShader: `
        varying float station;
        void main() {
          station = uv.x;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float head;
        uniform float strength;
        uniform float metres;
        uniform vec3 color;
        varying float station;
        void main() {
          float delta = (head - station) * metres;
          float core = exp(-delta * delta * 1040.0);
          float tail = smoothstep(-.012, .024, delta) * exp(-max(delta, 0.0) * 8.0);
          gl_FragColor = vec4(color * (1.0 + core * 2.2), strength * (core * .91 + tail * .72));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 84, .0105, 6, false), material);
    mesh.visible = false;
    mesh.userData.tourDecoration = true;
    bay.group.add(mesh);
    return { mesh, head, strength };
  }

  const feedRoutes = [
    signalPath([
      [-2.215, 1.676, 5.13], [-2.214, 1.471, 5.12], [-2.15, 1.426, 5.12],
      [-1.824, 1.426, 5.104], [-1.772, 1.514, 5.103], [-1.772, 2.346, 5.141],
    ], 0x91f6ca),
    signalPath([
      [-.443, 1.676, 5.13], [-.454, 1.496, 5.12], [-.51, 1.451, 5.12],
      [-.818, 1.451, 5.104], [-.886, 1.516, 5.104], [-.886, 2.345, 5.137],
    ], 0x9ee9ff),
  ];
  const programRoute = signalPath([
    [-.885, 2.345, 5.133], [-.886, 1.408, 5.089],
    [-.61, 1.180, 4.63], [-.51, 1.145, 3.903], [-.48, 1.117, 3.180],
    [-.36, 1.113, 3.126], [.62, 1.111, 3.127], [.723, 1.144, 3.198],
    [.73, 1.177, 3.993], [1.30, 1.19, 4.545], [1.745, 1.389, 5.084],
    [1.772, 1.49, 5.102], [1.772, 2.309, 5.140],
  ], 0xe2fc9b);

  let preview = 1;
  let selected = 1;
  const flights = { preview: undefined, program: undefined };

  function updateSourceTally(active) {
    sourceTallies.forEach((material, index) => { material.emissiveIntensity = index === selected ? .91 + active * 1.18 : .26; });
  }

  function stop(kind) {
    if (flights[kind]) flights[kind].path.mesh.visible = false;
    flights[kind] = undefined;
  }

  function updateTallies() {
    const previewSignal = flights.preview;
    const programSignal = flights.program;
    updateSourceTally(previewSignal?.power ?? 0);
    previewTally.emissiveIntensity = .49 + (previewSignal?.accent ?? 0) * 2.6 + (programSignal?.power ?? 0) * .21;
    programTally.emissiveIntensity = .67 + (programSignal?.accent ?? 0) * 2.8;
    takeTally.emissiveIntensity = .34 + (programSignal?.power ?? 0) * 2.30;
  }

  function switchFeed(kind, source) {
    if (kind === "preview") {
      preview = source;
      previewDisplay.change(source);
    } else {
      programDisplay.change(source);
    }
  }

  function activate(kind, source, now, reducedMotion) {
    stop(kind);
    if (kind === "program" && preview !== source) switchFeed("preview", source);
    if (reducedMotion) {
      switchFeed(kind, source);
      updateTallies();
      return kind === "preview" ? feedNames[source] + " in preview" : feedNames[source] + " on program";
    }
    const path = kind === "preview" ? feedRoutes[source] : programRoute;
    const duration = kind === "preview" ? 690 : 1480;
    flights[kind] = { source, path, duration, started: now, arrived: false, power: 0, accent: 0 };
    path.head.value = 0;
    path.strength.value = 0;
    path.mesh.visible = true;
    return kind === "preview" ? "Cueing " + feedNames[source] : "Routing " + feedNames[source] + " to program";
  }

  for (const [source, position, label] of [
    [0, [-2.215, 1.95, 5.13], "Preview city camera"],
    [1, [-.443, 1.95, 5.13], "Preview studio camera"],
  ]) {
    bay.hotspot({
      id: source ? "studio" : "city",
      label, position, radius: .27, hover: true,
      activate(now, reducedMotion) {
        selected = source;
        return activate("preview", source, now, reducedMotion);
      },
    });
  }
  bay.hotspot({
    id: "take", label: "Take preview to program", position: [.68, 1.33, 3.27], radius: .37,
    activate(now, reducedMotion) { return activate("program", selected, now, reducedMotion); },
  });

  function advance(kind, now) {
    const flight = flights[kind];
    if (!flight) return;
    const time = Math.max(0, now - flight.started);
    const sinceArrival = time - flight.duration;
    if (!flight.arrived && sinceArrival >= 0) {
      flight.arrived = true;
      switchFeed(kind, flight.source);
    }
    if (sinceArrival >= 451) {
      stop(kind);
      return;
    }
    const remaining = 1 - THREE.MathUtils.smoothstep(sinceArrival, 64, 450);
    flight.power = THREE.MathUtils.smoothstep(time, 0, 89) * remaining;
    flight.accent = THREE.MathUtils.smoothstep(sinceArrival, -90, 90) * remaining;
    flight.path.head.value = Math.min(1, time / flight.duration) + Math.max(0, sinceArrival) * .00042;
    flight.path.strength.value = flight.power;
  }

  bay.effect({
    update(now) {
      if (!flights.preview && !flights.program) return false;
      advance("preview", now);
      advance("program", now);
      updateTallies();
      return Boolean(flights.preview || flights.program);
    },
    clear() {
      for (const kind of Object.keys(flights)) {
        if (flights[kind]) switchFeed(kind, flights[kind].source);
        stop(kind);
      }
      updateTallies();
    },
  });
};
