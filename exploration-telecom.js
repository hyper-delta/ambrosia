window.buildAmbrosiaTelecom = function buildAmbrosiaTelecom(bay, room, kit) {
  const { THREE, solid, lamp, labelPlate, screenMaterial, heavy, trim, brushed, voidBlack, ice } = kit;
  const tau = 2 * Math.PI;
  const galvanized = solid(0x637374, .49, .59);
  const slate = solid(0x354648, .74, .32);
  const concrete = solid(0x505b54, .91, .06);
  const seam = solid(0x1c2926, .85, .16);
  const radome = solid(0xabb0a3, .57, .19);
  const shell = solid(0x586663, .64, .54);
  const copper = solid(0x94744e, .48, .65);
  const isolation = solid(0x395e4a, .77, .14);
  const marker = lamp(0x659b87, .5);
  const flood = lamp(0xf7dcae, 1.08);
  const transmit = lamp(0x8bd1af, .64);
  const receive = lamp(0x91c8d5, .52);
  const earth = lamp(0xc9db8d, .51);
  const hex = new THREE.CylinderGeometry(.5, .5, 1, 6);
  const v = (point) => new THREE.Vector3(...point);

  function grit(index) {
    let value = Math.imul(index + 712, 0x45d9f3b);
    value = Math.imul(value ^ value >>> 16, 0x45d9f3b);
    return ((value ^ value >>> 16) >>> 0) / 4294967296;
  }

  const grain = document.createElement("canvas");
  grain.width = 256;
  grain.height = 128;
  const paint = grain.getContext("2d");
  paint.fillStyle = "#babcb1";
  paint.fillRect(0, 0, grain.width, grain.height);
  for (let i = 0; i < 3800; i++) {
    paint.globalAlpha = .09 + .17 * grit(i * 3);
    paint.fillStyle = i % 3 === 0 ? "#e5e0d5" : "#454a43";
    paint.fillRect(grit(i) * grain.width, grit(i + 4700) * grain.height, 1 + grit(i + 400) * 3.7, 1 + grit(i + 28000) * 2);
  }
  concrete.map = new THREE.CanvasTexture(grain);
  concrete.map.colorSpace = THREE.SRGBColorSpace;
  concrete.bumpMap = concrete.map;
  concrete.bumpScale = .014;

  const anodized = document.createElement("canvas");
  anodized.width = 256;
  anodized.height = 256;
  const finish = anodized.getContext("2d");
  finish.fillStyle = "#cdd1c8";
  finish.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7650; i++) {
    const shade = i % 4 === 0 ? "#e8e8db" : "#848f88";
    finish.globalAlpha = grit(i + 512) * .15;
    finish.fillStyle = shade;
    finish.fillRect(grit(i + 110) * 256, grit(i + 711) * 256, 1.5 + grit(i + 91) * 5, 1);
  }
  const dishFinish = new THREE.CanvasTexture(anodized);
  dishFinish.colorSpace = THREE.SRGBColorSpace;
  const enamel = solid(0xa5b3ac, .52, .39);
  enamel.side = THREE.DoubleSide;
  enamel.map = dishFinish;
  enamel.bumpMap = dishFinish;
  enamel.bumpScale = .004;

  function skyline() {
    const dusk = screenMaterial((ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#081722");
      sky.addColorStop(.45, "#183040");
      sky.addColorStop(.69, "#2f4c58");
      sky.addColorStop(.83, "#556866");
      sky.addColorStop(1, "#384b4d");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 180; i++) {
        ctx.save();
        ctx.translate(grit(i + 625) * w, h * (.26 + .56 * grit(i + 1300)));
        ctx.scale(30 + grit(i * 8) * 213, 3 + grit(i + 350) * 13);
        const cloud = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        cloud.addColorStop(0, i % 5 === 0 ? "#a4bbb41c" : "#091b262c");
        cloud.addColorStop(1, "#10212a00");
        ctx.fillStyle = cloud;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
      for (let i = 0; i < 92; i++) {
        ctx.fillStyle = i % 10 === 0 ? "#c6d5c251" : "#b4cac636";
        ctx.fillRect(w * grit(i + 3110), h * .61 * grit(i + 822), 1, 1);
      }
    }, 1024, 512);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(39, 13.3), dusk);
    sky.name = "Low dusk sky";
    sky.position.set(0, 3.70, 19);
    sky.rotation.y = Math.PI;
    sky.userData.tourDecoration = true;
    const unlit = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const buildings = new THREE.InstancedMesh(new THREE.BoxGeometry(), unlit, 176);
    const windows = new THREE.InstancedMesh(new THREE.PlaneGeometry(), unlit, 1350);
    buildings.name = "Dusk city silhouettes";
    windows.name = "Distant city lights";
    buildings.userData.tourDecoration = windows.userData.tourDecoration = true;
    const pose = new THREE.Object3D();
    const ink = [0x23343b, 0x1c2d34, 0x17272e, 0x102022].map((color) => new THREE.Color(color));
    const pane = [0x665944, 0xb39262, 0x475c5a, 0x61756c].map((color) => new THREE.Color(color));
    let windowIndex = 0;
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 44; column++) {
        const index = row * 44 + column;
        const x = (column - 21.5) * .65 + (grit(index) - .5) * .44;
        const z = 16 - row * 2.55 + grit(index + 73) * 1.16;
        const width = .19 + grit(index + 442) * .51;
        const depth = .23 + grit(index + 77) * .62;
        const top = -.12 + grit(index + 8) * .54 + (row < 2 && index % 12 === 0 ? .38 : 0);
        const height = top + .84;
        pose.rotation.set(0, 0, 0);
        pose.position.set(x, top - height * .5, z);
        pose.scale.set(width, height, depth);
        pose.updateMatrix();
        buildings.setMatrixAt(index, pose.matrix);
        buildings.setColorAt(index, ink[row]);
        if (row === 0) continue;
        const slots = Math.round(width / .10);
        pose.rotation.y = Math.PI;
        for (let story = 0; story < 4; story++) {
          for (let slot = 0; slot < slots; slot++) {
            const seed = index * 33 + story * 15 + slot;
            if (grit(seed + 1000) < .68) continue;
            pose.position.set(x - width * .5 + width * (slot + .5) / slots, top - .059 - story * .115, z - depth * .5 - .002);
            pose.scale.set(.017 + .020 * grit(seed * 16), .016, 1);
            pose.updateMatrix();
            windows.setMatrixAt(windowIndex, pose.matrix);
            windows.setColorAt(windowIndex++, pane[seed % pane.length]);
          }
        }
      }
    }
    windows.count = windowIndex;
    buildings.computeBoundingSphere();
    windows.computeBoundingSphere();
    bay.group.add(sky, buildings, windows);
  }

  function bolt(point, diameter = .037, rotation) {
    bay.place(hex, galvanized, point, [diameter, .017, diameter], rotation);
  }

  function mast(u, w, height, baseWidth = .74) {
    bay.block(concrete, [u, .105, w], [baseWidth, .21, .77]);
    bay.block(slate, [u, .235, w], [.43, .05, .43]);
    bay.round(galvanized, [u, height * .5 + .25, w], [.102, height, .102]);
    bay.round(trim, [u, height + .239, w], [.115, .037, .115]);
    for (const dx of [-.16, .16]) {
      for (const dw of [-.155, .155]) {
        bay.disk(trim, [u + dx, .265, w + dw], [.063, .011, .063]);
        bolt([u + dx, .278, w + dw]);
      }
    }
    for (const y of [.44, 1.05, 1.78, 2.48]) {
      if (y > height) break;
      bay.round(brushed, [u, y, w], [.15, .052, .15]);
      bay.block(heavy, [u + .09, y, w], [.086, .046, .102]);
      bolt([u + .142, y, w - .039], .023, [0, 0, Math.PI / 2]);
    }
  }

  function feederTray(near, far, u) {
    const length = far - near;
    const w = (near + far) * .5;
    for (const side of [-1, 1]) {
      bay.block(galvanized, [u + side * .21, .113, w], [.041, .097, length]);
      bay.block(brushed, [u + side * .232, .074, w], [.039, .016, length + .005]);
    }
    for (let step = 0; step < Math.floor(length / .105); step++) {
      const z = near + (step + .55) * .105;
      bay.block(step % 2 === 0 ? slate : trim, [u, .085, z], [.43, .032, .056]);
      if (step % 4 !== 0) continue;
      bay.block(heavy, [u, .035, z], [.465, .07, .068]);
      for (const side of [-1, 1]) bolt([u + side * .22, .164, z], .022);
    }
    bay.block(isolation, [u - .245, .133, w], [.012, .021, length]);
    bay.block(marker, [u - .253, .133, w], [.006, .009, length - .065]);
  }

  function rooftop() {
    bay.block(concrete, [0, .385, 5.62], [6.65, .77, .33]);
    bay.block(slate, [0, .788, 5.60], [6.69, .047, .39]);
    bay.block(galvanized, [0, .815, 5.60], [6.71, .011, .415]);
    bay.block(seam, [0, .077, 5.425], [6.68, .154, .022]);
    for (let i = -3; i <= 3; i++) {
      const x = i * .94;
      bay.block(seam, [x, .419, 5.450], [.009, .676, .005]);
      bay.block(slate, [x, .804, 5.60], [.018, .021, .42]);
    }
    for (const u of [-2.44, 2.44]) {
      bay.block(slate, [u, .088, 5.325], [.43, .135, .208]);
      bay.block(heavy, [u, .166, 5.329], [.35, .046, .13]);
      bay.block(flood, [u, .179, 5.267], [.28, .014, .014]);
    }
    for (let tile = -2; tile <= 2; tile++) {
      const u = tile * 1.225;
      bay.block(concrete, [u, .017, 4.69], [1.20, .034, 1.47]);
      bay.block(concrete, [u, .012, 5.428], [1.20, .024, .33]);
    }
    feederTray(2.88, 5.37, -2.59);
    feederTray(3.10, 5.44, 2.66);
  }

  function roundedPlate(width, height, depth, radius) {
    const x = width / 2;
    const y = height / 2;
    const r = radius;
    const outline = new THREE.Shape();
    outline.moveTo(-x + r, -y);
    outline.lineTo(x - r, -y);
    outline.quadraticCurveTo(x, -y, x, -y + r);
    outline.lineTo(x, y - r);
    outline.quadraticCurveTo(x, y, x - r, y);
    outline.lineTo(-x + r, y);
    outline.quadraticCurveTo(-x, y, -x, y - r);
    outline.lineTo(-x, -y + r);
    outline.quadraticCurveTo(-x, -y, -x + r, -y);
    return new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, -depth * .5);
  }

  const panelBody = roundedPlate(.355, 1.48, .123, .038);
  const panelFace = roundedPlate(.309, 1.416, .032, .030);
  function arrayPanel(u, y, w, mastU, mastW) {
    bay.place(panelBody, shell, [u, y, w], [1, 1, 1]);
    bay.place(panelFace, radome, [u, y, w - .075], [1, 1, 1]);
    for (const edge of [-1, 1]) {
      bay.block(galvanized, [u, y + edge * .607, w + .088], [.393, .062, .102]);
      bay.link(galvanized, [u, y + edge * .607, w + .10], [mastU, y + edge * .607, mastW], .029);
      bay.round(brushed, [mastU, y + edge * .607, mastW], [.15, .067, .15]);
      for (const screw of [-1, 1]) bolt([u + screw * .172, y + edge * .607, w + .032], .025, [Math.PI / 2, 0, 0]);
    }
    for (let socket = -1; socket <= 1; socket++) {
      const x = u + socket * .086;
      bay.round(galvanized, [x, y - .765, w + .029], [.043, .077, .045]);
      bay.round(heavy, [x, y - .822, w + .034], [.044, .067, .044]);
      bay.wire(socket === 0 ? trim : voidBlack, [
        [x, y - .838, w + .033], [x, y - .963 - Math.abs(socket) * .029, w + .027],
        [THREE.MathUtils.lerp(x, mastU, .68) + socket * .023, y - .996, mastW + .088],
        [mastU + socket * .023, y - .915, mastW + .126], [mastU + socket * .023, .59, mastW + .137],
        [mastU + socket * .026, .24, mastW + .08], [mastU + socket * .037, .156, mastW - .20]
      ], .0097, 30, 6);
    }
  }

  function parabolicDish(center, radius, depth, yaw, pitch, support, lens) {
    const location = v(center);
    const rotation = new THREE.Euler(pitch, yaw, 0, "YXZ");
    const transform = (x, y, z) => new THREE.Vector3(x, y, z).applyEuler(rotation).add(location);
    const segments = 64;
    const rings = 12;
    const positions = [0, 0, 0];
    const coordinates = [.5, .5];
    const indices = [];
    for (let ring = 1; ring <= rings; ring++) {
      const fraction = ring / rings;
      for (let index = 0; index < segments; index++) {
        const theta = tau * index / segments;
        const x = Math.cos(theta) * fraction;
        const y = Math.sin(theta) * fraction;
        positions.push(x * radius, y * radius, -depth * fraction ** 2);
        coordinates.push(.5 + x * .5, .5 + y * .5);
        const a = 1 + (ring - 1) * segments + index;
        const b = 1 + (ring - 1) * segments + (index + 1) % segments;
        if (ring === 1) indices.push(0, b, a);
        else indices.push(a, b - segments, b, a, a - segments, b - segments);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(coordinates, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const dish = new THREE.Mesh(geometry, enamel);
    dish.position.copy(location);
    dish.rotation.copy(rotation);
    bay.group.add(dish);

    for (const [fraction, gauge, material] of [[1, .015, brushed], [.51, .0019, galvanized], [.78, .002, galvanized]]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * fraction, gauge, 7, 68), material);
      rim.position.copy(transform(0, 0, -depth * fraction ** 2 - .004));
      rim.rotation.copy(rotation);
      bay.group.add(rim);
    }
    for (let rib = 0; rib < 12; rib++) {
      const theta = tau * rib / 12;
      const path = [.23, .43, .64, .86, .99].map((fraction) => transform(
        Math.cos(theta) * radius * fraction, Math.sin(theta) * radius * fraction, -depth * fraction ** 2 - .005
      ).toArray());
      bay.wire(rib % 3 === 0 ? galvanized : shell, path, .0038, 10);
      bay.ball(galvanized, transform(Math.cos(theta) * radius * .962, Math.sin(theta) * radius * .962, -depth * .929 - .016).toArray(), [.017, .017, .017]);
    }
    const feedDepth = -depth - radius * .43;
    const feed = transform(0, 0, feedDepth);
    for (let leg = 0; leg < 3; leg++) {
      const theta = tau * leg / 3 + .38;
      const bracket = transform(Math.cos(theta) * radius * .88, Math.sin(theta) * radius * .88, -depth * .775 - .02);
      bay.link(galvanized, bracket.toArray(), feed.toArray(), .014);
      bay.ball(brushed, bracket.toArray(), [.039, .036, .032]);
    }
    const throat = new THREE.Mesh(new THREE.CylinderGeometry(.071, .040, .162, 22), galvanized);
    throat.position.copy(feed);
    throat.rotation.copy(rotation);
    throat.rotateX(Math.PI / 2);
    bay.group.add(throat);
    const tip = transform(0, 0, feedDepth - .095);
    const diode = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .015, 16), lens);
    diode.position.copy(tip);
    diode.rotation.copy(rotation);
    diode.rotateX(Math.PI / 2);
    bay.group.add(diode);
    bay.link(heavy, center, [support[0], center[1], support[1]], .092);
    bay.link(galvanized, center, [support[0], center[1] - .23, support[1]], .045);
    return { tip, center: location, rotation, radius, depth };
  }

  function cabinet() {
    const front = 3.85;
    const u = .49;
    bay.block(concrete, [u, .096, 4.084], [1.075, .19, .65]);
    bay.place(roundedPlate(1.02, 1.056, .50, .035), slate, [u, .705, 4.11], [1, 1, 1]);
    bay.block(galvanized, [u, 1.248, 4.108], [1.08, .052, .568]);
    bay.block(heavy, [u, .31, front], [.93, .20, .024]);
    bay.block(slate, [u, .71, front - .014], [.915, .57, .04]);
    bay.block(trim, [u, .994, front - .04], [.91, .104, .059]);
    for (const offset of [-.043, .043]) bay.block(galvanized, [u, .99 + offset, front - .071], [.91, .017, .013]);
    for (let i = 0; i < 13; i++) {
      const x = u - .40 + i * .064;
      bay.block(voidBlack, [x, .977, front - .077], [.030, .030, .011]);
      bay.block(i === 2 ? transmit : i === 9 ? receive : i % 3 === 0 ? marker : ice,
        [x, 1.014, front - .078], [.013, .010, .009]);
      if (i > 2 && i < 11) bay.block(seam, [x, .306, front - .028], [.041, .101, .009]);
    }
    bay.panel(labelPlate("RF BACKHAUL", "TRANSMIT / RECEIVE", "#abdace"), u - .18, .792, front - .037, .435, .098);
    bay.block(heavy, [u + .309, .746, front - .039], [.051, .176, .046]);
    bay.block(brushed, [u + .309, .742, front - .069], [.021, .108, .021]);
    for (const x of [-.438, .438]) for (const y of [.429, .931]) bolt([u + x, y, front - .062], .026, [Math.PI / 2, 0, 0]);
    const side = u + .58;
    bay.block(heavy, [side, .637, 4.22], [.15, .513, .39]);
    bay.block(copper, [side + .085, .664, 4.21], [.027, .087, .342]);
    bay.block(marker, [side + .105, .749, 4.045], [.009, .021, .024]);
    for (let i = 0; i < 5; i++) {
      const z = 4.075 + i * .059;
      bolt([side + .109, .666, z], .043, [0, 0, Math.PI / 2]);
      bay.wire(i % 2 === 0 ? isolation : heavy, [
        [side + .121, .645, z], [side + .183 + i * .011, .578, z + .012],
        [side + .166 + i * .012, .235, z + .043], [side + .20 + i * .014, .14, z + .087],
        [side + .62 + i * .01, .136, z + .14], [2.42, .14, z + .20], [2.66, .14, z + .32]
      ], .008, 21);
    }
    return { start: [u - .402, 1.24, 4.019], ground: [side + .105, .69, 4.15] };
  }

  skyline();
  rooftop();
  mast(-.82, 4.77, 3.38);
  mast(1.87, 5.18, 3.07);
  mast(-2.24, 5.075, 3.23, .69);
  mast(2.56, 4.80, 3.49, .73);
  mast(.08, 5.21, 2.56, .52);
  arrayPanel(-2.36, 2.73, 4.84, -2.24, 5.075);
  arrayPanel(-1.994, 2.54, 4.94, -2.24, 5.075);
  arrayPanel(2.54, 2.755, 4.48, 2.56, 4.80);
  arrayPanel(2.20, 2.79, 4.57, 2.56, 4.80);
  for (const u of [-2.24, 2.56]) {
    const sign = Math.sign(u);
    bay.link(galvanized, [u, 1.95, 5.06], [u - sign * .47, .28, 5.04], .035);
    bay.link(galvanized, [u, 2.32, 5.07], [u, .28, 5.40], .027);
    for (const y of [.63, 1.11, 1.58]) {
      bay.block(heavy, [u, y, 5.07], [.29, .046, .23]);
      bay.block(brushed, [u, y, 4.965], [.247, .018, .048]);
    }
  }
  const main = parabolicDish([-.82, 2.34, 4.35], .908, .277, -.25, -.085, [-.82, 4.77], transmit);
  const remote = parabolicDish([1.70, 2.67, 4.943], .477, .153, .38, .015, [1.87, 5.18], receive);
  const source = cabinet();
  bay.link(galvanized, [-.64, 1.25, 4.19], [-.82, 1.25, 4.70], .029);
  bay.block(heavy, [-.64, 1.25, 4.15], [.247, .163, .121]);
  bay.panel(labelPlate("BOND TEST", "SITE EARTH", "#d7dbac"), -.64, 1.265, 4.085, .173, .048);
  bay.block(earth, [-.636, 1.214, 4.082], [.020, .014, .012]);

  const feeder = [v(source.start), v([.06, 1.32, 4.05]), v([-.42, 1.35, 4.31]), v([-.73, 1.45, 4.565]),
    v([-.899, 1.96, 4.566]), v([-.9, 2.12, 4.26]), main.tip];
  const bonding = [v([-.64, 1.192, 4.136]), v([-.65, 1.118, 4.28]), v([-.78, .57, 4.55]), v([-.61, .17, 4.48]),
    v([.25, .157, 4.428]), v([.93, .167, 4.595]), v(source.ground), v([1.24, .643, 4.197]), v([1.33, .30, 4.27]),
    v([1.48, .14, 4.31]), v([1.90, .137, 4.47]), v([2.60, .137, 4.60]), v([2.67, .42, 4.72]), v([2.56, .62, 4.80])];
  bay.wire(voidBlack, feeder.map(p => p.toArray()), .018, 72, 8);
  bay.wire(isolation, bonding.map(p => p.toArray()), .014, 56, 7);
  for (const y of [1.52, 1.84, 2.04]) bay.block(galvanized, [-.899, y, 4.55], [.067, .026, .092]);

  const color = new THREE.Color(0xa2e3e8);
  function signalTube(points, tint, name) {
    const uniforms = { head: { value: 0 }, strength: { value: 0 }, color: { value: new THREE.Color(tint) } };
    const material = new THREE.ShaderMaterial({
      uniforms,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      vertexShader: [
        "varying float along;",
        "void main() {",
        "  along = uv.x;",
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform float head;",
        "uniform float strength;",
        "uniform vec3 color;",
        "varying float along;",
        "void main() {",
        "  float delta = head - along;",
        "  float offset = delta * 21.;",
        "  float core = exp(-offset * offset);",
        "  float tail = step(0., delta) * exp(-max(0., delta) * 9.);",
        "  float ends = smoothstep(-.023, .023, along) * (1. - smoothstep(.985, 1.025, along));",
        "  gl_FragColor = vec4(color * (1.12 + .8 * core), strength * ends * (core * .73 + tail * .35));",
        "  #include <colorspace_fragment>",
        "}"
      ].join("\n"),
    });
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 88, .023, 8, false);
    const mesh = new THREE.Mesh(tube, material);
    mesh.name = name;
    mesh.userData.tourDecoration = true;
    mesh.visible = false;
    bay.group.add(mesh);
    return { mesh, uniforms };
  }

  const feedSignal = signalTube(feeder, 0xa2e3e8, "RF feeder pulse");
  const groundSignal = signalTube(bonding, 0xcde485, "Earth bonding pulse");
  const path = new THREE.CatmullRomCurve3([
    main.tip.clone(), new THREE.Vector3(-.34, 2.46, 3.79),
    new THREE.Vector3(.36, 2.58, 3.84), new THREE.Vector3(1.03, 2.66, 4.04), remote.tip.clone()
  ]);

  const ringShape = new THREE.TorusGeometry(1, .028, 6, 56);
  function effectRing(name) {
    const material = new THREE.MeshBasicMaterial({
      color, transparent: true, depthWrite: false, opacity: 0,
      blending: THREE.AdditiveBlending, toneMapped: false
    });
    const mesh = new THREE.Mesh(ringShape, material);
    mesh.name = name;
    mesh.userData.tourDecoration = true;
    mesh.visible = false;
    bay.group.add(mesh);
    return mesh;
  }

  const bursts = Array.from({ length: 5 }, () => effectRing("Radio wavefront"));
  const dishes = [main, remote].map((site) => {
    const mesh = effectRing("Dish response");
    mesh.rotation.copy(site.rotation);
    return { mesh, site };
  });
  const normal = new THREE.Vector3(0, 0, 1);
  const tangent = new THREE.Vector3();
  let started = 0;
  let mode;
  let still = false;

  function showTube(signal, head, strength) {
    signal.mesh.visible = strength > .005;
    signal.uniforms.head.value = head;
    signal.uniforms.strength.value = strength;
  }

  function dishEcho(index, time, power) {
    const { mesh, site } = dishes[index];
    mesh.visible = time >= 0 && time < 1;
    if (!mesh.visible) return;
    const scale = .16 + .84 * time;
    mesh.position.set(0, 0, -site.depth * scale ** 2 - .016).applyEuler(site.rotation).add(site.center);
    mesh.scale.setScalar(site.radius * scale);
    mesh.material.opacity = power * Math.sin(Math.PI * time);
  }

  function radioTrace(time, duration) {
    const progress = THREE.MathUtils.clamp(time / 1.04, 0, 1);
    showTube(feedSignal, progress, .96 * (1 - THREE.MathUtils.smoothstep(time, .89, 1.18)));
    transmit.emissiveIntensity = .64 + 1.55 * Math.sin(progress * Math.PI) ** 2 * (1 - THREE.MathUtils.smoothstep(time, .92, 1.25));
    dishEcho(0, (time - .79) / 1.05, .86);
    dishEcho(1, (time - 1.97) / 1.26, .94);
    for (let i = 0; i < bursts.length; i++) {
      const pulse = bursts[i];
      const t = (time - .99 - i * .16) / 1.15;
      pulse.visible = t > 0 && t < 1;
      if (!pulse.visible) continue;
      path.getPointAt(t, pulse.position);
      path.getTangentAt(t, tangent);
      pulse.quaternion.setFromUnitVectors(normal, tangent);
      pulse.scale.setScalar((.11 + Math.sin(Math.PI * t) * .19) * (1 - i * .056));
      pulse.material.opacity = .79 * Math.sin(Math.PI * t) * (1 - i * .095);
    }
    receive.emissiveIntensity = .52 + 2.7 * THREE.MathUtils.smoothstep(time, 1.94, 2.22) * (1 - THREE.MathUtils.smoothstep(time, 2.38, duration));
  }

  function groundTrace(time, duration) {
    const progress = THREE.MathUtils.clamp(time / 1.86, 0, 1);
    showTube(groundSignal, progress, .88 * (1 - THREE.MathUtils.smoothstep(time, 1.74, duration)));
    earth.emissiveIntensity = .51 + 1.95 * THREE.MathUtils.smoothstep(time, .15, .42) * (1 - THREE.MathUtils.smoothstep(time, 1.62, duration));
  }

  function update(now) {
    if (!mode) return false;
    const seconds = (now - started) / 1000;
    const feed = mode === "trace";
    const duration = feed ? 3.45 : 2.42;
    if (!still && seconds >= duration) {
      clear();
      return false;
    }
    const time = still ? (feed ? 2.35 : .91) : seconds;
    if (feed) radioTrace(time, duration);
    else groundTrace(time, duration);
    return !still;
  }

  function clear() {
    mode = undefined;
    feedSignal.mesh.visible = groundSignal.mesh.visible = false;
    for (const burst of bursts) burst.visible = false;
    for (const { mesh } of dishes) mesh.visible = false;
    transmit.emissiveIntensity = .64;
    receive.emissiveIntensity = .52;
    earth.emissiveIntensity = .51;
  }

  function activate(action, now, reducedMotion) {
    if (mode !== action || still || now - started >= 420) {
      clear();
      mode = action;
      started = now;
      still = reducedMotion;
      update(now);
    }
    if (action === "trace") return reducedMotion ? "Rooftop receiver highlighted." : "Tracing the radio signal from the feeder to the rooftop receiver.";
    return reducedMotion ? "Mast grounding path highlighted." : "Tracing the copper grounding path from the mast.";
  }

  bay.hotspot({
    id: "radio-link",
    label: "Trace radio link",
    position: main.tip.toArray(),
    radius: .62,
    hover: true,
    activate: (now, reducedMotion) => activate("trace", now, reducedMotion),
  });
  bay.hotspot({
    id: "bonding-check",
    label: "Check grounding",
    position: [-.64, 1.242, 4.065],
    radius: .23,
    hover: true,
    activate: (now, reducedMotion) => activate("ground", now, reducedMotion),
  });
  bay.effect({ update, clear });
};

