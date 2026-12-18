(async () => {
  const root = document.querySelector(".exploration");
  const THREE = window.THREE;
  if (!root) return;
  if (!THREE || !window.buildAmbrosiaArchitecture || !window.buildAmbrosiaPassage || !window.buildAmbrosiaSystems || !window.createAmbrosiaControls) {
    root.dispatchEvent(new Event("world:runtime-unavailable"));
    return;
  }

  const canvas = root.querySelector("[data-explorer-canvas]");
  const tourPointer = root.querySelector("[data-explorer-pointer]");
  const viewport = root.querySelector("[data-explorer-viewport]");
  const interfaceLayer = root.querySelector("[data-explorer-ui]");
  const entry = root.querySelector("[data-world-enter]");
  const guide = root.querySelector("[data-world-guide]");
  const exitButton = root.querySelector("[data-world-exit]");
  const placeName = root.querySelector("[data-world-location]");
  const description = root.querySelector("[data-world-description]");
  const details = root.querySelector("[data-world-details]");
  const routeStatus = root.querySelector("[data-tour-route]");
  const tracks = [...root.querySelectorAll("[data-destination]")];
  const markers = root.querySelector("[data-world-markers]");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const coarsePointer = matchMedia("(pointer: coarse)");
  const equipmentHover = matchMedia("(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference) and (not (forced-colors: active))");

  const rooms = [
    { id: "av", label: "Audio-visual", side: -1, z: -3.8, description: "Curved projection and room acoustics." },
    { id: "it", label: "IT infrastructure", side: 1, z: -13, openingRear: 1.5, rearExtent: 7.1, extensionX: 4.38, description: "Follow the fibre into the network aisle." },
    { id: "broadcast", label: "Broadcast", side: -1, z: -22.2, description: "Multiview gallery with preview and programme outputs." },
    { id: "telecom", label: "Telecom", side: 1, z: -31.4, description: "Rooftop transmit and receive equipment." },
  ];
  const world = { rooms, front: 13, end: -39.7 };
  const serverRoom = rooms.find((room) => room.id === "it");
  const roomLenses = { av: 7.5, broadcast: 12, telecom: 11 };
  const wideViews = rooms.filter(({ id }) => roomLenses[id]);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080e0c);
  scene.fog = new THREE.FogExp2(0x0c1512, .0125);
  const camera = new THREE.PerspectiveCamera(46.5, 1, .075, 100);
  const viewCamera = camera.clone();
  const fill = new THREE.HemisphereLight(0xadcbcb, 0x30342d, .24);
  scene.add(fill);
  const markerPosition = new THREE.Vector3();
  const viewDirection = new THREE.Vector3();
  const markerDirection = new THREE.Vector3();
  let renderer;
  let movement;
  let surfacePointer;
  let fibreSignals;
  let roomInteractions;
  let tourOrigin;
  let opened = false;
  let visible = true;
  let frame = 0;
  let previousTime = 0;
  let lost = false;
  let softwareRendering = false;
  let slowFrames = 0;
  let motionResolution = 1;
  let equipment = [];
  let pulse;
  let pulseRoute;
  const fixtures = [];
  const roomLights = [];
  const roomLighting = {
    av: [
      [0xffcd97, 34, .50, [-2.52, 3.67, 4.19], [-2.83, 1.91, 5.31]],
      [0xf7c18e, 37, .50, [2.52, 3.64, 4.22], [2.79, 1.98, 5.21]],
    ],
    broadcast: [
      [0xffd3a8, 34, .48, [-1.45, 3.95, 3.90], [-1.25, 1.02, 3.61]],
      [0xa2c1de, 27, .54, [1.1, 2.76, 4.25], [.45, 1.15, 3.35]],
    ],
    telecom: [
      [0xa6c7ec, 44, .68, [-1.20, 3.90, 2.55], [.25, 2.07, 4.5]],
      [0xf0c496, 16, .42, [1.73, 1.63, 5.12], [2.42, .48, 4.34]],
    ],
  };
  let lastSize = { width: 0, height: 0, ratio: 0 };

  function installEnvironment() {
    const width = 256;
    const height = 128;
    const pixels = new Uint16Array(width * height * 4);
    const sources = [
      { x: .18, y: .28, width: .11, height: .021, strength: 1.94, color: [.83, .97, 1] },
      { x: .56, y: .34, width: .067, height: .048, strength: 1.05, color: [.72, .9, .97] },
      { x: .85, y: .22, width: .099, height: .019, strength: 1.89, color: [1, .96, .87] },
    ];
    const half = THREE.DataUtils.toHalfFloat;
    for (let py = 0; py < height; py++) {
      const v = py / (height - 1);
      for (let px = 0; px < width; px++) {
        const u = px / (width - 1);
        const base = .012 + .034 * (1 - v);
        let red = base;
        let green = base * 1.04;
        let blue = base * 1.06;
        for (const source of sources) {
          const dx = Math.min(Math.abs(u - source.x), 1 - Math.abs(u - source.x)) / source.width;
          const dy = (v - source.y) / source.height;
          const intensity = source.strength * Math.exp(-2 * (dx * dx + dy * dy));
          red += intensity * source.color[0];
          green += intensity * source.color[1];
          blue += intensity * source.color[2];
        }
        const index = (py * width + px) * 4;
        pixels[index] = half(red);
        pixels[index + 1] = half(green);
        pixels[index + 2] = half(blue);
        pixels[index + 3] = half(1);
      }
    }
    const lightTexture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
    lightTexture.mapping = THREE.EquirectangularReflectionMapping;
    lightTexture.colorSpace = THREE.LinearSRGBColorSpace;
    lightTexture.minFilter = lightTexture.magFilter = THREE.LinearFilter;
    lightTexture.needsUpdate = true;
    scene.environment = lightTexture;
    scene.environmentIntensity = .45;
  }

  function installReflection() {
    if (!window.AmbrosiaReflector || softwareRendering) return;
    const small = coarsePointer.matches;
    const footprint = world.floor?.geometry.clone().rotateX(Math.PI / 2);
    const mirror = new window.AmbrosiaReflector(footprint || new THREE.PlaneGeometry(6.25, world.front - world.end), {
      color: 0xffffff,
      textureWidth: small ? 320 : 640,
      textureHeight: small ? 240 : 400,
      multisample: 0,
      clipBias: .003,
      shader: {
        name: "AmbrosiaFloorReflection",
        uniforms: {
          color: { value: new THREE.Color() },
          tDiffuse: { value: null },
          textureMatrix: { value: new THREE.Matrix4() },
        },
        vertexShader: `
          uniform mat4 textureMatrix;
          varying vec4 projected;
          varying vec3 surfacePosition;
          void main() {
            projected = textureMatrix * vec4(position, 1.0);
            surfacePosition = (modelMatrix * vec4(position, 1.0)).xyz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D tDiffuse;
          varying vec4 projected;
          varying vec3 surfacePosition;
          void main() {
            vec2 uv = projected.xy / projected.w;
            vec2 grain = vec2(
              sin(surfacePosition.z * 43.0 + surfacePosition.x * 19.0),
              sin(surfacePosition.x * 57.0 - surfacePosition.z * 16.0)
            );
            uv += grain * .00034;
            vec3 reflected = texture2D(tDiffuse, uv).rgb * .44;
            reflected += texture2D(tDiffuse, uv + vec2(.0035, .001)).rgb * .28;
            reflected += texture2D(tDiffuse, uv - vec2(.0035, .001)).rgb * .28;
            float angle = clamp(normalize(cameraPosition - surfacePosition).y, 0.0, 1.0);
            float fresnel = pow(1.0 - angle, 2.1);
            gl_FragColor = vec4(reflected * vec3(.93, .96, .94), .034 + .31 * fresnel);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      },
    });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.set(0, .002, footprint ? 0 : (world.front + world.end) / 2);
    mirror.material.transparent = true;
    mirror.material.depthWrite = false;
    scene.add(mirror);
  }

  function pointLight(color, intensity, range, position) {
    const point = new THREE.PointLight(color, intensity, range, 2);
    point.position.set(...position);
    scene.add(point);
  }

  function installKeyLights() {
    const z = serverRoom.z;
    const floorSpots = [
      { color: 0xbbe1df, power: 26, position: [-2.37, .25, 7.5], target: [-3.15, 1.15, 6.3], shadow: true },
      { color: 0xffe3be, power: 39, position: [6.69, 3.26, z + .70], target: [7.25, 1.43, z + 1.02], angle: .49, shadow: true },
      { color: 0xf4ddbd, power: 35, position: [6.69, 3.26, z - 1.09], target: [7.25, 1.18, z - 1.71], angle: .48 },
      { color: 0xeed9b4, power: 29, position: [6.69, 3.26, z - 4.67], target: [7.25, 1.31, z - 5.21], angle: .51 },
      { color: 0xffdbad, power: 19, position: [6.65, 3.22, z + .59], target: [4.39, 1.29, z - 2.04], angle: .34 },
      { color: 0xb1d1c8, power: 28, position: [-.45, 2.59, 11.75], target: [0, 0, 6.1] },
      { color: 0xffc78e, power: 88, position: [0, 2.37, world.end + .64], target: [0, 0, world.end + 4.25] },
    ];
    for (const { color, power, position, target, shadow, angle = .52 } of floorSpots) {
      const light = new THREE.SpotLight(color, power, 12, angle, .76, 2);
      light.position.set(...position);
      light.target.position.set(...target);
      light.castShadow = Boolean(shadow) && !softwareRendering && !coarsePointer.matches;
      if (light.castShadow) {
        light.shadow.mapSize.set(1024, 1024);
        light.shadow.camera.near = .22;
        light.shadow.camera.far = 11;
        light.shadow.bias = -.0003;
        light.shadow.normalBias = .025;
        light.shadow.radius = 2.6;
      }
      scene.add(light, light.target);
    }
    for (let i = 0; i < 2; i++) {
      const light = new THREE.SpotLight(0xffffff, 0, 7.5, .52, .86, 2);
      roomLights.push(light);
      scene.add(light, light.target);
    }
  }

  function aimRoomLights() {
    const { x, z } = camera.position;
    const room = rooms.find(({ id, z: roomZ }) => roomLighting[id] && Math.abs(z - roomZ) < 4.45);
    const reach = room ? THREE.MathUtils.smoothstep(x * room.side, 1.6, 3.95) *
      (1 - THREE.MathUtils.smoothstep(Math.abs(z - room.z), 3.10, 4.45)) : 0;
    roomLights.forEach((light, index) => {
      if (!reach) {
        light.intensity = 0;
        return;
      }
      const [color, power, angle, source, target] = roomLighting[room.id][index];
      const place = (object, [u, height, w]) => {
        object.position.set(room.side * (3.15 + w), height, room.z - room.side * u);
      };
      light.color.setHex(color);
      light.intensity = power * reach;
      light.angle = angle;
      place(light, source);
      place(light.target, target);
    });
  }

  function prepareStaticShadows() {
    if (softwareRendering || coarsePointer.matches) return;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    const itBay = equipment.find((bay) => bay.id === "it");
    for (const group of [world.architecture, itBay?.group]) {
      group?.traverse((mesh) => {
        if (!mesh.isMesh) return;
        mesh.receiveShadow = true;
        if (mesh !== world.floor && mesh.material.isMeshStandardMaterial) mesh.castShadow = true;
      });
    }
  }

  function lightNearbySurfaces() {
    if (!softwareRendering) return;
    for (const fixture of fixtures) {
      fixture.distance = fixture.position.distanceToSquared(camera.position);
    }
    fixtures.sort((a, b) => a.distance - b.distance);
    fixtures.forEach(({ light }, index) => { light.visible = index < 6; });
  }

  function glow(color, size, position, opacity) {
    const source = document.createElement("canvas");
    source.width = source.height = 64;
    const paint = source.getContext("2d");
    const halo = paint.createRadialGradient(32, 32, 0, 32, 32, 32);
    halo.addColorStop(0, "#ffffff");
    halo.addColorStop(.27, "#ffffff96");
    halo.addColorStop(.68, "#ffffff23");
    halo.addColorStop(1, "#ffffff00");
    paint.fillStyle = halo;
    paint.fillRect(0, 0, 64, 64);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(source),
      color,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity,
      fog: false,
    }));
    sprite.scale.set(size[0], size[1], 1);
    sprite.position.set(...position);
    scene.add(sprite);
    return sprite;
  }

  function stopTrace() {
    pulse.visible = false;
    pulseRoute = undefined;
  }

  function traceRoom(id) {
    stopTrace();
    if (motion.matches) return;
    const position = camera.position;
    const startRoom = rooms.find((room) => position.x * room.side > 3.04 && position.z <= room.z + 3.3 &&
      position.z >= room.z - (room.rearExtent || 3.3));
    if (startRoom?.id === id) return;

    const route = new THREE.CurvePath();
    const hall = world.floorFibre;
    const pointOnHall = (z) => new THREE.Vector3(hall.xAt(z), .02, z);
    const currentBranch = world.roomFibre.get(startRoom?.id);
    let z = THREE.MathUtils.clamp(position.z, hall.from, hall.to);

    if (currentBranch) {
      const samples = currentBranch.curve.getSpacedPoints(40);
      let closest = 0;
      const foot = new THREE.Vector3(position.x, .02, position.z);
      for (let i = 1; i < samples.length; i++) {
        if (foot.distanceToSquared(samples[i]) < foot.distanceToSquared(samples[closest])) closest = i;
      }
      for (let i = closest; i > 0; i--) {
        route.add(new THREE.LineCurve3(samples[i], samples[i - 1]));
      }
      z = currentBranch.junctionZ;
    }

    const nextBranch = world.roomFibre.get(id);
    const nextZ = nextBranch?.junctionZ ?? hall.to;
    if (Math.abs(z - nextZ) > .01) route.add(new THREE.LineCurve3(pointOnHall(z), pointOnHall(nextZ)));
    if (nextBranch) nextBranch.curve.curves.forEach((curve) => route.add(curve));
    const length = route.getLength();
    if (length < .05) return;

    pulseRoute = { route, start: performance.now(), duration: 1000 * Math.min(5.2, 1.16 + length / 9.8) };
    pulse.visible = true;
  }

  function advancePulse(now) {
    if (!pulseRoute) return false;
    const progress = THREE.MathUtils.clamp((now - pulseRoute.start) / pulseRoute.duration, 0, 1);
    if (progress >= 1 || motion.matches) {
      stopTrace();
      return false;
    }
    pulse.position.copy(pulseRoute.route.getPoint(progress));
    pulse.position.y += .047;
    pulse.material.opacity = Math.sin(progress * Math.PI) * .74;
    return true;
  }

  const doorLabels = rooms.map((room) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "explorer-marker";
    button.textContent = room.label;
    button.setAttribute("aria-label", "Enter " + room.label);
    button.hidden = true;
    button.addEventListener("click", () => goToRoom(room.id));
    markers.append(button);
    return { room, button, point: new THREE.Vector3(room.side * 2.85, 2.21, room.z + 1.25) };
  });

  function updateMarkers() {
    viewCamera.getWorldDirection(viewDirection);
    for (const { room, button, point } of doorLabels) {
      markerDirection.subVectors(point, camera.position);
      const distance = markerDirection.length();
      const inFront = markerDirection.dot(viewDirection) > .8;
      markerPosition.copy(point).project(viewCamera);
      const show = Math.abs(camera.position.x) < 3.22 && room.id !== root.dataset.room &&
        distance < 12.4 && inFront && Math.abs(markerPosition.x) < .86 &&
        markerPosition.y > -.29 && markerPosition.y < .63 && markerPosition.z <= 1;
      button.hidden = !show;
      if (!show) continue;
      button.style.left = ((markerPosition.x + 1) * 50).toFixed(2) + "%";
      button.style.top = ((1 - markerPosition.y) * 50).toFixed(2) + "%";
    }
  }

  function updateRoom(id) {
    const room = rooms.find((candidate) => candidate.id === id);
    root.dataset.room = room?.id || "arrival";
    placeName.textContent = room?.label || "Signal Passage";
    description.textContent = room?.description || "Follow the light or choose a room.";
    details.href = room ? "#" + room.id : "#capabilities";
    details.firstChild.textContent = room ? "See service details " : "See capabilities ";
    tracks.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.destination === room?.id)));
    root.dispatchEvent(new CustomEvent("world:chapter", { bubbles: true, detail: { index: rooms.indexOf(room) + 1 } }));
  }

  function syncSize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width < 2 || height < 2) return false;
    const maxPixels = softwareRendering ? (opened ? 410000 : 1080000) : (coarsePointer.matches ? 760000 : 2040000);
    const ratio = Math.min(devicePixelRatio || 1, coarsePointer.matches ? 1.35 : 1.65, Math.sqrt(maxPixels / (width * height))) * (opened ? motionResolution : 1);
    if (lastSize.width === width && lastSize.height === height && lastSize.ratio === ratio) return true;

    renderer.setDrawingBufferSize(width, height, ratio);
    camera.aspect = width / height;
    const portraitAdjustment = Math.max(0, (1.36 - camera.aspect) * 24);
    camera.fov = Math.min(66, 46.5 + portraitAdjustment);
    camera.updateProjectionMatrix();
    lastSize = { width, height, ratio };
    return true;
  }

  function requestRender() {
    if (!frame && !lost && (opened || visible) && !document.hidden) frame = requestAnimationFrame(render);
  }

  function composeCamera(inServer) {
    const lowEye = 1 - THREE.MathUtils.smoothstep(camera.position.y, .94, 1.55);
    const atEntrance = THREE.MathUtils.smoothstep(camera.position.z, 4.8, 9.4);
    const architecturalRise = .237 * lowEye * atEntrance;
    const shift = Math.tan(architecturalRise) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    viewCamera.position.copy(camera.position);
    viewCamera.rotation.copy(camera.rotation);
    viewCamera.rotation.x -= architecturalRise;
    const room = wideViews.find(({ side, z }) => camera.position.x * side > 2.71 && Math.abs(camera.position.z - z) < 3.55);
    const roomLens = room ? roomLenses[room.id]
      * THREE.MathUtils.smoothstep(camera.position.x * room.side, 2.71, 3.65)
      * (1 - THREE.MathUtils.smoothstep(Math.abs(camera.position.z - room.z), 3.1, 3.55)) : 0;
    viewCamera.fov = Math.min(69, camera.fov + 9 * inServer + roomLens);
    viewCamera.setViewOffset(lastSize.width, lastSize.height, 0, -lastSize.height * shift, lastSize.width, lastSize.height);
    viewCamera.updateMatrixWorld();
  }

  function render(now) {
    frame = 0;
    const elapsed = previousTime ? now - previousTime : 1000 / 60;
    const dt = Math.min(elapsed / 1000, .105);
    const cameraMoving = movement.tick(dt, now);
    const lightMoving = advancePulse(now);
    const moving = cameraMoving || lightMoving;
    slowFrames = moving && elapsed > 31 ? slowFrames + 1 : 0;
    if (slowFrames === 7) {
      motionResolution = Math.max(.72, motionResolution * .87);
      slowFrames = 0;
    }
    if (!syncSize()) return;
    if (!renderer.shadowMap.needsUpdate) {
      for (const bay of equipment) {
        bay.group.visible = Math.abs(camera.position.z - bay.group.position.z) < 13;
      }
    }
    const location = camera.position;
    const bayFill = THREE.MathUtils.smoothstep(Math.abs(location.x), 2.7, 4.4);
    const inServer = THREE.MathUtils.smoothstep(location.x, 2.7, 4.45)
      * THREE.MathUtils.smoothstep(location.z, serverRoom.z - serverRoom.rearExtent - .5, serverRoom.z - serverRoom.rearExtent + .3)
      * (1 - THREE.MathUtils.smoothstep(location.z, serverRoom.z + 3.23, serverRoom.z + 4.2));
    const fillBlend = bayFill * (1 - .77 * inServer);
    fill.intensity = THREE.MathUtils.lerp(.24, .47, fillBlend);
    scene.environmentIntensity = THREE.MathUtils.lerp(.45, .66, fillBlend);
    lightNearbySurfaces();
    aimRoomLights();
    composeCamera(inServer);
    if (opened) roomInteractions?.setView(viewCamera, routeStatus.hasAttribute("data-travelling"));
    surfacePointer?.update(viewCamera, now, cameraMoving);
    tourPointer.toggleAttribute("data-equipment-hover", Boolean(surfacePointer?.hoveringFibre || roomInteractions?.hoveringEquipment));
    const fibreMoving = fibreSignals?.update(now);
    const roomMoving = roomInteractions?.update(now);
    renderer.render(scene, viewCamera);
    if (opened) updateMarkers();
    if (!root.hasAttribute("data-world-ready")) {
      root.dataset.worldReady = "";
    }
    previousTime = moving ? now : 0;
    if (moving || fibreMoving || roomMoving) requestRender();
  }

  function goToRoom(id) {
    traceRoom(id);
    movement.goTo(id);
    requestRender();
  }

  function openTour({ room, trigger }) {
    if (opened || lost) return;
    tourOrigin = { trigger, x: scrollX, y: scrollY };
    opened = true;
    slowFrames = 0;
    motionResolution = 1;
    root.dataset.exploring = "";
    document.body.dataset.worldOpen = "";
    interfaceLayer.hidden = false;
    canvas.tabIndex = 0;
    entry.tabIndex = -1;
    movement.setEnabled(true);
    canvas.focus({ preventScroll: true });
    updateRoom("arrival");
    if (room !== "arrival" && rooms.some(({ id }) => id === room)) goToRoom(room);
    else requestRender();
  }

  function closeTour(restoreFocus = true) {
    if (!opened) return;
    opened = false;
    delete root.dataset.exploring;
    delete document.body.dataset.worldOpen;
    interfaceLayer.hidden = true;
    canvas.tabIndex = -1;
    entry.tabIndex = 0;
    movement.setEnabled(false);
    stopTrace();
    clearTourPointer();
    fibreSignals?.clear();
    roomInteractions?.clear();
    if (restoreFocus) {
      window.scrollTo({ left: tourOrigin.x, top: tourOrigin.y, behavior: "instant" });
      (tourOrigin.trigger?.isConnected ? tourOrigin.trigger : entry).focus({ preventScroll: true });
    }
    tourOrigin = undefined;
    root.dispatchEvent(new Event("world:closed"));
    requestRender();
  }

  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", alpha: false });
    const gl = renderer.getContext();
    const debugRenderer = gl.getExtension("WEBGL_debug_renderer_info");
    const rendererName = debugRenderer ? gl.getParameter(debugRenderer.UNMASKED_RENDERER_WEBGL) : "";
    softwareRendering = /swiftshader|llvmpipe|software/i.test(rendererName);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.29;
    world.materials = await window.createAmbrosiaMaterials?.(THREE, renderer.capabilities.getMaxAnisotropy(), softwareRendering) || {};
    installEnvironment();
    window.buildAmbrosiaArchitecture(THREE, scene, world);
    window.buildAmbrosiaPassage(THREE, scene, world);
    equipment = window.buildAmbrosiaSystems(THREE, scene, world);
    roomInteractions = window.createAmbrosiaRoomInteractions?.({ THREE, root, equipment, rooms, requestRender, motion });
    if (matchMedia("(any-pointer: fine)").matches) {
      surfacePointer = window.createAmbrosiaSurfacePointer?.({
        THREE, canvas, architecture: world.architecture, equipment, requestRender, softwareRendering,
        onFibreHover: (hit, now) => fibreSignals?.hover(hit, now),
        onSurfaceHover: (ray, depth, now) => roomInteractions?.hover(ray, depth, now),
      });
      fibreSignals = window.createAmbrosiaFibreSignals?.(THREE, equipment.find((bay) => bay.id === "it"));
    }
    pointLight(0xc4e6a4, .77, 2.25, [6.85, .30, serverRoom.z - 1.89]);
    pointLight(0xd0df9b, .68, 2.15, [6.83, .27, serverRoom.z - 5.39]);
    pointLight(0xf3d1a7, 1.65, 4.1, [6.71, 3.13, serverRoom.z - 5.34]);
    pointLight(0xcded90, .39, 1.38, [2.94, .18, 3.96]);
    pointLight(0xc4e786, .43, 1.43, [2.995, 2.22, 3.98]);
    if (softwareRendering) {
      scene.traverse((light) => {
        if (light.isPointLight) fixtures.push({ light, position: light.getWorldPosition(new THREE.Vector3()), distance: 0 });
      });
    }
    installKeyLights();
    const terminal = world.terminalMark;
    glow(0xffbd79, [7.9, 3.6], [0, terminal.y, terminal.z + .23], .54);
    for (const offset of [-.62, 0, .62]) {
      glow(0xffc588, [5.32, .57], [0, terminal.y + offset, terminal.z + .09], .30);
    }
    pulse = glow(0xe1ff9c, [.57, .29], [world.floorFibre.xAt(world.floorFibre.to), .08, world.floorFibre.to], 0);
    pulse.name = "Guided floor fibre";
    pulse.visible = false;
    installReflection();
    prepareStaticShadows();
    movement = window.createAmbrosiaControls({ THREE, canvas, camera, world, root, requestRender, onRoomChange: updateRoom, reducedMotion: motion });
    if (!softwareRendering) await renderer.compileAsync(scene, camera);
  } catch (error) {
    renderer?.dispose();
    console.warn("The interactive tour could not initialize.", error);
    root.dispatchEvent(new Event("world:runtime-unavailable"));
    return;
  }

  viewport.hidden = false;
  new ResizeObserver(() => {
    surfacePointer?.resize();
    requestRender();
  }).observe(viewport);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) requestRender();
    else previousTime = 0;
  }).observe(root);
  document.addEventListener("visibilitychange", () => {
    previousTime = 0;
    if (document.hidden) clearTourPointer();
    else requestRender();
  });
  function trackTourPointer(event) {
    if (!opened || !equipmentHover.matches) return;
    if (event.pointerType !== "mouse") {
      if (event.type === "pointerdown") clearTourPointer();
      return;
    }
    const dragging = Boolean(event.buttons & 1) && canvas.hasPointerCapture(event.pointerId);
    if (event.buttons && (!dragging || document.elementFromPoint(event.clientX, event.clientY) !== canvas)) {
      clearTourPointer();
      return;
    }
    tourPointer.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
    viewport.toggleAttribute("data-pointer-visible", true);
    if (dragging) clearEquipmentHover();
    else surfacePointer?.receive(event.clientX, event.clientY);
  }

  function clearEquipmentHover() {
    tourPointer.removeAttribute("data-equipment-hover");
    surfacePointer?.clear();
  }

  function clearTourPointer() {
    viewport.removeAttribute("data-pointer-visible");
    clearEquipmentHover();
  }

  for (const type of ["pointerenter", "pointermove", "pointerdown"]) {
    canvas.addEventListener(type, trackTourPointer, { passive: true });
  }
  canvas.addEventListener("pointerup", (event) => {
    if (document.elementFromPoint(event.clientX, event.clientY) === canvas) trackTourPointer(event);
    else clearTourPointer();
  }, { passive: true });
  canvas.addEventListener("lostpointercapture", (event) => {
    if (event.buttons) clearTourPointer();
  }, { passive: true });
  for (const type of ["pointerleave", "pointercancel"]) {
    canvas.addEventListener(type, clearTourPointer, { passive: true });
  }
  window.addEventListener("blur", clearTourPointer);
  equipmentHover.addEventListener("change", clearTourPointer);
  motion.addEventListener("change", () => {
    if (!motion.matches) return;
    clearTourPointer();
    fibreSignals?.clear();
    roomInteractions?.clear();
    requestRender();
  });

  root.addEventListener("world:activate", ({ detail }) => openTour(detail));
  exitButton.addEventListener("click", () => closeTour());
  guide.addEventListener("click", (event) => {
    const index = rooms.findIndex((room) => room.id === root.dataset.room);
    const destination = rooms[index + 1];
    goToRoom(destination?.id || "arrival");
    if (event.detail) canvas.focus({ preventScroll: true });
  });
  tracks.forEach((button) => button.addEventListener("click", (event) => {
    goToRoom(button.dataset.destination);
    if (event.detail) canvas.focus({ preventScroll: true });
  }));
  details.addEventListener("click", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const destination = details.hash;
    const section = document.querySelector(destination);
    event.preventDefault();
    closeTour(false);
    if (location.hash !== destination) history.pushState(null, "", destination);
    section.scrollIntoView();
    const heading = section.querySelector("h2");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  });
  document.querySelector(".site-header").addEventListener("click", (event) => {
    if (event.target.closest("a[href^='#']")) closeTour(false);
  });
  document.addEventListener("keydown", (event) => {
    if (!opened || event.defaultPrevented || event.key !== "Escape" || document.querySelector("dialog[open]")) return;
    event.preventDefault();
    closeTour();
  });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
    closeTour();
    delete root.dataset.worldReady;
    root.dataset.worldLost = "";
  });
  canvas.addEventListener("webglcontextrestored", () => {
    lost = false;
    delete root.dataset.worldLost;
    if (renderer.shadowMap.enabled) {
      for (const bay of equipment) bay.group.visible = true;
      renderer.shadowMap.needsUpdate = true;
    }
    requestRender();
  });
  root.dispatchEvent(new Event("world:runtime-ready"));
  requestRender();
})();
