(() => {
  function buildAmbrosiaAv(bay, room, kit) {
    const { THREE, solid, lamp, screenMaterial, labelPlate, heavy, voidBlack, vents, trim, steel, dim } = kit;
    const cove = lamp(0xe6b480, 1.22);
    const coveHousing = solid(0x332c23, .56, .42);
    const felt = solid(0x171512, .97, .02);
    const connector = solid(0x6e6355, .50, .48);
    const filament = lamp(0xc8d58a, .64);
    const deck = solid(0x25231f, .79, .15);
    const speakerSignal = [lamp(0xf4b876, .18), lamp(0xf4b876, .18)];
    const controlSignal = lamp(0xeacc99, .26);
    const cueTime = { value: -1 };
    const fieldTime = { value: -1 };
    const width = 4.92;
    const height = 2.03;
    const screenY = 2.02;
    const screenDepth = (u) => 5.36 - .053 * u * u;

    function grain(w, h, palette, spacing) {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const paint = canvas.getContext("2d");
      paint.fillStyle = palette.base;
      paint.fillRect(0, 0, w, h);
      for (let i = 0; i < spacing; i++) {
        const x = (i * 37 % 263) / 263 * w;
        const streak = (i * 71 % 523) / 523 * h;
        const span = h * (.13 + (i * 41 % 17) / 17);
        paint.strokeStyle = i % 3 ? palette.dark : palette.light;
        paint.lineWidth = i % 7 ? .65 : 1.9;
        paint.beginPath();
        paint.moveTo(x, streak - h);
        paint.bezierCurveTo(x + Math.sin(i * 7.1) * 3, streak - h + span * .4, x + Math.cos(i * 5.2) * 2, streak - h + span * .84, x, streak - h + span);
        paint.moveTo(x, streak);
        paint.bezierCurveTo(x + Math.sin(i * 7.1) * 3, streak + span * .4, x + Math.cos(i * 5.2) * 2, streak + span * .84, x, streak + span);
        paint.stroke();
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      return texture;
    }

    const timberGrain = grain(96, 512, { base: "#c5aa90", dark: "#492b1a4a", light: "#ffecd247" }, 224);
    const velvetGrain = grain(96, 256, { base: "#c5c3bb", dark: "#35352e4a", light: "#fffde648" }, 312);
    const walnut = [0x7b4c32, 0x8b5739, 0x704632, 0x986340, 0x765038].map((color) => {
      const wood = solid(color, .71, .15);
      wood.map = timberGrain;
      return wood;
    });
    const velvet = [0x524c45, 0x45423f, 0x56504a].map((color) => {
      const fabric = solid(color, .97, .015);
      fabric.map = velvetGrain;
      return fabric;
    });

    // Continue the stereo fronts across the real acoustic treatment. Their
    // grazing edges stay visible from behind the seats, where the floor is cut off.
    for (const material of [felt, ...walnut]) {
      material.customProgramCacheKey = () => "ambrosia-av-wall-field";
      material.onBeforeCompile = (shader) => {
        shader.uniforms.avWallField = fieldTime;
        shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
          varying vec3 vAvTreatment;
        `).replace("#include <begin_vertex>", `#include <begin_vertex>
          vec4 avPlacement = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            avPlacement = instanceMatrix * avPlacement;
          #endif
          vAvTreatment = avPlacement.xyz;
        `);
        shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
          uniform float avWallField;
          varying vec3 vAvTreatment;
        `).replace("#include <opaque_fragment>", `
          if (avWallField >= 0.0) {
            float side = sign(vAvTreatment.x);
            float stage = max(0.0, avWallField - (side < 0.0 ? 0.0 : .105));
            float radius = distance(vAvTreatment, vec3(side * 2.84, 1.88, 4.77));
            float away = radius - stage * 6.3;
            float crest = 1.0 - smoothstep(.023, .117, abs(away));
            float wake = 1.0 - smoothstep(.021, .133, abs(away + .26));
            float spill = 1.0 - smoothstep(.06, .37, abs(away + .08));
            float sideWall = smoothstep(2.59, 2.96, abs(vAvTreatment.x))
              * smoothstep(1.60, 2.10, vAvTreatment.z)
              * smoothstep(.51, 1.13, vAvTreatment.y)
              * (1.0 - smoothstep(2.76, 3.74, vAvTreatment.y));
            float aboveScreen = smoothstep(4.95, 5.27, vAvTreatment.z)
              * smoothstep(3.01, 3.24, vAvTreatment.y)
              * (1.0 - smoothstep(3.81, 4.02, vAvTreatment.y));
            float fade = smoothstep(.0, .052, stage) * (1.0 - smoothstep(.61, .84, stage));
            float relief = .63 + clamp(diffuseColor.r * 2.8, 0.0, .34);
            outgoingLight += vec3(1.16, .58, .25) * fade * max(sideWall, .85 * aboveScreen) * relief
              * (.49 * crest + .16 * wake + .075 * spill);
          }
          #include <opaque_fragment>
        `);
      };
    }

    // A bevel catches the cove light on every timber fin and softens the seat edges.
    const radius = .155;
    const easedCube = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4);
    const vertices = easedCube.getAttribute("position");
    const normals = easedCube.getAttribute("normal");
    const corner = new THREE.Vector3();
    const limit = new THREE.Box3(new THREE.Vector3(-.5 + radius, -.5 + radius, -.5 + radius),
      new THREE.Vector3(.5 - radius, .5 - radius, .5 - radius));
    const direction = new THREE.Vector3();
    for (let index = 0; index < vertices.count; index++) {
      corner.fromBufferAttribute(vertices, index);
      limit.clampPoint(corner, direction);
      corner.sub(direction).normalize();
      normals.setXYZ(index, corner.x, corner.y, corner.z);
      corner.multiplyScalar(radius).add(direction);
      vertices.setXYZ(index, corner.x, corner.y, corner.z);
    }
    function eased(material, position, size, rotation) {
      bay.place(easedCube, material, position, size, rotation);
    }

    const coveBack = (u) => 5.72 - .036 * u * u;
    for (let i = 0; i < 81; i++) {
      const u = -3.15 + i * .07875;
      const w = coveBack(u);
      const yaw = Math.atan(.072 * u);
      bay.block(felt, [u, 2.05, w + .022], [.084, 4.07, .085], [0, yaw, 0]);
      eased(walnut[i % walnut.length], [u, 2.03, w - .058], [.058, 3.92, .101], [0, yaw, 0]);
      if (i % 5 === 0) {
        bay.block(coveHousing, [u, .101, w - .086], [.403, .127, .10], [0, yaw, 0]);
        bay.block(coveHousing, [u, 4.06, w - .089], [.403, .11, .15], [0, yaw, 0]);
      }
    }
    for (const side of [-1, 1]) {
      bay.block(felt, [side * 3.204, 2.06, 3.65], [.085, 4.10, 4.19]);
      for (let i = 0; i < 51; i++) {
        const w = 1.65 + i * .0755;
        eased(walnut[(i * 3 + (side > 0 ? 2 : 0)) % walnut.length], [side * 3.13, 2.045, w], [.095, 3.97, .052]);
      }
      for (const y of [.075, 4.065]) {
        bay.block(coveHousing, [side * 3.106, y, 3.596], [.16, .112, 4.03]);
      }
      bay.block(filament, [side * 3.034, .034, 3.52], [.014, .012, 3.96]);
      bay.block(cove, [side * 3.032, 3.992, 3.59], [.022, .021, 4.04]);
    }

    const covePoints = [];
    const skirting = [];
    for (let i = 0; i <= 18; i++) {
      const u = -3.075 + i * .341667;
      covePoints.push([u, 3.992, coveBack(u) - .072]);
      skirting.push([u, .028, screenDepth(u) - .411]);
    }
    bay.wire(cove, covePoints, .014, 72, 6);
    bay.wire(filament, skirting, .011, 72, 6);

    for (const timber of [-2.47, -1.63, -.81, 0, .81, 1.63, 2.47]) {
      bay.block(deck, [timber, 4.166, 3.72], [.794, .108, 3.98]);
    }
    const aperture = lamp(0xffdeac, 1.6);
    for (const local of [[-2.12, 2.85], [2.12, 2.85], [-1.54, 4.45], [1.54, 4.45]]) {
      const [u, w] = local;
      bay.disk(heavy, [u, 4.099, w], [.116, .084, .116]);
      bay.disk(voidBlack, [u, 4.055, w], [.084, .011, .084]);
      bay.disk(aperture, [u, 4.047, w], [.033, .008, .033]);
    }

    const screen = new THREE.PlaneGeometry(width, height, 48, 2);
    const panes = screen.getAttribute("position");
    for (let i = 0; i < panes.count; i++) panes.setZ(i, .053 * panes.getX(i) ** 2);
    panes.needsUpdate = true;
    screen.computeVertexNormals();
    const picture = new THREE.ShaderMaterial({
      uniforms: { cueTime },
      vertexShader: `
        varying vec2 vPicture;
        void main() {
          vPicture = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float cueTime;
        varying vec2 vPicture;
        float band(float v, float width) {
          float n = v / width;
          return exp(-n * n);
        }
        void main() {
          vec2 p = vPicture;
          float ribbon = .23 + p.x * .52 + sin(p.x * 7.1 + .56) * .092;
          float d = p.y - ribbon;
          vec3 colour = mix(vec3(.042, .046, .043), vec3(.105, .088, .073), p.y);
          colour *= .72 + .28 * (1.0 - abs(p.x - .52) * 1.1);
          colour += vec3(.87, .53, .28) * band(d, .109) * .31;
          colour += vec3(1.0, .73, .43) * band(d, .034) * .60;
          colour += vec3(1.22, .98, .68) * band(d, .008) * (.41 + p.x * .73);
          float fold = p.y - (.24 + p.x * .51 - sin(p.x * 8.5 + .52) * .068);
          colour += vec3(.49, .34, .19) * band(fold, .025) * (.82 - p.x * .42);
          if (cueTime >= 0.0 && cueTime <= 1.0) {
            float phase = sin(cueTime * 3.141593);
            float head = -.22 + cueTime * 1.55;
            float glimmer = band(p.x - head, .075);
            colour += vec3(1.07, .69, .31) * band(d, .034) * glimmer * 2.35;
            for (int channel = 0; channel < 3; channel++) {
              float line = float(channel) - 1.0;
              float signal = d - phase * line * .066 * (sin(p.x * 6.0 - cueTime * 12.0) * .5 + .72);
              colour += vec3(.62, .48, .24) * band(signal, .009) * phase * (.21 + glimmer * .45);
            }
          }
          float dust = fract(sin(dot(floor(p * vec2(1120.0, 508.0)), vec2(12.9898, 78.233))) * 43758.5453);
          colour *= .976 + dust * .047;
          gl_FragColor = vec4(colour, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const display = new THREE.Mesh(screen, picture);
    display.name = "AV curved projection screen";
    display.position.set(0, screenY, screenDepth(0));
    display.rotation.y = Math.PI;
    bay.group.add(display);
    for (let i = 0; i < 32; i++) {
      const u = -width / 2 + (i + .5) * width / 32;
      const w = screenDepth(u);
      const yaw = Math.atan(.106 * u);
      for (const y of [screenY - height / 2 - .021, screenY + height / 2 + .021]) {
        bay.block(voidBlack, [u, y, w - .011], [.16, .068, .103], [0, yaw, 0]);
        bay.block(connector, [u, y + .009, w - .063], [.16, .008, .013], [0, yaw, 0]);
      }
      bay.block(heavy, [u, screenY, w + .055], [.161, height + .095, .067], [0, yaw, 0]);
    }
    for (const u of [-2.486, 2.486]) {
      bay.block(voidBlack, [u, screenY, screenDepth(u) - .013], [.066, height + .106, .095], [0, Math.atan(.106 * u), 0]);
    }

    for (const [index, u] of [-2.84, 2.84].entries()) {
      eased(heavy, [u, 1.914, 4.972], [.286, 1.61, .31]);
      bay.block(vents, [u, 1.922, 4.802], [.24, 1.44, .036]);
      for (const y of [1.34, 1.66, 1.99, 2.31]) {
        bay.disk(connector, [u, y, 4.773], [.163, .029, .163], [Math.PI / 2, 0, 0]);
        bay.disk(voidBlack, [u, y, 4.750], [.132, .029, .132], [Math.PI / 2, 0, 0]);
        bay.disk(trim, [u, y, 4.736], [.072, .025, .072], [Math.PI / 2, 0, 0]);
        for (const bolt of [-1, 1]) {
          bay.disk(steel, [u + bolt * .099, y + bolt * .097, 4.776], [.013, .009, .013], [Math.PI / 2, 0, 0]);
        }
      }
      for (let slot = 0; slot < 14; slot++) {
        bay.block(heavy, [u, 2.45 + slot * .01, 4.781], [.207, .006, .024]);
      }
      bay.block(speakerSignal[index], [u, 1.214, 4.770], [.033, .009, .022]);
      bay.block(connector, [u, 1.194, 4.792], [.107, .027, .019]);
    }

    for (let row = 0; row < 2; row++) {
      const w = row ? 3.99 : 3.26;
      const rise = row ? .021 : .102;
      for (const u of [-2.22, -1.50, -.78, .78, 1.50, 2.22]) {
        const fabric = velvet[(row + Math.round((u + 3) * 3)) % velvet.length];
        for (const side of [-1, 1]) {
          eased(heavy, [u + side * .245, .192 + rise, w], [.052, .381, .548]);
          bay.block(coveHousing, [u + side * .243, .043 + rise, w - .07], [.141, .075, .44]);
          eased(coveHousing, [u + side * .286, .574 + rise, w], [.098, .075, .49], [.032, 0, 0]);
          bay.block(trim, [u + side * .271, .467 + rise, w + .104], [.028, .144, .064]);
          bay.disk(voidBlack, [u + side * .287, .615 + rise, w + .148], [.060, .005, .060]);
        }
        eased(fabric, [u, .406 + rise, w + .025], [.534, .159, .523], [.036, 0, 0]);
        eased(heavy, [u, .737 + rise, w - .241], [.507, .553, .098], [-.08, 0, 0]);
        eased(fabric, [u, .773 + rise, w - .222], [.532, .533, .113], [-.09, 0, 0]);
        eased(fabric, [u, .988 + rise, w - .24], [.491, .097, .121], [-.08, 0, 0]);
        bay.block(connector, [u, .878 + rise, w - .292], [.045, .018, .009]);
      }
    }
    for (const side of [-1, 1]) {
      bay.block(deck, [side * 1.547, .039, 3.25], [2.169, .077, .611]);
      bay.block(filament, [side * .453, .024, 3.57], [.011, .014, 1.86]);
    }

    eased(heavy, [0, .48, 4.869], [1.20, .89, .50]);
    eased(deck, [0, .910, 4.863], [1.28, .075, .63]);
    const interfaceFace = screenMaterial((ctx, w, h) => {
      ctx.fillStyle = "#111717";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#a8ab92";
      ctx.font = "600 15px Consolas, monospace";
      ctx.fillText("PRESENTATION", 16, 23);
      ctx.font = "12px Consolas, monospace";
      ["LEFT", "CENTRE", "RIGHT"].forEach((channel, i) => {
        const x = i * 88 + 16;
        ctx.fillStyle = "#3f4a42";
        ctx.fillRect(x, 37, 72, 3);
        ctx.fillStyle = "#c9b791";
        ctx.fillRect(x, 37, 24 + i * 11, 3);
        ctx.fillText(channel, x, 60);
      });
    }, 287, 80);
    bay.panel(interfaceFace, -.106, .753, 4.598, .64, .178);
    bay.panel(labelPlate("AV", "CUE CONTROL", "#c4a678"), -.364, .601, 4.596, .38, .08);
    for (let row = 0; row < 4; row++) {
      const y = .224 + row * .0765;
      bay.block(trim, [0, y, 4.61], [1.052, .063, .038]);
      for (let slot = 0; slot < 15; slot++) {
        bay.block(voidBlack, [-.409 + slot * .0565, y, 4.586], [.036, .008, .022]);
      }
      bay.block(row % 2 ? dim : controlSignal, [.464, y, 4.581], [.014, .008, .009]);
    }
    for (const [i, x] of [.245, .338, .446].entries()) {
      bay.disk(connector, [x, .745, 4.582], [.064, .030, .064], [Math.PI / 2, 0, 0]);
      bay.disk(i === 0 ? controlSignal : voidBlack, [x, .745, 4.562], [.027, .016, .027], [Math.PI / 2, 0, 0]);
    }

    const surface = new THREE.Mesh(new THREE.PlaneGeometry(6.15, 4.12), new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { fieldTime },
      vertexShader: `
        varying vec2 vField;
        void main() {
          vField = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float fieldTime;
        varying vec2 vField;
        float echo(float d, float time) {
          float front = time * 6.3;
          float near = abs(d - front);
          float wake = abs(d - max(0.0, front - .40));
          return (1.0 - smoothstep(.018, .077, near)) * .83 + (1.0 - smoothstep(.02, .094, wake)) * .26;
        }
        void main() {
          vec2 ground = (vField - .5) * vec2(6.15, -4.12) + vec2(0.0, 3.0);
          float left = distance(ground, vec2(-2.84, 4.77));
          float right = distance(ground, vec2(2.84, 4.77));
          float fade = smoothstep(0.0, .07, fieldTime) * (1.0 - smoothstep(.63, 1.0, fieldTime));
          float frame = smoothstep(.0, .068, vField.x) * smoothstep(.0, .068, 1.0 - vField.x)
            * smoothstep(.0, .09, vField.y) * smoothstep(.0, .09, 1.0 - vField.y);
          float arrival = echo(left, fieldTime) + echo(right, max(0.0, fieldTime - .105));
          gl_FragColor = vec4(vec3(1.0, .69, .36), arrival * fade * frame * .83);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }));
    surface.name = "AV sound field";
    surface.position.set(0, .019, 3.0);
    surface.rotation.x = -Math.PI / 2;
    surface.visible = false;
    surface.userData.tourDecoration = true;
    bay.group.add(surface);

    let cueStart;
    let fieldStart;
    function runCue(now, reducedMotion) {
      if (cueStart !== undefined) return;
      if (reducedMotion) {
        clear();
        cueTime.value = .45;
        controlSignal.emissiveIntensity = 1.9;
        speakerSignal.forEach((material) => { material.emissiveIntensity = 1.18; });
        return "Presentation cue shown.";
      }
      cueStart = now;
      return "Presentation cue running.";
    }
    function runField(now, reducedMotion) {
      if (fieldStart !== undefined) return;
      if (reducedMotion) {
        clear();
        fieldTime.value = .40;
        surface.visible = true;
        speakerSignal.forEach((material) => { material.emissiveIntensity = 1.45; });
        return "Stereo sound field shown.";
      }
      fieldStart = now;
      return "Visualising the stereo sound field.";
    }
    function clear() {
      cueStart = fieldStart = undefined;
      cueTime.value = fieldTime.value = -1;
      surface.visible = false;
      controlSignal.emissiveIntensity = .26;
      speakerSignal.forEach((material) => { material.emissiveIntensity = .18; });
    }
    function update(now) {
      if (cueStart === undefined && fieldStart === undefined) return false;
      const cue = cueStart === undefined ? -1 : THREE.MathUtils.clamp((now - cueStart) / 3450, 0, 1);
      const field = fieldStart === undefined ? -1 : THREE.MathUtils.clamp((now - fieldStart) / 2310, 0, 1);
      if (cue === 1) cueStart = undefined;
      if (field === 1) fieldStart = undefined;
      cueTime.value = cueStart === undefined ? -1 : cue;
      fieldTime.value = fieldStart === undefined ? -1 : field;
      surface.visible = fieldStart !== undefined;
      for (const [index, material] of speakerSignal.entries()) {
        const offset = index * .105;
        const presentation = Math.sin(Math.PI * THREE.MathUtils.clamp((cue - offset) * 1.8, 0, 1));
        const pressure = Math.sin(Math.PI * THREE.MathUtils.clamp((field - offset) * 1.6, 0, 1));
        material.emissiveIntensity = .18 + 2.05 * Math.max(presentation, pressure);
      }
      const controlPhase = Math.max(Math.sin(Math.PI * Math.max(0, cue)), Math.sin(Math.PI * Math.max(0, field)));
      controlSignal.emissiveIntensity = .26 + .92 * controlPhase;
      return cueStart !== undefined || fieldStart !== undefined;
    }
    bay.hotspot({ id: "av-presentation", label: "Run presentation cue", position: [.035, .965, 4.54], radius: .43, activate: runCue, hover: true });
    bay.hotspot({ id: "av-sound-field", label: "Trace the sound field", position: [-2.84, 1.89, 4.715], radius: .29, activate: runField, hover: true });
    bay.effect({ update, clear });
  }

  window.buildAmbrosiaAv = buildAmbrosiaAv;
})();
