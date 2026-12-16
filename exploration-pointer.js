window.createAmbrosiaSurfacePointer = function createAmbrosiaSurfacePointer({
  THREE, canvas, architecture, equipment, requestRender, softwareRendering, onFibreHover, onSurfaceHover
}) {
  const groups = [architecture, ...equipment.map(({ group }) => group)];
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const instanceMatrix = new THREE.Matrix4();
  const intersectionPoint = new THREE.Vector3();
  const instanceMesh = new THREE.Mesh();
  const intersections = [];
  const pickInterval = softwareRendering ? 65 : 28;
  const maxDistance = 58;
  let bounds;
  let sample;
  let lastPick = -Infinity;
  let timer = 0;
  let hoveringFibre = false;

  const targets = groups.map((group) => {
    const meshes = [];
    group.updateWorldMatrix(true, true);
    group.traverse((mesh) => {
      if (!mesh.isMesh || mesh.userData.tourDecoration) return;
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
    if (!sample) return;
    const wasHoveringFibre = hoveringFibre;
    reportFibre(null, performance.now());
    onSurfaceHover?.(null);
    sample = undefined;
    bounds = undefined;
    lastPick = -Infinity;
    clearTimeout(timer);
    timer = 0;
    if (wasHoveringFibre) requestRender();
  }

  function receive(x, y) {
    if (sample?.x === x && sample.y === y) return;
    sample = { x, y, dirty: true };
    schedulePick();
  }

  function update(camera, now, cameraMoving) {
    if (!sample) return;
    if (!sample.dirty) {
      if (cameraMoving) clear();
      return;
    }
    if (now < lastPick + pickInterval - 2) {
      schedulePick();
      return;
    }
    clearTimeout(timer);
    timer = 0;
    if (!setPointerRay(sample, camera)) {
      clear();
      return;
    }

    const hit = traceScene();
    onSurfaceHover?.(raycaster.ray, hit?.distance ?? Infinity, now);
    reportFibre(fibreNearPointer(hit, camera), now);
    sample.dirty = false;
    lastPick = now;
  }

  return {
    receive, update, clear,
    get hoveringFibre() { return hoveringFibre; },
    resize() {
      bounds = undefined;
      if (sample) sample.dirty = true;
    },
  };
};
