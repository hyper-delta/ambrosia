window.createAmbrosiaSurfacePointer = function createAmbrosiaSurfacePointer({
  THREE, canvas, architecture, equipment, requestRender, softwareRendering, onFibreHover, onSurfaceHover
}) {
  const highlight = { value: new THREE.Vector4() };
  const highlightRadius = { value: 1 };
  const scan = { value: new THREE.Vector4() };
  const scanRadius = { value: 1 };
  const groups = [architecture, ...equipment.map(({ group }) => group)];
  const materials = new Set();
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const instanceMatrix = new THREE.Matrix4();
  const intersectionPoint = new THREE.Vector3();
  const instanceMesh = new THREE.Mesh();
  const intersections = [];
  const pickInterval = softwareRendering ? 65 : 28;
  const scanDuration = 720;
  const maxDistance = 58;
  let bounds;
  let sample;
  let press;
  let lastPick = -Infinity;
  let scanStarted = -Infinity;
  let boost = 0;
  let boostStarted = -Infinity;
  let timer = 0;
  let hoveringFibre = false;

  const targets = groups.map((group) => {
    const meshes = [];
    group.updateWorldMatrix(true, true);
    group.traverse((mesh) => {
      if (!mesh.isMesh || mesh.userData.tourDecoration) return;
      if (mesh.material?.isMeshStandardMaterial) materials.add(mesh.material);
      const geometry = mesh.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      if (!mesh.isInstancedMesh) {
        meshes.push({ mesh, box: geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld) });
        return;
      }
      // This equipment does not move. Index bounds once instead of rebuilding
      // thousands of instance transforms on every pointer sample.
      const box = new THREE.Box3();
      const instances = [];
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, instanceMatrix);
        instanceMatrix.premultiply(mesh.matrixWorld);
        const bounds = geometry.boundingBox.clone().applyMatrix4(instanceMatrix);
        box.union(bounds);
        instances.push(bounds);
      }
      meshes.push({ mesh, box, instances });
    });
    return { group, meshes };
  });
  const rack = onFibreHover && equipment.find(({ id }) => id === "it");
  const rackInverse = rack?.group.matrixWorld.clone().invert();
  const rackFibreBounds = new THREE.Box3();
  const cablePaths = rack?.fibreRuns?.map(({ curve, segments }) => {
    const points = curve.getSpacedPoints(segments).map((point) => point.applyMatrix4(rack.group.matrixWorld));
    const box = new THREE.Box3().setFromPoints(points);
    rackFibreBounds.union(box);
    return { box, points };
  });
  const expandedFibreBounds = new THREE.Box3();
  const localEye = new THREE.Vector3();
  const start = new THREE.Vector3();
  const end = new THREE.Vector3();
  for (const material of materials) {
    const original = material.onBeforeCompile;
    const cacheKey = material.customProgramCacheKey();
    material.customProgramCacheKey = () => cacheKey + "/ambrosia-surface-pointer";
    material.onBeforeCompile = function (shader, renderer) {
      original.call(this, shader, renderer);
      shader.uniforms.ambrosiaHighlight = highlight;
      shader.uniforms.ambrosiaHighlightRadius = highlightRadius;
      shader.uniforms.ambrosiaScan = scan;
      shader.uniforms.ambrosiaScanRadius = scanRadius;
      shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
        varying vec3 vAmbrosiaSurface;
      `).replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
        vec4 signalPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          signalPosition = instanceMatrix * signalPosition;
        #endif
        vAmbrosiaSurface = (modelMatrix * signalPosition).xyz;
      `);
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform vec4 ambrosiaHighlight;
        uniform float ambrosiaHighlightRadius;
        uniform vec4 ambrosiaScan;
        uniform float ambrosiaScanRadius;
        varying vec3 vAmbrosiaSurface;
      `).replace("#include <opaque_fragment>", `
        // Apply the signal on the original surface so it follows the joints and
        // normals of the room and appears in its existing floor reflection.
        if (ambrosiaHighlight.w > 0.0) {
          vec3 delta = (vAmbrosiaSurface - ambrosiaHighlight.xyz) / ambrosiaHighlightRadius;
          float distanceSquared = dot(delta, delta);
          if (distanceSquared < 1.0) {
            float halo = 1.0 - smoothstep(0.01, 1.0, distanceSquared);
            float center = 1.0 - smoothstep(0.0, 0.055, distanceSquared);
            float surfaceTone = 0.52 + 0.48 * clamp(dot(diffuseColor.rgb, vec3(0.21, 0.72, 0.07)) * 6.0, 0.0, 1.0);
            outgoingLight += ambrosiaHighlight.w * surfaceTone * (
              vec3(0.21, 0.32, 0.09) * halo * halo + vec3(0.30, 0.30, 0.11) * center
            );
          }
        }
        if (ambrosiaScan.w > 0.0) {
          vec3 delta = (vAmbrosiaSurface - ambrosiaScan.xyz) / ambrosiaScanRadius;
          float distanceSquared = dot(delta, delta);
          if (distanceSquared < 1.25) {
            float distanceToSource = sqrt(distanceSquared);
            float time = ambrosiaScan.w;
            float front = 0.045 + 1.04 * (1.0 - pow(1.0 - time, 1.55));
            float lead = 1.0 - smoothstep(0.007, 0.024, abs(distanceToSource - front));
            float second = 1.0 - smoothstep(0.006, 0.026, abs(distanceToSource - max(0.004, front - 0.073)));
            float third = 1.0 - smoothstep(0.004, 0.022, abs(distanceToSource - max(0.002, front - 0.139)));
            float sheen = 1.0 - smoothstep(0.02, 0.18, abs(distanceToSource - front + 0.034));
            float fade = (1.0 - smoothstep(0.27, 1.0, time));
            outgoingLight += fade * (
              vec3(0.58, 0.74, 0.25) * (lead * 0.55 + second * 0.30 + third * 0.19)
              + vec3(0.16, 0.30, 0.08) * sheen * 0.36
            );
          }
        }
        #include <opaque_fragment>
      `);
    };
    material.needsUpdate = true;
  }

  function intersectsBounds(box) {
    const { ray, far } = raycaster;
    const point = ray.intersectBox(box, intersectionPoint);
    return point && (point.distanceToSquared(ray.origin) <= far * far || box.containsPoint(ray.origin));
  }

  function traceMesh(mesh, closest) {
    intersections.length = 0;
    mesh.raycast(raycaster, intersections);
    for (const hit of intersections) {
      if (closest && hit.distance >= closest.distance) continue;
      closest = hit;
      raycaster.far = hit.distance;
    }
    return closest;
  }

  function traceScene(far = maxDistance) {
    raycaster.far = far;
    let closest;
    for (const { group, meshes } of targets) {
      if (!group.visible) continue;
      for (const { mesh, box, instances } of meshes) {
        if (!mesh.visible || !intersectsBounds(box)) continue;
        if (!instances) {
          closest = traceMesh(mesh, closest);
          continue;
        }
        instanceMesh.geometry = mesh.geometry;
        instanceMesh.material = mesh.material;
        for (let i = 0; i < instances.length; i++) {
          if (!intersectsBounds(instances[i])) continue;
          mesh.getMatrixAt(i, instanceMatrix);
          instanceMesh.matrixWorld.multiplyMatrices(mesh.matrixWorld, instanceMatrix);
          closest = traceMesh(instanceMesh, closest);
        }
      }
    }
    return closest;
  }

  function setPointerRay(pointer, camera) {
    bounds ??= canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return false;
    const x = (pointer.x - bounds.left) / bounds.width;
    const y = (pointer.y - bounds.top) / bounds.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return false;
    ndc.set(x * 2 - 1, 1 - y * 2);
    raycaster.setFromCamera(ndc, camera);
    return true;
  }

  function fibreAt(hit) {
    const path = hit?.object.geometry.getAttribute("fibrePath");
    if (!path || !hit.face || !hit.barycoord) return null;
    const { a, b, c } = hit.face;
    const { x, y, z } = hit.barycoord;
    return { id: path.getX(a), distance: x * path.getY(a) + y * path.getY(b) + z * path.getY(c) };
  }

  function fibreNearPointer(hit, camera) {
    if (!cablePaths?.length || !rack.group.visible) return null;
    const range = 5.7;
    const { ray } = raycaster;
    if (localEye.copy(ray.origin).applyMatrix4(rackInverse).z < .12 || rackFibreBounds.distanceToPoint(ray.origin) > range) return null;
    const exact = fibreAt(hit);
    if (exact) return exact;

    const tolerance = 4.5;
    const halfWidth = bounds.width * .5;
    const halfHeight = bounds.height * .5;
    const cushion = tolerance * range * 2 / (halfHeight * camera.projectionMatrix.elements[5]);
    if (!ray.intersectsBox(expandedFibreBounds.copy(rackFibreBounds).expandByScalar(cushion))) return null;

    const candidates = [];
    for (const { box, points } of cablePaths) {
      if (!ray.intersectsBox(expandedFibreBounds.copy(box).expandByScalar(cushion))) continue;
      let best;
      let bestScore = tolerance * tolerance;
      start.copy(points[0]).project(camera);
      for (let i = 1; i < points.length; i++) {
        end.copy(points[i]).project(camera);
        if (Math.abs(start.z) <= 1 && Math.abs(end.z) <= 1) {
          const dx = (end.x - start.x) * halfWidth;
          const dy = (end.y - start.y) * halfHeight;
          const px = (ndc.x - start.x) * halfWidth;
          const py = (ndc.y - start.y) * halfHeight;
          const t = THREE.MathUtils.clamp((px * dx + py * dy) / (dx * dx + dy * dy || 1), 0, 1);
          const score = (px - dx * t) ** 2 + (py - dy * t) ** 2;
          if (score < bestScore) {
            bestScore = score;
            best = { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t, score };
          }
        }
        start.copy(end);
      }
      if (best) candidates.push(best);
    }

    // The snap radius is only a convenience. A ray at the cable itself must
    // still reach real fibre before it hits a tie, bezel, or wall.
    candidates.sort((a, b) => a.score - b.score);
    for (let i = 0; i < Math.min(candidates.length, 3); i++) {
      const { x, y } = candidates[i];
      raycaster.setFromCamera(ndc.set(x, y), camera);
      const fibre = fibreAt(traceScene(range));
      if (fibre) return fibre;
    }
    return null;
  }

  function reportFibre(fibre, now) {
    if (fibre || hoveringFibre) onFibreHover?.(fibre, now);
    hoveringFibre = Boolean(fibre);
  }

  function schedulePick() {
    if (timer) return;
    const wait = lastPick + pickInterval - performance.now();
    if (wait <= 0) requestRender();
    else timer = setTimeout(() => {
      timer = 0;
      requestRender();
    }, wait);
  }

  function clear() {
    const changed = Boolean(highlight.value.w || scan.value.w || hoveringFibre);
    reportFibre(null, performance.now());
    onSurfaceHover?.(null);
    sample = undefined;
    press = undefined;
    highlight.value.w = 0;
    scan.value.w = 0;
    lastPick = -Infinity;
    scanStarted = -Infinity;
    boost = 0;
    clearTimeout(timer);
    timer = 0;
    bounds = undefined;
    return changed;
  }

  function receive({ x, y, mode, speed, pulse }) {
    if ((mode !== "view" && mode !== "drag") || !Number.isFinite(x) || !Number.isFinite(y)) {
      if (clear()) requestRender();
      return;
    }
    if (mode === "drag") {
      reportFibre(null, performance.now());
      onSurfaceHover?.(null);
    }
    if (pulse) press = { x, y };
    const next = { x, y, mode, speed: Number.isFinite(speed) ? speed : 0 };
    if (!pulse && sample?.x === x && sample.y === y && sample.mode === mode && Math.abs(sample.speed - next.speed) < .1) return;
    sample = { ...next, dirty: true };
    if (pulse) requestRender();
    else schedulePick();
  }

  function update(camera, now, cameraMoving) {
    if (sample && (sample.dirty || cameraMoving) && (press || now >= lastPick + pickInterval - 2)) {
      clearTimeout(timer);
      timer = 0;
      const hasRay = setPointerRay(sample, camera);
      const intersection = hasRay ? traceScene() : undefined;
      if (sample.dirty || cameraMoving) {
        const ray = hasRay && sample.dirty && sample.mode === "view" ? raycaster.ray : null;
        onSurfaceHover?.(ray, intersection?.distance ?? Infinity, now);
      }
      const fibre = hasRay && sample.dirty && sample.mode === "view" && fibreNearPointer(intersection, camera);
      reportFibre(fibre || null, now);
      if (intersection) {
        const { point, distance } = intersection;
        if (sample.dirty && !softwareRendering) {
          boost = Math.min(.50, Math.max(0, sample.speed - .50) * .34);
          boostStarted = now;
        }
        highlight.value.set(point.x, point.y, point.z, .27);
        highlightRadius.value = THREE.MathUtils.clamp(distance * .053, .21, .94);
      } else highlight.value.w = 0;

      if (press) {
        let hit = intersection;
        if (press.x !== sample.x || press.y !== sample.y) {
          hit = setPointerRay(press, camera) ? traceScene() : undefined;
        }
        if (hit) {
          scan.value.set(hit.point.x, hit.point.y, hit.point.z, .001);
          scanRadius.value = THREE.MathUtils.clamp(hit.distance * .105, .62, 2.55);
          scanStarted = now;
        }
        press = undefined;
      }
      sample.dirty = false;
      lastPick = now;
    } else if (sample?.dirty) schedulePick();
    let focusMoving = false;
    if (highlight.value.w && sample) {
      const falloff = Math.max(0, 1 - (now - boostStarted) / 165);
      const energy = boost * falloff * falloff;
      highlight.value.w = .27 + energy + (sample.mode === "drag" ? .15 : 0);
      focusMoving = energy > .002;
    }
    if (scan.value.w === 0) return focusMoving;
    const progress = (now - scanStarted) / scanDuration;
    scan.value.w = progress < 1 ? Math.max(.001, progress) : 0;
    return scan.value.w > 0 || focusMoving;
  }

  return {
    receive, update, clear,
    resize() {
      bounds = undefined;
      if (sample) sample.dirty = true;
    },
  };
};
