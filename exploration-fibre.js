window.createAmbrosiaFibreSignals = function createAmbrosiaFibreSignals(THREE, bay) {
  if (!bay?.fibreRuns?.length) return;

  const runs = bay.fibreRuns;
  const signals = new Map();
  const maxSignals = 8;
  const channels = new Float32Array(runs.length * 4);
  const signalMap = new THREE.DataTexture(channels, runs.length, 1, THREE.RGBAFormat, THREE.FloatType);
  signalMap.needsUpdate = true;
  const enabled = { value: false };
  const sampler = { value: signalMap };
  const texel = { value: 1 / runs.length };
  let focused;
  let changed = false;

  for (const material of bay.fibreMaterials) {
    const compile = material.onBeforeCompile;
    const cacheKey = material.customProgramCacheKey();
    material.customProgramCacheKey = () => cacheKey + "/ambrosia-fibre-signal";
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.uniforms.fibreSignalsEnabled = enabled;
      shader.uniforms.fibreSignalMap = sampler;
      shader.uniforms.fibreSignalTexel = texel;
      shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
        attribute vec2 fibrePath;
        varying vec2 vFibrePath;
      `).replace("#include <begin_vertex>", `#include <begin_vertex>
        vFibrePath = fibrePath;
      `);
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform bool fibreSignalsEnabled;
        uniform sampler2D fibreSignalMap;
        uniform float fibreSignalTexel;
        varying vec2 vFibrePath;
      `).replace("#include <opaque_fragment>", `
        if (fibreSignalsEnabled) {
          vec4 signal = texture2D(fibreSignalMap, vec2((vFibrePath.x + .5) * fibreSignalTexel, .5));
          if (signal.y > 0.0) {
            float offset = vFibrePath.y - signal.x;
            float head = offset / .017;
            float core = exp(-head * head);
            float trailing = smoothstep(-.009, .013, offset) * exp(-max(offset, 0.0) * 21.0);
            float envelope = 1.0 - smoothstep(signal.z + .01, signal.z + .065, vFibrePath.y);
            outgoingLight += signal.y * envelope * (
              vec3(2.45, 3.55, 1.03) * core + vec3(.23, 1.42, .54) * trailing
            );
          }
          if (signal.w > 0.0) {
            float selected = (vFibrePath.y - (signal.w - .01)) / .040;
            outgoingLight += vec3(.12, .24, .073) * exp(-selected * selected);
          }
        }
        #include <opaque_fragment>
      `);
    };
    material.needsUpdate = true;
  }

  function makeGlowBatch(name, width, height, billboard) {
    const geometry = new THREE.PlaneGeometry(width, height);
    const energy = new THREE.InstancedBufferAttribute(new Float32Array(maxSignals), 1);
    energy.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("glowEnergy", energy);
    const material = new THREE.ShaderMaterial({
      defines: { FIBRE_BILLBOARD: Number(billboard) },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        attribute float glowEnergy;
        varying vec2 vGlow;
        varying float vEnergy;
        void main() {
          vGlow = uv - .5;
          vEnergy = glowEnergy;
          #if FIBRE_BILLBOARD
            vec4 center = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            gl_Position = projectionMatrix * (center + vec4(position.xy, 0.0, 0.0));
          #else
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          #endif
        }
      `,
      fragmentShader: `
        varying vec2 vGlow;
        varying float vEnergy;
        void main() {
          #if FIBRE_BILLBOARD
            vec2 halo = vGlow * 7.3;
            gl_FragColor = vec4(vec3(.48, 1.0, .61), vEnergy * exp(-dot(halo, halo)) * .52);
          #else
            vec2 halo = vGlow * vec2(5.3, 6.5);
            vec2 lens = abs(vGlow) * vec2(8.4, 13.4);
            float spill = exp(-dot(halo, halo)) * .66;
            float diode = exp(-pow(lens.x, 4.0) - pow(lens.y, 4.0));
            gl_FragColor = vec4(vec3(.55, 1.0, .38), vEnergy * (spill + diode * .34));
          #endif
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, maxSignals);
    const pose = new THREE.Object3D();
    pose.rotation.y = Math.PI;
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.visible = false;
    bay.group.add(mesh);
    let slots = 0;

    return {
      add(position, intensity) {
        pose.position.copy(position);
        pose.updateMatrix();
        mesh.setMatrixAt(slots, pose.matrix);
        energy.setX(slots++, intensity);
      },
      finish() {
        mesh.visible = slots > 0;
        mesh.count = slots;
        if (slots) {
          mesh.instanceMatrix.needsUpdate = true;
          energy.needsUpdate = true;
        }
        slots = 0;
      },
    };
  }

  const portGlow = makeGlowBatch("Fibre port responses", .082, .064, false);
  const cableGlow = makeGlowBatch("Fibre pulse halos", .127, .127, true);
  const headPoint = new THREE.Vector3();

  function hover(hit, now) {
    const run = runs[hit?.id];
    const distance = run && Number.isFinite(hit.distance) ? THREE.MathUtils.clamp(hit.distance, 0, run.curve.getLength()) : undefined;
    const entering = run && (focused !== run.id);
    if (focused !== undefined && (focused !== run?.id || distance === undefined)) {
      channels[focused * 4 + 3] = 0;
      focused = undefined;
      changed = true;
    }
    if (distance === undefined) return;

    const offset = run.id * 4;
    const hoverPosition = distance + .01;
    if (Math.abs(channels[offset + 3] - hoverPosition) > .002) {
      channels[offset + 3] = hoverPosition;
      changed = true;
    }
    focused = run.id;
    if (!entering || signals.has(run.id) || signals.size >= maxSignals) return;

    const origin = Math.max(.018, distance);
    const travel = THREE.MathUtils.clamp(545 + origin * 805, 640, 1380);
    signals.set(run.id, { run, origin, travel, started: now });
  }

  function update(now) {
    for (const [id, signal] of signals) {
      const age = Math.max(0, now - signal.started);
      const arrived = age - signal.travel;
      const offset = id * 4;
      changed = true;
      if (arrived >= 470) {
        channels[offset + 1] = 0;
        signals.delete(id);
        continue;
      }

      const time = Math.min(1, age / signal.travel);
      const front = signal.origin * (1 - time * (.84 + .16 * time)) - Math.max(0, arrived) * .00034;
      const energy = THREE.MathUtils.smoothstep(age, 0, 120) * (1 - THREE.MathUtils.smoothstep(arrived, 70, 290));
      channels[offset] = front;
      channels[offset + 1] = energy;
      channels[offset + 2] = signal.origin;

      if (front > .007) {
        signal.run.curve.getPointAt(front / signal.run.curve.getLength(), headPoint);
        cableGlow.add(headPoint, energy * THREE.MathUtils.smoothstep(front, .007, .055));
      }
      if (arrived <= 0 || !signal.run.port) continue;
      const flash = THREE.MathUtils.smoothstep(arrived, 0, 85) * (1 - THREE.MathUtils.smoothstep(arrived, 105, 465));
      portGlow.add(signal.run.port, flash);
    }
    cableGlow.finish();
    portGlow.finish();
    enabled.value = focused !== undefined || signals.size > 0;
    if (changed) signalMap.needsUpdate = true;
    changed = false;
    return signals.size > 0;
  }

  function clear() {
    if (!enabled.value && !changed && !signals.size) return false;
    focused = undefined;
    signals.clear();
    channels.fill(0);
    cableGlow.finish();
    portGlow.finish();
    enabled.value = false;
    changed = true;
    return true;
  }

  return { hover, update, clear };
};
