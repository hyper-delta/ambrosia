window.buildAmbrosiaPassage = function buildAmbrosiaPassage(THREE, scene, world) {
  const passage = new THREE.Group();
  passage.name = "Fibre route and stone inlay";
  scene.add(passage);

  const insetWidth = 2.18;
  const insetLength = world.front - world.end - .29;
  const samplesX = 512;
  const samplesY = 128;
  const color = new Uint8Array(samplesX * samplesY * 4);
  const normals = new Uint8Array(color.length);
  const roughness = new Uint8Array(color.length);

  function groove(x) {
    const distance = Math.abs((x / 12 - Math.floor(x / 12)) - .5);
    return Math.exp(-distance * distance * 76);
  }

  for (let y = 0; y < samplesY; y++) {
    for (let x = 0; x < samplesX; x++) {
      const i = (y * samplesX + x) * 4;
      const cut = groove(x);
      const slope = (groove(x + .55) - groove(x - .55)) * 86;
      const pattern = (Math.imul(x + 871, Math.imul(y + 337, 16943)) >>> 5) & 31;
      const vein = Math.sin(x * .074 + Math.sin(y * .105) * .25) * 2 + Math.sin(x * .014) * 3;
      const value = Math.round(69 + vein + (pattern - 16) * .16 - cut * 28);
      color[i] = value;
      color[i + 1] = value + 5;
      color[i + 2] = value + 4;
      color[i + 3] = 255;
      normals[i] = Math.round(128 + slope);
      normals[i + 1] = 128;
      normals[i + 2] = 247;
      normals[i + 3] = 255;
      const matte = Math.round(132 + cut * 39 + vein);
      roughness[i] = roughness[i + 1] = roughness[i + 2] = matte;
      roughness[i + 3] = 255;
    }
  }

  function inlayTexture(bytes, isColor = false) {
    const texture = new THREE.DataTexture(bytes, samplesX, samplesY);
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.y = insetLength / 6.75;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.needsUpdate = true;
    return texture;
  }

  const inlayMaterial = new THREE.MeshStandardMaterial({
    map: inlayTexture(color, true),
    normalMap: inlayTexture(normals),
    roughnessMap: inlayTexture(roughness),
    normalScale: new THREE.Vector2(.46, .46),
    roughness: .71,
    metalness: .18,
    color: 0xafc0b8,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  // A broad reflection lobe keeps the warm end lights legible in the satin grooves.
  inlayMaterial.onBeforeCompile = (shader) => {
    const terminal = world.terminalMark;
    shader.uniforms.inlayLight = { value: new THREE.Vector3(terminal.width, terminal.y, terminal.z) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vInlayWorld;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvInlayWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vInlayWorld;\nuniform vec3 inlayLight;")
      .replace("#include <emissivemap_fragment>", `
        #include <emissivemap_fragment>
        vec3 inlayView = normalize(cameraPosition - vInlayWorld);
        vec3 inlayRay = reflect(-inlayView, vec3(0.0, 1.0, 0.0));
        float inlayTravel = max(0.0, (inlayLight.z - vInlayWorld.z) / min(-.001, inlayRay.z));
        vec3 inlayHit = vInlayWorld + inlayRay * inlayTravel;
        float inlayWidth = inlayLight.x * .52 + inlayTravel * .025;
        float inlaySpread = .53 + inlayTravel * .044;
        vec2 inlayOffset = vec2(inlayHit.x / inlayWidth, (inlayHit.y - inlayLight.y) / inlaySpread);
        float inlayLightFalloff = exp(-dot(inlayOffset, inlayOffset)) * smoothstep(.06, .22, -inlayRay.z);
        float inlayRidge = .77 + .23 * cos(vInlayWorld.x * 123.0);
        totalEmissiveRadiance += vec3(1.0, .70, .43) * inlayLightFalloff * inlayRidge * .087;
      `);
  };
  inlayMaterial.customProgramCacheKey = () => "ambrosia-inlay-reflection";
  const inlay = new THREE.Mesh(new THREE.PlaneGeometry(insetWidth, insetLength), inlayMaterial);
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.set(0, .0009, (world.front + world.end) * .5);
  inlay.receiveShadow = true;
  passage.add(inlay);

  const startZ = world.end + .29;
  const bendZ = 3.95;
  const hingeX = 3.102;
  const farX = 1.37;
  const nearX = 2.13;
  function roundedConduit(points, cornerRadii) {
    const anchors = points.map((point) => new THREE.Vector3(...point));
    const curve = new THREE.CurvePath();
    let previous = anchors[0];
    for (let index = 1; index < anchors.length - 1; index++) {
      const corner = anchors[index];
      const inset = Math.min(
        cornerRadii[index - 1],
        corner.distanceTo(anchors[index - 1]) * .45,
        corner.distanceTo(anchors[index + 1]) * .45,
      );
      const incoming = anchors[index - 1].clone().sub(corner).setLength(inset).add(corner);
      const outgoing = anchors[index + 1].clone().sub(corner).setLength(inset).add(corner);
      curve.add(new THREE.LineCurve3(previous, incoming));
      curve.add(new THREE.QuadraticBezierCurve3(incoming, corner, outgoing));
      previous = outgoing;
    }
    curve.add(new THREE.LineCurve3(previous, anchors.at(-1)));
    return curve;
  }

  const route = roundedConduit([
    [farX, .02, startZ],
    [nearX, .02, bendZ],
    [hingeX, .02, bendZ],
    [hingeX, 2.26, bendZ],
    [hingeX, 2.69, world.front - .26],
  ], [.115, .23, .27]);

  const core = new THREE.Mesh(new THREE.TubeGeometry(route, 560, .0105, 7, false), new THREE.MeshStandardMaterial({
    color: 0xbdd78a,
    emissive: 0xc9f463,
    emissiveIntensity: 1.68,
    roughness: .31,
    metalness: .08,
  }));
  passage.add(core);

  const clipGeometry = new THREE.BoxGeometry(.025, .041, .036);
  const clipMaterial = new THREE.MeshStandardMaterial({ color: 0x222c26, roughness: .53, metalness: .69 });
  const clips = new THREE.InstancedMesh(clipGeometry, clipMaterial, 7);
  const transform = new THREE.Matrix4();
  for (let clip = 0; clip < clips.count; clip++) {
    transform.makeTranslation(hingeX + .013, .43 + clip * .239, bendZ);
    clips.setMatrixAt(clip, transform);
  }
  clips.computeBoundingSphere();
  passage.add(clips);

  world.floorFibre = {
    from: startZ,
    to: bendZ - .085,
    xAt: (z) => THREE.MathUtils.lerp(farX, nearX, THREE.MathUtils.clamp((z - startZ) / (bendZ - startZ), 0, 1)),
  };

  const rackRailX = 6.94;
  const branchCore = new THREE.MeshStandardMaterial({
    color: 0x95b984,
    emissive: 0xb3e07e,
    emissiveIntensity: .67,
    metalness: .14,
    roughness: .35,
  });
  const rackCore = branchCore.clone();
  rackCore.emissiveIntensity = 1.37;
  const recessedChannel = new THREE.MeshStandardMaterial({
    color: 0x1c2524,
    metalness: .71,
    roughness: .46,
  });
  const plateGeometry = new THREE.BoxGeometry(.053, .008, .142);
  const plates = new THREE.InstancedMesh(plateGeometry, clipMaterial, world.rooms.length * 2);
  const plate = new THREE.Object3D();
  world.roomFibre = new Map();

  world.rooms.forEach((room, index) => {
    const serverAisle = room.id === "it";
    const entryZ = room.z + (serverAisle ? 1.13 : .61);
    const junctionZ = entryZ - .34;
    const junctionX = world.floorFibre.xAt(junctionZ);
    const direction = room.side;
    const points = [
      [junctionX, .02, junctionZ],
      [junctionX + direction * .32, .017, entryZ],
      [direction * 3.42, .017, entryZ],
    ];
    if (serverAisle) {
      points.push([rackRailX, .017, entryZ], [rackRailX, .017, room.z - room.rearExtent + .45]);
    } else {
      points.push([direction * 4.68, .017, entryZ - .34]);
    }
    const curve = roundedConduit(points, serverAisle ? [.21, .34, .43] : [.20, .32, .31]);
    world.roomFibre.set(room.id, { curve, junctionZ });

    const samples = serverAisle ? 168 : 60;
    const raceway = new THREE.Mesh(new THREE.TubeGeometry(curve, samples, serverAisle ? .032 : .020, 6, false), recessedChannel);
    raceway.scale.y = .24;
    raceway.position.y = .004;
    passage.add(raceway, new THREE.Mesh(new THREE.TubeGeometry(curve, samples, serverAisle ? .011 : .006, 6, false),
      serverAisle ? rackCore : branchCore));

    for (const [offset, x, z] of [[0, junctionX, junctionZ], [1, direction * 3.31, entryZ]]) {
      plate.position.set(x, .005, z);
      plate.rotation.y = offset ? Math.PI / 2 : 0;
      plate.updateMatrix();
      plates.setMatrixAt(index * 2 + offset, plate.matrix);
    }
  });
  plates.instanceMatrix.needsUpdate = true;
  plates.computeBoundingSphere();
  passage.add(plates);
};
