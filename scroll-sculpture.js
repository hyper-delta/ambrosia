(() => {
  const partCount = 12;
  const turn = Math.PI * 2;
  const partAngle = turn / partCount;
  const rackOrder = [7, 9, 11, 10, 8, 6, 4, 2, 0, 1, 3, 5];
  const patchOrder = [5, 2, 1, 0, 3, 6, 9, 10, 11, 8, 7, 4];
  const shots = [
    { yaw: -.43, pitch: .23, roll: -.13, framing: 1, tint: [242, 203, 146] },
    { yaw: .50, pitch: .21, roll: -.07, framing: .78, tint: [180, 227, 152] },
    { yaw: -.26, pitch: .22, roll: .10, framing: 1, tint: [143, 219, 232] },
    { yaw: .74, pitch: .27, roll: -.17, framing: .94, tint: [223, 233, 177] },
  ];
  const clamp = (value) => Math.max(0, Math.min(1, value));
  const mix = (start, end, amount) => start + (end - start) * amount;

  function ease(value, start = 0, end = 1) {
    const t = clamp((value - start) / (end - start));
    return t * t * (3 - 2 * t);
  }

  window.createAmbrosiaScrollSculpture = function createAmbrosiaScrollSculpture(canvas, THREE) {
    const settings = { alpha: true, antialias: true, powerPreference: "low-power" };
    const context = canvas.getContext("webgl2", settings);
    if (!context) return null;

    const renderer = new THREE.WebGLRenderer({ canvas, context, ...settings });
    const { scene, camera, aim } = window.createAmbrosiaSculptureStage(THREE, renderer);
    const rig = new THREE.Group();
    scene.add(rig);
    const kit = window.createAmbrosiaSculptureModuleKit(THREE);
    const parts = Array.from({ length: partCount }, (_, index) => kit.makePart(index));
    rig.add(...parts);

    function pose(x, y, z, pitch = 0, yaw = 0, roll = 0) {
      return {
        position: new THREE.Vector3(x, y, z),
        rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, "ZYX")),
      };
    }

    const layouts = [
      Array.from({ length: partCount }, (_, index) => {
        const angle = index * partAngle;
        return pose(1.37 * Math.cos(angle), 1.37 * Math.sin(angle), 0, .22, -.11, angle + .22);
      }),
      rackOrder.map((slot) => {
        const row = Math.floor(slot / 2);
        return pose(slot % 2 === 0 ? -.735 : .735, (row - 2.5) * .43, row % 2 === 0 ? .06 : -.025, 1.42);
      }),
      patchOrder.map((slot) => {
        const column = slot % 3 - 1;
        const row = Math.floor(slot / 3);
        return pose(column * 1.50, (1.5 - row) * .66, column === 0 ? .09 : -.04, .02, column * -.10);
      }),
      Array.from({ length: partCount }, (_, index) => {
        const angle = index * partAngle;
        return pose(1.21 * Math.cos(angle), 1.21 * Math.sin(angle), -.09, 0, -.66, angle);
      }),
    ];
    const transmitter = parts.map((_, index) => {
      const column = Math.floor(index / 3) % 2;
      const layer = Math.floor(index / 6);
      return pose((column - .5) * 1.36, (index % 3 - 1) * .35, (layer - .5) * .50, Math.PI / 2);
    });

    const collar = new THREE.Group();
    const brushed = new THREE.MeshStandardMaterial({ color: 0x938875, metalness: .84, roughness: .28 });
    const collarBody = new THREE.Mesh(new THREE.TorusGeometry(.57, .061, 10, 64), brushed);
    const collarLip = new THREE.Mesh(new THREE.TorusGeometry(.492, .014, 8, 64), brushed);
    collarLip.position.z = .05;
    collar.add(collarBody, collarLip);
    rig.add(collar);

    const collarPositions = [
      new THREE.Vector3(0, 0, -.055),
      new THREE.Vector3(0, 0, -.85),
      new THREE.Vector3(0, 0, -.61),
      new THREE.Vector3(0, 0, -.44),
    ];
    const collarScales = [1, .69, .64, .89];
    const supportAngles = [0, Math.PI / 2, Math.PI / 2, 0];

    const hoop = new THREE.Group();
    const hoopMetal = new THREE.MeshStandardMaterial({ color: 0x46504c, metalness: .78, roughness: .32 });
    const hoopBody = new THREE.Mesh(new THREE.TorusGeometry(1.945, .052, 9, 96), hoopMetal);
    const hoopEdge = new THREE.Mesh(new THREE.TorusGeometry(1.957, .012, 7, 96), brushed);
    hoopEdge.position.z = .045;
    hoop.add(hoopBody, hoopEdge);
    rig.add(hoop);
    const hoopDepths = [-.20, -.82, -.79, .22];
    const hoopSizes = [1, .60, .62, .91];

    const routeMaterial = new THREE.MeshStandardMaterial({
      color: 0x40a3a1, metalness: .24, roughness: .38, emissive: 0x4cded1, emissiveIntensity: .24,
    });
    const routeSteps = 48;
    const routeSides = 5;
    const routes = [[5, 7, .38], [4, 11, .47], [6, 1, .52], [0, 8, .44]].map(([from, to, droop]) => {
      const start = layouts[2][from].position.clone().add(new THREE.Vector3(.42, -.09, .17));
      const finish = layouts[2][to].position.clone().add(new THREE.Vector3(-.38, -.09, .17));
      const leave = start.clone().add(new THREE.Vector3(0, -droop, .51));
      const enter = finish.clone().add(new THREE.Vector3(0, -droop, .42));
      const curve = new THREE.CubicBezierCurve3(start, leave, enter, finish);
      return new THREE.Mesh(new THREE.TubeGeometry(curve, routeSteps, .014, routeSides, false), routeMaterial);
    });
    rig.add(...routes);

    const feed = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.023, .047, 1.02, 12), brushed);
    mast.rotation.x = Math.PI / 2;
    mast.position.z = .06;
    const sensor = new THREE.Mesh(new THREE.CylinderGeometry(.18, .114, .15, 36), brushed);
    sensor.rotation.x = Math.PI / 2;
    sensor.position.z = .58;
    const indicator = new THREE.Mesh(new THREE.TorusGeometry(.118, .012, 7, 36), kit.accent);
    indicator.position.z = .657;
    feed.add(mast, sensor, indicator);
    rig.add(feed);

    const twist = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const drift = new THREE.Vector3();
    const signalPoint = new THREE.Vector3();
    const tint = new THREE.Color();
    const shot = { yaw: 0, pitch: 0, roll: 0, framing: 1, tint: [0, 0, 0] };

    function render(progress) {
      const opening = progress < 0;
      const handoff = ease(progress, 3.015, 3.72);
      const current = Math.min(3, Math.max(0, progress));
      const chapter = Math.min(2, Math.floor(current));
      const next = opening ? 0 : chapter + 1;
      const time = opening ? clamp(1 + progress) : current - chapter;
      const blend = opening ? 0 : ease(time, .06, .94);
      const spread = 1 - ease(time, .70, .99);
      const cameraSpread = opening ? spread : ease(time, .04, .39) * spread;
      const direction = chapter === 1 ? -1 : 1;
      const from = shots[chapter];
      const to = shots[next];
      let seatedTotal = 0;

      shot.yaw = mix(from.yaw, to.yaw, blend) + .26 * cameraSpread * direction - .13 * handoff;
      shot.pitch = mix(from.pitch, to.pitch, blend) + .085 * cameraSpread;
      shot.roll = mix(from.roll, to.roll, blend) - .085 * cameraSpread * direction;
      shot.framing = mix(from.framing, to.framing, blend) + .20 * handoff;
      for (let channel = 0; channel < 3; channel++) {
        shot.tint[channel] = mix(from.tint[channel], to.tint[channel], blend);
      }
      rig.position.set(.67 * handoff, .81 * handoff, -1.06 * handoff);
      rig.rotation.set(-.15 * handoff, .78 * handoff, .15 * handoff);

      for (let index = 0; index < partCount; index++) {
        const part = parts[index];
        const origin = layouts[chapter][index];
        const target = layouts[next][index];
        const pair = index % 2 === 0 ? 1 : -1;
        const offset = ((index * 7 + chapter * 3) % partCount) / (partCount - 1);
        const endOffset = ((index * 5 + 4 - chapter) % partCount) / (partCount - 1);
        const release = opening ? 1 : ease(time, .035 + offset * .11, .36 + offset * .08);
        const seatStart = opening ? .40 : .62;
        const seat = ease(time, seatStart + endOffset * .105, .855 + endOffset * .14);
        const transit = opening ? 0 : ease(time, .19 + offset * .09, .76 + endOffset * .10);
        seatedTotal += seat;
        const air = release * (1 - seat);
        const angle = index * partAngle + direction * mix(-.24, .29, transit);
        const radius = 2.12 + .14 * pair;
        drift.set(Math.cos(angle) * radius, Math.sin(angle) * radius * .89, pair * (1.05 + .18 * offset));
        part.position.copy(origin.position).lerp(target.position, transit).lerp(drift, air * .91);

        part.quaternion.copy(origin.rotation).slerp(target.rotation, transit);
        euler.set((.45 + offset * .68) * air * pair, .91 * air * direction, .47 * air * pair);
        part.quaternion.multiply(twist.setFromEuler(euler));
        if (handoff > 0) {
          const fold = ease(handoff, offset * .17, .82 + offset * .18);
          part.position.lerp(transmitter[index].position, fold);
          part.quaternion.slerp(transmitter[index].rotation, fold);
        }
      }

      collar.position.copy(collarPositions[chapter]).lerp(collarPositions[next], blend);
      collar.position.z -= cameraSpread * .84;
      collar.scale.setScalar(mix(collarScales[chapter], collarScales[next], blend) * (1 - .52 * handoff));
      const supportAngle = mix(supportAngles[chapter], supportAngles[next], blend);
      collar.rotation.y = supportAngle + cameraSpread * .48 * direction;

      hoop.position.z = mix(hoopDepths[chapter], hoopDepths[next], blend) - cameraSpread * .76;
      hoop.scale.setScalar(mix(hoopSizes[chapter], hoopSizes[next], blend) * (1 - .63 * handoff));
      hoop.rotation.y = supportAngle + cameraSpread * .64 * direction + .61 * handoff;

      const routing = ease(current, 1.92, 1.995) * (1 - ease(current, 2, 2.10));
      routes.forEach((route, index) => {
        const length = Math.floor(ease(routing, index * .10, .7 + index * .10) * routeSteps);
        route.visible = length > 0;
        route.geometry.setDrawRange(0, length * routeSides * 6);
      });

      const focus = ease(current, 2.78, 3);
      feed.visible = focus > 0;
      feed.position.z = -.76 * (1 - focus);
      feed.scale.setScalar(mix(.5, 1, focus));

      tint.setRGB(...shot.tint.map(channel => channel / 255), THREE.SRGBColorSpace);
      kit.accent.color.copy(tint);
      kit.accent.emissive.copy(tint);
      aim(shot, cameraSpread);
      renderer.render(scene, camera);
      feed.localToWorld(signalPoint.set(0, 0, .657)).project(camera);
      return {
        chapter: next,
        seated: seatedTotal / partCount,
        signal: { x: (1 + signalPoint.x) / 2, y: (1 - signalPoint.y) / 2 },
      };
    }

    function resize(width, height, ratio) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    return { resize, render };
  };
})();
