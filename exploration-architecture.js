window.buildAmbrosiaArchitecture = function buildAmbrosiaArchitecture(THREE, scene, world) {
  const aisle = 3.15;
  const bayDepth = 9;
  const bayHalfLength = 3.3;
  const front = world.front ?? 13;
  const end = world.end ?? -39.7;
  const ceilingHeight = 2.85;
  const rooms = world.rooms.slice().sort((first, second) => second.z - first.z);
  const architecture = new THREE.Group();
  architecture.name = "Basalt gallery";
  scene.add(architecture);
  world.architecture = architecture;

  let seed = 16831;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function noise(x, y, salt) {
    const left = Math.floor(x);
    const top = Math.floor(y);
    const dx = x - left;
    const dy = y - top;
    const u = dx * dx * (3 - 2 * dx);
    const v = dy * dy * (3 - 2 * dy);
    function hash(ix, iy) {
      let value = Math.imul(ix & 255, 374761393) + Math.imul(iy & 255, 668265263) + salt;
      value = Math.imul(value ^ (value >>> 13), 1274126177);
      return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
    }
    const low = hash(left, top) * (1 - u) + hash(left + 1, top) * u;
    const high = hash(left, top + 1) * (1 - u) + hash(left + 1, top + 1) * u;
    return low * (1 - v) + high * v;
  }

  function marbleTextures(kind) {
    const size = 384;
    const colors = document.createElement("canvas");
    const relief = document.createElement("canvas");
    colors.width = relief.width = size;
    colors.height = relief.height = size;
    const colorContext = colors.getContext("2d");
    const reliefContext = relief.getContext("2d");
    const colorImage = colorContext.createImageData(size, size);
    const reliefImage = reliefContext.createImageData(size, size);
    const floor = kind === "floor";
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const v = y / size;
        const warp = noise(u * 7.2, v * 7.2, 971);
        const strata = noise(
          u * (floor ? 8 : 7.5) + warp * 1.25,
          v * (floor ? 17 : 21) + u * (floor ? 0 : 4.7) + warp * 1.45,
          223
        );
        const fractures = noise(u * 21 + strata * 1.4, v * 16, 186);
        const grain = noise(u * 95, v * 95, 691);
        const scratch = Math.max(0, (.13 - Math.abs(fractures - .22)) / .13);
        const glint = Math.max(0, grain - .91) * 86;
        const paleVein = floor ? scratch * (strata < .31 ? 9 : 2) : scratch * 8;
        const brightness = (floor ? 40 : 58)
          + (strata - .5) * (floor ? 33 : 44)
          + (grain - .5) * (floor ? 12 : 20) + paleVein + glint;
        const height = floor
          ? 136 + (strata - .5) * 21 + (grain - .5) * 13
          : 136 + (strata - .5) * 105 + (grain - .5) * 56 - scratch * 45;
        const index = (y * size + x) * 4;
        colorImage.data[index] = brightness * .91;
        colorImage.data[index + 1] = brightness * 1.025;
        colorImage.data[index + 2] = brightness * .989;
        colorImage.data[index + 3] = 255;
        reliefImage.data[index] = reliefImage.data[index + 1] = reliefImage.data[index + 2] = height;
        reliefImage.data[index + 3] = 255;
      }
    }
    colorContext.putImageData(colorImage, 0, 0);
    reliefContext.putImageData(reliefImage, 0, 0);
    const map = new THREE.CanvasTexture(colors);
    const bumpMap = new THREE.CanvasTexture(relief);
    map.colorSpace = THREE.SRGBColorSpace;
    for (const texture of [map, bumpMap]) {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 4;
    }
    return { map, bumpMap };
  }

  const materials = world.materials ?? {};
  const stone = materials.basalt ?? new THREE.MeshStandardMaterial({
    ...marbleTextures("wall"), color: 0xa7a19a, roughness: .87, metalness: 0, bumpScale: .035,
  });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x111919, roughness: .94 });
  const floorMaterial = materials.floor ?? new THREE.MeshPhysicalMaterial({
    ...marbleTextures("floor"), color: 0xb2aca2, roughness: .32, metalness: 0,
    clearcoat: .22, clearcoatRoughness: .25, bumpScale: .008,
  });
  const steel = materials.metal ?? new THREE.MeshStandardMaterial({
    color: 0x332f2b, metalness: .62, roughness: .39,
  });
  const recess = new THREE.MeshStandardMaterial({ color: 0x080d0e, metalness: .2, roughness: .87 });
  const soffit = new THREE.MeshStandardMaterial({
    color: 0x070e10, roughness: .98, metalness: 0, envMapIntensity: .17,
  });
  const louverSteel = new THREE.MeshStandardMaterial({
    color: 0x222d2d, metalness: .61, roughness: .55, envMapIntensity: .48,
  });
  const louverLip = new THREE.MeshStandardMaterial({
    color: 0xaab9b5, vertexColors: true, metalness: .45, roughness: .55, envMapIntensity: .63,
  });
  const footLamp = new THREE.MeshBasicMaterial({ color: 0xc6ece3 });
  const warmLight = new THREE.MeshStandardMaterial({
    color: 0xfcdfaa, emissive: 0xffcf96, emissiveIntensity: 1.22, roughness: .46,
  });
  const dimJade = new THREE.MeshStandardMaterial({
    color: 0x517764, emissive: 0x367e61, emissiveIntensity: .74, roughness: .48,
  });
  const endMark = new THREE.MeshStandardMaterial({
    color: 0xffdcb1, emissive: 0xffb96b, emissiveIntensity: 2.1, roughness: .36, fog: false,
  });
  const fairConcrete = floorMaterial.clone();
  fairConcrete.color.setHex(0x565d58);
  fairConcrete.roughness = .81;
  fairConcrete.metalness = .02;
  fairConcrete.envMapIntensity = .45;
  fairConcrete.normalScale.set(.13, .13);
  fairConcrete.bumpScale = .003;
  const serverEnd = fairConcrete.clone();
  serverEnd.color.setHex(0x323937);

  function beveledBox(radius, divisions = 3, variation = 0) {
    const shape = new THREE.BoxGeometry(1, 1, 1, divisions, divisions, divisions);
    const points = shape.attributes.position;
    const uv = shape.attributes.uv;
    const inner = .5 - radius;
    const unit = new THREE.Vector3();
    const clamp = (value) => Math.max(-inner, Math.min(inner, value));
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i);
      const y = points.getY(i);
      const z = points.getZ(i);
      const bx = clamp(x);
      const by = clamp(y);
      const bz = clamp(z);
      const relief = variation
        ? Math.sin(x * 7 + y * 13.5) * Math.sin(z * 13 + y * 8 + variation) * .004
          + Math.sin(x * 19 + y * 27 + z * 32 + variation) * .002
        : 0;
      unit.set(x - bx, y - by, z - bz).normalize().multiplyScalar(radius + relief);
      points.setXYZ(i, bx + unit.x, by + unit.y, bz + unit.z);
      if (variation) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        uv.setXY(i, (variation === 2 ? 1 - u : u) + variation * .23,
          (variation === 3 ? 1 - v : v) + variation * .11);
      }
    }
    shape.computeVertexNormals();
    return shape;
  }

  const plainBox = new THREE.BoxGeometry();
  const roundedMetal = beveledBox(.045);
  const slantedLining = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2);
  const liningVertices = slantedLining.attributes.position;
  for (let i = 0; i < liningVertices.count; i++) {
    liningVertices.setX(i, liningVertices.getX(i) + .62 * (liningVertices.getY(i) + .5));
  }
  slantedLining.computeVertexNormals();
  const louverBlade = beveledBox(.032, 2);
  const litLouverLip = new THREE.BoxGeometry(1, 1, 1, 1, 5, 1);
  const lipVertices = litLouverLip.attributes.position;
  const lipColors = new Float32Array(lipVertices.count * 3);
  for (let i = 0; i < lipVertices.count; i++) {
    const height = lipVertices.getY(i) + .5;
    const light = .11 + .83 * Math.exp(-height * 8.5);
    lipColors.set([light * .86, light, light * .98], i * 3);
  }
  litLouverLip.setAttribute("color", new THREE.BufferAttribute(lipColors, 3));
  const rockFaces = [beveledBox(.022, 4, 1), beveledBox(.029, 4, 2), beveledBox(.019, 4, 3)];
  const batches = new Map();
  const marker = new THREE.Object3D();

  function piece(geometry, material, x, y, z, width, height, depth, roll = 0, yaw = 0) {
    const id = geometry.id + "/" + material.id;
    if (!batches.has(id)) batches.set(id, { geometry, material, matrices: [] });
    marker.position.set(x, y, z);
    marker.rotation.set(0, yaw, roll);
    marker.scale.set(width, height, depth);
    marker.updateMatrix();
    batches.get(id).matrices.push(marker.matrix.clone());
  }

  const rearOfOpening = (room) => room.z - (room.openingRear ?? bayHalfLength);

  function buildFloor() {
    const outline = new THREE.Shape();
    outline.moveTo(-aisle, -front);
    for (const room of rooms.filter(({ side }) => side < 0)) {
      outline.lineTo(-aisle, -(room.z + bayHalfLength));
      outline.lineTo(-bayDepth, -(room.z + bayHalfLength));
      outline.lineTo(-bayDepth, -(room.z - bayHalfLength));
      outline.lineTo(-aisle, -(room.z - bayHalfLength));
    }
    outline.lineTo(-aisle, -end);
    outline.lineTo(aisle, -end);
    for (const room of rooms.filter(({ side }) => side > 0).reverse()) {
      const mouthFar = rearOfOpening(room);
      const rear = room.z - (room.rearExtent ?? bayHalfLength);
      outline.lineTo(aisle, -mouthFar);
      if (rear < mouthFar) {
        const inside = room.extensionX ?? 4.38;
        outline.lineTo(inside, -mouthFar);
        outline.lineTo(inside, -rear);
      }
      outline.lineTo(bayDepth, -rear);
      outline.lineTo(bayDepth, -(room.z + bayHalfLength));
      outline.lineTo(aisle, -(room.z + bayHalfLength));
    }
    outline.lineTo(aisle, -front);
    outline.closePath();
    const geometry = new THREE.ShapeGeometry(outline);
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, positions.getX(i) / 4.2, -positions.getZ(i) / 4.2);
    }
    const mesh = new THREE.Mesh(geometry, floorMaterial);
    mesh.name = "Reflective basalt floor";
    mesh.receiveShadow = true;
    architecture.add(mesh);
    world.floor = mesh;
  }

  function dressedCourse(side, near, far, height, centerY, offset) {
    const length = near - far;
    const count = Math.max(1, Math.round(length / 3.6));
    const span = length / count;
    let previous = near;
    for (let i = 1; i <= count; i++) {
      const edge = i === count ? far : near - span * i + offset * span + (random() - .5) * .27;
      const depth = previous - edge;
      const face = rockFaces[Math.floor(random() * rockFaces.length)];
      piece(face, stone, side * (aisle + .225 + random() * .032), centerY + random() * .004,
        (previous + edge) / 2, .46, height, depth - .014);
      previous = edge;
    }
  }

  function stoneBetween(side, near, far) {
    const length = near - far;
    if (length < .1) return;
    const centerZ = (near + far) / 2;
    piece(plainBox, darkStone, side * 3.86, 1.73, centerZ, 1.03, 3.52, length + .012);
    dressedCourse(side, near, far, 1.04, .55, 0);
    dressedCourse(side, near, far, 1.10, 1.637, side * .19);
    dressedCourse(side, near, far, 1.15, 2.780, side * -.14);
    piece(plainBox, recess, side * (aisle + .014), .024, centerZ, .025, .048, length - .012);
  }

  function lineServerAisle(room, near, rear) {
    const inside = room.extensionX ?? 4.38;
    const mouthFar = rearOfOpening(room);
    const depth = near - rear;
    const mid = (near + rear) * .5;
    const aisleWidth = bayDepth - inside;
    const extensionLength = mouthFar - rear;

    piece(plainBox, darkStone, inside - .15, 1.76, (mouthFar + rear) * .5, .25, 3.54, extensionLength);
    const panels = Math.max(1, Math.round(extensionLength / 1.9));
    for (let panel = 0; panel < panels; panel++) {
      const span = extensionLength / panels;
      const z = mouthFar - (panel + .5) * span;
      piece(slantedLining, fairConcrete, inside - .106, 1.69, z, .24, 3.38, span - .022);
      piece(plainBox, recess, inside + .027, .036, z, .042, .072, span - .02);
    }
    // The raked edge steps out of the basalt return above the walkable aisle.
    const cheekX = inside - .585;
    const cheekY = 3.18;
    const cheekWidth = .88;
    const cheekZ = mouthFar - .355;
    piece(slantedLining, fairConcrete, cheekX, cheekY * .5, cheekZ, cheekWidth, cheekY, .72);
    const jointY = 1.26;
    const jointX = cheekX + cheekWidth * (.5 + .62 * jointY / cheekY);
    piece(plainBox, recess, jointX, jointY, cheekZ, .008, .009, .704);

    // A short bank of vertical fins carries the gallery wall detail under the bay lintel.
    const finHeight = 2.73;
    piece(plainBox, recess, 4.09, finHeight * .5, near - .037, 1.48, finHeight, .05);
    for (let index = 0; index < 8; index++) {
      const x = 3.47 + index * .175;
      piece(louverBlade, louverSteel, x, .035 + finHeight * .5, near - .101, .051, finHeight, .112);
      piece(litLouverLip, louverLip, x + .013, .043 + finHeight * .5, near - .158,
        .018, finHeight - .033, .011);
      piece(plainBox, footLamp, x + .019, .026, near - .175, .033, .006, .016);
    }

    const canopyLeft = 4.22;
    const coveEdge = 6.48;
    piece(plainBox, soffit, (canopyLeft + coveEdge) * .5, 3.24, mid,
      coveEdge - canopyLeft, .36, depth + .04);
    piece(plainBox, recess, coveEdge, 3.21, mid, .083, .31, depth);
    piece(plainBox, soffit, (coveEdge + bayDepth) * .5, 3.75, mid,
      bayDepth - coveEdge, .21, depth + .04);
    piece(plainBox, recess, 6.69, 3.401, mid, .295, .173, depth - .17);
    for (let z = near - .81; z > rear + .35; z -= 1.79) {
      piece(roundedMetal, steel, 6.69, 3.309, z, .38, .027, .30);
      piece(plainBox, recess, 6.69, 3.293, z, .242, .008, .16);
      piece(plainBox, warmLight, 6.69, 3.287, z, .119, .004, .083);
    }
    for (let z = near - 1.19; z > rear + .43; z -= 2.22) {
      piece(plainBox, recess, 5.35, 3.045, z, 1.86, .021, .024);
    }

    const doorX = inside + .30 * aisleWidth;
    piece(roundedMetal, recess, doorX, 1.20, rear + .046, 1.54, 2.40, .087);
    piece(roundedMetal, steel, doorX, 1.199, rear + .097, 1.398, 2.32, .043);
    piece(roundedMetal, recess, doorX + .532, 1.13, rear + .131, .07, .207, .026);
    piece(plainBox, dimJade, doorX + .657, 1.36, rear + .124, .012, .021, .011);
    for (const y of [.13, 2.27]) {
      piece(plainBox, recess, doorX - .623, y, rear + .131, .091, .140, .032);
    }
  }

  buildFloor();
  const wallRuns = new Map([[-1, []], [1, []]]);
  for (const side of [-1, 1]) {
    let near = front;
    for (const room of rooms.filter((entry) => entry.side === side)) {
      const edge = room.z + bayHalfLength;
      wallRuns.get(side).push([near, edge]);
      stoneBetween(side, near, edge);
      near = rearOfOpening(room);
    }
    wallRuns.get(side).push([near, end]);
    stoneBetween(side, near, end);
  }

  // Enclose each bay from the outside and leave its corridor face open.
  for (const room of rooms) {
    const { side, z } = room;
    const openingEdge = aisle + .075;
    const near = z + bayHalfLength;
    const mouthFar = rearOfOpening(room);
    const mouthMid = (near + mouthFar) / 2;
    const mouthDepth = near - mouthFar;
    const rear = z - (room.rearExtent ?? bayHalfLength);
    const depth = near - rear;
    const mid = (near + rear) * .5;
    const isServer = room.id === "it" && depth > bayHalfLength * 2;
    const isRooftop = room.id === "telecom" && Boolean(window.buildAmbrosiaTelecom);
    for (const boundary of [-1, 1]) {
      const edge = boundary > 0 ? near : rear;
      const wallZ = edge + boundary * .28;
      const inside = boundary < 0 && isServer ? (room.extensionX ?? 4.38) : aisle;
      const wallWidth = bayDepth + .11 - inside;
      const wallMiddle = inside + wallWidth * .5;
      piece(plainBox, darkStone, side * wallMiddle, 2.3, wallZ, wallWidth, 4.65, .55);
      if (boundary < 0 && isServer) {
        for (const lift of [.822, 2.48]) {
          piece(roundedMetal, serverEnd, wallMiddle, lift, edge + .008, wallWidth - .028, 1.631, .065);
        }
      } else {
        for (let segment = 0; segment < 3; segment++) {
          const face = rockFaces[(segment + (boundary > 0 ? 1 : 0)) % 3];
          const x = side * (4.14 + segment * 1.95);
          piece(face, stone, x, 1.05, wallZ - boundary * .023, 1.936, 1.86, .53);
          piece(face, stone, x, 3.27, wallZ - boundary * .023, 1.936, 2.57, .53);
        }
      }
      const jamb = boundary > 0 ? near : mouthFar;
      piece(roundedMetal, steel, side * (openingEdge + .12), 2.13, jamb + boundary * .18, .39, 4.26, .24);
      piece(plainBox, dimJade, side * (openingEdge + .08), 2.86, jamb + boundary * .054, .017, .36, .014);
      piece(roundedMetal, steel, side * (openingEdge + .135), .074, jamb - boundary * .114, .209, .143, .083);
    }
    if (isRooftop) {
      piece(plainBox, darkStone, side * 5.10, 4.68, mid, 4.10, .49, depth + .035);
      piece(roundedMetal, soffit, side * 7.06, 4.40, mid, .20, .21, depth + .04);
    } else {
      piece(plainBox, darkStone, side * 9.16, 2.34, mid, .29, 4.7, depth + .055);
      const wallSections = Math.max(3, Math.round(depth / 2.17));
      const wallSpan = depth / wallSections;
      for (let segment = 0; segment < wallSections; segment++) {
        const centerZ = near - (segment + .5) * wallSpan;
        piece(rockFaces[segment % 3], stone, side * 9.16, 1.05, centerZ, .36, 1.86, wallSpan - .032);
        piece(rockFaces[(segment + 1) % 3], stone, side * 9.16, 3.27, centerZ, .36, 2.57, wallSpan - .032);
      }
      piece(plainBox, darkStone, side * 6.18, 4.68, mid, 6.06, .49, depth + .035);
    }
    piece(plainBox, recess, side * (openingEdge + .035), .005, mouthMid, .114, .01, mouthDepth - .20);
    if (isServer) {
      piece(plainBox, soffit, side * 3.95, 3.25, mouthMid, 1.67, .80, mouthDepth + .04);
      lineServerAisle(room, near, rear);
    } else {
      piece(plainBox, soffit, side * (openingEdge + .11), 3.65, z, .44, 1.17, 6.63);
      piece(roundedMetal, steel, side * 5.65, 4.32, z, 4.7, .14, .27);
      piece(plainBox, recess, side * 5.58, 4.243, z, 3.58, .025, .12);
      piece(plainBox, warmLight, side * 5.58, 4.23, z, 3.52, .012, .043);
    }
  }

  // Matte, unlit soffits hide strip-light sources above the portal line.
  const soffitBreak = Math.min(front - 1, Math.max(end + 1, 2.73));
  piece(plainBox, soffit, 0, ceilingHeight + .34, (front + soffitBreak) / 2, 6.67, .68, front - soffitBreak + .02);
  piece(plainBox, soffit, 0, 3.09 + .28, (soffitBreak + end) / 2, 6.67, .56, soffitBreak - end + .02);
  piece(plainBox, darkStone, 0, 1.74, front + .3, 6.9, 3.52, .56);
  const frames = [2.75, -.6, -6.75, -12.3, -17.9, -23.25, -28.7, -33.6, -37.25]
    .filter((z) => z > end + 1.12 && z < front - .5);
  for (const [index, z] of frames.entries()) {
    const underside = ceilingHeight - Math.min(.1, index * .013);
    piece(plainBox, soffit, 0, (underside + 3.44) / 2, z, 6.65, 3.44 - underside, index ? .7 : .81);
    for (const side of [-1, 1]) {
      // The portal aligns with the overhead soffit even where a room is open.
      const onStone = wallRuns.get(side).some(([near, far]) => z < near - .21 && z > far + .21);
      if (onStone) piece(roundedMetal, soffit, side * 3.195, underside / 2, z, .295, underside, .62);
    }
  }

  const banks = [];
  const bankRanges = new Map([
    [-1, [[5.02, .04], [-7.4, -11.8], [-14.2, -18.58], [-26.3, -30.14], [-34.9, -37.7]]],
    [1, [[3.14, -2.78], [-5.05, -9.24], [-16.94, -21.85], [-24.04, -27.81], [-35.17, -37.72]]],
  ]);
  for (const [side, ranges] of bankRanges) {
    for (const [start, finish] of ranges) {
      for (const [wallStart, wallFinish] of wallRuns.get(side)) {
        const near = Math.min(start, wallStart - .16);
        const far = Math.max(finish, wallFinish + .16);
        const length = near - far;
        if (length < 1.25) continue;

        const center = (near + far) / 2;
        const height = ceilingHeight - .066;
        const count = Math.floor(length / .206);
        piece(plainBox, recess, side * 3.162, height / 2, center, .15, height, length + .045);
        piece(plainBox, recess, side * 3.026, .023, center, .195, .046, length);
        for (let index = 0; index < count; index++) {
          const z = near - (index + .5) * length / count;
          piece(louverBlade, louverSteel, side * 3.119, height / 2 + .027, z, .243, height, .055, 0, side * .1);
          piece(litLouverLip, louverLip, side * 2.998, height / 2 + .029, z + .013, .014, height - .016, .019, 0, side * .1);
          piece(plainBox, footLamp, side * 3.034, .047, z + .035, .024, .005, .078);
        }
        banks.push({ side, near, far, center, height });
      }
    }
  }
  world.louverBanks = banks;

  // Close the entry behind the viewer so a turn back still reads as a room.
  piece(plainBox, darkStone, 0, 1.47, front + .22, 6.68, 2.94, .46);
  piece(roundedMetal, recess, 0, 1.26, front - .021, 2.94, 2.52, .12);
  for (const side of [-1, 1]) {
    piece(roundedMetal, steel, side * .665, 1.22, front - .087, 1.31, 2.42, .095);
    piece(roundedMetal, recess, side * .105, 1.18, front - .146, .026, .24, .031);
  }

  // The terminal wall concentrates light, leaving the passage ceiling dark.
  piece(plainBox, darkStone, 0, 1.75, end - .28, 6.9, 3.57, .63);
  piece(plainBox, soffit, 0, 1.589, end + .052, 5.68, 3.18, .08);
  piece(plainBox, recess, 0, 3.255, end + .31, 5.7, .172, .5);
  for (const side of [-1, 1]) {
    piece(plainBox, recess, side * 2.863, 1.65, end + .32, .183, 3.31, .44);
    piece(plainBox, warmLight, side * 2.809, .022, end + .327, .018, .012, .33);
  }
  const barCenter = 2.08;
  for (const offset of [-.62, 0, .62]) {
    piece(roundedMetal, recess, 0, barCenter + offset, end + .103, 4.66, .192, .028);
    piece(roundedMetal, endMark, 0, barCenter + offset, end + .126, 4.6, .132, .052);
  }
  world.terminalMark = { y: barCenter, z: end + .156, width: 4.6 };

  for (const { geometry, material, matrices } of batches.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    architecture.add(mesh);
  }

  function lamp(color, intensity, range, x, y, z) {
    const light = new THREE.PointLight(color, intensity, range, 2);
    light.position.set(x, y, z);
    architecture.add(light);
  }

  for (const bank of banks) {
    lamp(0xc5e8e1, bank.near > -3 ? 9.7 : 6.2, 6.6, bank.side * 2.873, .106, bank.center);
  }
  for (const room of rooms) {
    if (room.id === "it" && room.rearExtent > bayHalfLength) {
      lamp(0xc8e9e0, 3.2, 4.8, 3.55, .16, room.z - .84);
    } else {
      const colors = { av: 0xf7d0a3, broadcast: 0xc2d5e3, telecom: 0xb0cbdb };
      lamp(colors[room.id] || 0xe5d7c3, room.id === "av" ? 24 : 19, 8.5,
        room.side * 5.58, 4.03, room.z);
    }
  }
  lamp(0xffc083, 55, 8, 0, 1.47, end + 1.16);
  return architecture;
};
