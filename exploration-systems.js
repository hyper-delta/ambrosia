(function () {
  "use strict";

  function buildAmbrosiaSystems(THREE, scene, world) {
    const up = new THREE.Vector3(0, 1, 0);
    const box = new THREE.BoxGeometry(1, 1, 1);
    const cylinder = new THREE.CylinderGeometry(1, 1, 1, 10);
    const disk = new THREE.CylinderGeometry(1, 1, 1, 24);
    const sphere = new THREE.SphereGeometry(1, 10, 8);
    const plate = new THREE.PlaneGeometry(1, 1);
    const solid = (color, roughness = .68, metalness = .26) => new THREE.MeshStandardMaterial({
      color, roughness, metalness
    });
    const lamp = (color, power = .7) => new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: power, roughness: .49
    });
    const metal = solid(0x394541, .52, .53);
    const heavy = solid(0x171e1e, .66, .4);
    const voidBlack = solid(0x0a1010, .86, .2);
    const vents = solid(0x101616, .88, .3);
    const brushed = solid(0x69746c, .57, .62);
    const trim = solid(0x323c3b, .46, .48);
    const steel = solid(0x7f8d83, .53, .48);
    const wool = solid(0x313d3c, .88, .01);
    const graphite = solid(0x303633, .68, .19);
    const cableTones = [lamp(0x405b34, .35), lamp(0x718646, .55), lamp(0xa3b765, .94)];
    const white = lamp(0xc7ddce, .88);
    const green = lamp(0x83b777, 1.13);
    const amber = lamp(0xd8a773, .93);
    const dim = lamp(0x3c5646, .36);
    const ice = lamp(0x668e94, .75);
    const lit = [dim, green, white, amber, ice];
    const sets = [];

    function screenMaterial(draw, width = 768, height = 400) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      draw(context, width, height);
      const texture = new THREE.CanvasTexture(canvas);
      if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      return new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    }

    function labelPlate(title, subtitle, accent) {
      return screenMaterial((ctx, w, h) => {
        ctx.fillStyle = "#19231f";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = accent;
        ctx.fillRect(12, 15, 4, h - 30);
        ctx.font = "600 18px monospace";
        ctx.fillText(title, 28, 32);
        ctx.fillStyle = "#a5b6a5";
        ctx.font = "12px monospace";
        ctx.fillText(subtitle, 28, 51);
      }, 256, 65);
    }

    function createBay(room) {
      const group = new THREE.Group();
      const side = room.side === "left" || room.side === -1 ? -1 : 1;
      group.name = room.label + " / equipment";
      group.position.set(side * 3.15, 0, room.z);
      group.rotation.y = side * Math.PI / 2;
      scene.add(group);

      const pieces = new Map();
      const tubes = new Map();
      const fibreRuns = [];
      const fibreMaterials = new Map();
      const hotspots = [];
      const effects = [];
      const object = new THREE.Object3D();

      function indexPiece(geometry, material) {
        if (!pieces.has(geometry)) pieces.set(geometry, new Map());
        const byMaterial = pieces.get(geometry);
        if (!byMaterial.has(material)) byMaterial.set(material, []);
        return byMaterial.get(material);
      }

      function put(geometry, material, position, size, rotation) {
        object.position.fromArray(position);
        object.scale.fromArray(size);
        object.rotation.set(...(rotation || [0, 0, 0]));
        object.updateMatrix();
        indexPiece(geometry, material).push(object.matrix.clone());
      }

      function panel(material, u, y, w, width, height) {
        put(plate, material, [u, y, w], [width, height, 1], [0, Math.PI, 0]);
      }

      function link(material, start, end, radius) {
        const a = new THREE.Vector3(...start);
        const b = new THREE.Vector3(...end);
        const direction = b.clone().sub(a);
        const length = direction.length();
        object.position.copy(a.add(b).multiplyScalar(.5));
        object.scale.set(radius, length, radius);
        object.quaternion.setFromUnitVectors(up, direction.normalize());
        object.updateMatrix();
        indexPiece(cylinder, material).push(object.matrix.clone());
      }

      function wire(material, points, radius = .009, segments = 20, radialSegments = 5, port) {
        const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
        const geometry = new THREE.TubeGeometry(curve, segments, radius, radialSegments, false);
        if (port !== undefined) {
          const id = fibreRuns.length;
          const length = curve.getLength();
          const uv = geometry.getAttribute("uv");
          const path = new Float32Array(uv.count * 2);
          for (let i = 0; i < uv.count; i++) {
            path[i * 2] = id;
            path[i * 2 + 1] = uv.getX(i) * length;
          }
          geometry.setAttribute("fibrePath", new THREE.BufferAttribute(path, 2));
          fibreRuns.push({ id, curve, radius, segments, port: port ? new THREE.Vector3(...port) : null });

          // Only the tubes carry arc-distance data. Keep their shader separate
          // from the same colour of plastic used for stationary connectors.
          if (!fibreMaterials.has(material)) fibreMaterials.set(material, material.clone());
          material = fibreMaterials.get(material);
        }
        if (!tubes.has(material)) tubes.set(material, []);
        tubes.get(material).push(geometry);
      }

      function mergeTubes(geometries) {
        let vertexCount = 0;
        let indexCount = 0;
        for (const geo of geometries) {
          vertexCount += geo.attributes.position.count;
          indexCount += geo.index.count;
        }
        const positions = new Float32Array(vertexCount * 3);
        const normals = new Float32Array(vertexCount * 3);
        const fibrePath = geometries[0].hasAttribute("fibrePath") ? new Float32Array(vertexCount * 2) : null;
        const indexes = new Uint32Array(indexCount);
        let vertex = 0;
        let index = 0;
        for (const geo of geometries) {
          positions.set(geo.attributes.position.array, vertex * 3);
          normals.set(geo.attributes.normal.array, vertex * 3);
          if (fibrePath) fibrePath.set(geo.getAttribute("fibrePath").array, vertex * 2);
          for (const source of geo.index.array) indexes[index++] = source + vertex;
          vertex += geo.attributes.position.count;
          geo.dispose();
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
        if (fibrePath) geometry.setAttribute("fibrePath", new THREE.BufferAttribute(fibrePath, 2));
        geometry.setIndex(new THREE.BufferAttribute(indexes, 1));
        return geometry;
      }

      function finish() {
        const stats = { id: room.id, group, instances: 0, tubeRuns: 0, batches: 0 };
        if (hotspots.length) stats.hotspots = hotspots;
        if (effects.length) stats.effects = effects;
        if (fibreRuns.length) {
          stats.fibreRuns = fibreRuns;
          stats.fibreMaterials = [...fibreMaterials.values()];
        }
        for (const [geometry, byMaterial] of pieces) {
          for (const [material, matrices] of byMaterial) {
            const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
            matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
            mesh.instanceMatrix.needsUpdate = true;
            mesh.computeBoundingSphere();
            group.add(mesh);
            stats.instances += matrices.length;
            stats.batches++;
          }
        }
        for (const [material, geometries] of tubes) {
          group.add(new THREE.Mesh(mergeTubes(geometries), material));
          stats.tubeRuns += geometries.length;
          stats.batches++;
        }
        sets.push(stats);
      }

      return {
        group, panel, link, wire, finish, place: put,
        hotspot: (spot) => hotspots.push({ ...spot, position: new THREE.Vector3(...spot.position) }),
        effect: (animation) => effects.push(animation),
        block: (material, position, size, rotation) => put(box, material, position, size, rotation),
        round: (material, position, size, rotation) => put(cylinder, material, position, size, rotation),
        disk: (material, position, size, rotation) => put(disk, material, position, size, rotation),
        ball: (material, position, size, rotation) => put(sphere, material, position, size, rotation)
      };
    }

    function tabletop(bay, u, y, w, width, depth) {
      bay.block(graphite, [u, y, w], [width, .085, depth]);
      bay.block(heavy, [u, y - .06, w + .022], [width - .025, .09, depth - .045]);
      for (const side of [-1, 1]) {
        bay.block(metal, [u + side * (width / 2 - .24), y / 2, w], [.09, y, depth - .17]);
        bay.block(heavy, [u + side * (width / 2 - .24), .035, w], [.15, .06, depth - .08]);
      }
    }

    function buildIt(bay, room) {
      if (room.rearExtent > 3.3) {
        bay.group.scale.x = .90;
        bay.group.position.z -= .70;
      }
      const frame = solid(0x262724, .45, .54);
      const returnEdge = solid(0x3b3e38, .38, .6);
      const casework = solid(0x161a17, .66, .32);
      const moduleFaces = [0x252a26, 0x343632, 0x2a2b26, 0x1c221f].map(color => solid(color, .52, .5));
      const rubber = solid(0x080a08, .91, .02);
      const socket = solid(0x57594e, .52, .45);
      const fiber = [0xafbf68, 0xc3cf79, 0x829a58, 0xadb858, 0x687e43].map(color => lamp(color, .14));
      const status = [lamp(0xaccc7e, 1.3), lamp(0xd6dfb8, 1.05), lamp(0xc4a570, .8)];
      const diffuser = lamp(0xe4d5ac, 2.4);
      const shapes = new Map();

      function easedMetal(material, position, size, radius = .008) {
        const key = size.join() + "/" + radius;
        let geometry = shapes.get(key);
        if (!geometry) {
          geometry = new THREE.BoxGeometry(2, 2, 2, 4, 4, 4);
          const vertices = geometry.getAttribute("position");
          const normals = geometry.getAttribute("normal");
          const corner = new THREE.Vector3();
          const core = new THREE.Vector3();
          const direction = new THREE.Vector3();
          const halfSize = size.map(dimension => dimension * .5);
          const actualRadius = Math.min(radius, ...halfSize.map(dimension => dimension * .42));
          const inset = halfSize.map(dimension => dimension - actualRadius);
          for (let i = 0; i < vertices.count; i++) {
            corner.fromBufferAttribute(vertices, i);
            for (let axis = 0; axis < 3; axis++) {
              const unit = corner.getComponent(axis);
              const coordinate = unit === 0 ? 0 : Math.sign(unit) * (Math.abs(unit) === 1 ? halfSize[axis] : inset[axis]);
              corner.setComponent(axis, coordinate);
              core.setComponent(axis, THREE.MathUtils.clamp(coordinate, -inset[axis], inset[axis]));
            }
            direction.subVectors(corner, core).normalize();
            corner.copy(core).addScaledVector(direction, actualRadius);
            vertices.setXYZ(i, corner.x, corner.y, corner.z);
            normals.setXYZ(i, direction.x, direction.y, direction.z);
          }
          shapes.set(key, geometry);
        }
        bay.place(geometry, material, position, [1, 1, 1]);
      }

      function textureOf(width, height, paint) {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        paint(canvas.getContext("2d"), width, height);
        const texture = new THREE.CanvasTexture(canvas);
        texture.anisotropy = 4;
        return texture;
      }

      const metalGrain = textureOf(192, 144, (ctx, w, h) => {
        ctx.fillStyle = "#cacaca";
        ctx.fillRect(0, 0, w, h);
        for (let line = 0; line < 420; line++) {
          const level = 183 + (line * 71 % 47);
          const position = (line * 131 % 382) / 382;
          ctx.fillStyle = "rgba(" + level + "," + level + "," + level + ",.22)";
          ctx.fillRect(position * w, line * 73 % h, 7 + (line * 13 % 91), 1);
        }
      });
      metalGrain.colorSpace = THREE.SRGBColorSpace;
      frame.map = returnEdge.map = metalGrain;

      const perforation = textureOf(512, 1024, (ctx, w, h) => {
        const tile = document.createElement("canvas");
        tile.width = 16;
        tile.height = 14;
        const dot = tile.getContext("2d");
        dot.fillStyle = "#fff";
        dot.fillRect(0, 0, 16, 14);
        dot.fillStyle = "#080808";
        for (const [x, y] of [[2.5, 3.5], [10.5, 3.5], [6.5, 10.5], [14.5, 10.5]]) {
          dot.beginPath();
          dot.arc(x, y, 2.8, 0, Math.PI * 2);
          dot.fill();
        }
        ctx.fillStyle = ctx.createPattern(tile, "repeat");
        ctx.fillRect(0, 0, w, h);
      });
      const meshDoor = new THREE.MeshStandardMaterial({
        color: 0x202420, metalness: .38, roughness: .71, alphaMap: perforation,
        alphaTest: .11, opacity: .62, transparent: true, depthWrite: false
      });
      const pitch = 1.25;
      const first = -2.30;
      const lastAllowed = (room.rearExtent ?? 3.3) - .63;
      const units = Array.from({ length: Math.floor((lastAllowed - first) / pitch) + 1 }, (_, index) => first + index * pitch);
      const midpoint = (first + units.at(-1)) * .5;
      const runWidth = units.length * pitch;
      const patchRows = [2, 6, 10, 14];
      const deck = 4.27;
      const front = 4.12;
      units.forEach((u, unit) => {
        const open = unit === 0;
        easedMetal(casework, [u, 1.39, 4.9], [1.17, 2.58, .66]);
        easedMetal(frame, [u, .174, 4.66], [1.244, .278, 1.13], .018);
        easedMetal(frame, [u, 2.658, 4.66], [1.244, .122, 1.15], .014);
        bay.block(rubber, [u, .073, front + .06], [1.16, .059, .107]);
        for (const side of [-1, 1]) {
          easedMetal(casework, [u + side * .574, 1.427, 4.67], [.098, 2.45, 1.11]);
          easedMetal(returnEdge, [u + side * .516, 1.427, front + .017], [.072, 2.44, .059]);
          bay.block(rubber, [u + side * .557, 1.42, front - .009], [.016, 2.35, .018]);
          for (let railSlot = 0; railSlot < 31; railSlot++) {
            bay.block(rubber, [u + side * .474, .35 + railSlot * .072, deck + .023], [.015, .02, .016]);
          }
        }

        easedMetal(frame, [u, 2.58, front - .016], [1.024, .106, .082]);
        const tag = labelPlate("R" + String(unit + 1).padStart(2, "0"), open ? "FIBRE PATCH" : "NETWORK", "#a9b19f");
        bay.panel(tag, u - .398, 2.579, front - .061, .156, .041);
        bay.block(status[0], [u + .435, 2.579, front - .059], [.009, .008, .008]);

        if (!open) {
          bay.panel(meshDoor, u, 1.425, front + .018, .986, 2.235);
          for (const side of [-1, 1]) {
            bay.block(frame, [u + side * .481, 1.425, front + .005], [.031, 2.188, .023]);
          }
          for (const height of [.315, 2.535]) {
            easedMetal(frame, [u, height, front], [1.038, .044, .055]);
          }
          for (const y of [.48, 1.43, 2.36]) {
            easedMetal(frame, [u - .533, y, front - .04], [.062, .088, .037], .006);
            bay.round(returnEdge, [u - .548, y + .005, front - .067], [.015, .099, .015]);
          }
          const latch = u + .465;
          easedMetal(rubber, [latch, 1.411, front - .028], [.072, .19, .026]);
          easedMetal(returnEdge, [latch, 1.434, front - .078], [.027, .174, .028]);
          for (const y of [1.353, 1.515]) {
            easedMetal(frame, [latch, y, front - .054], [.038, .028, .058]);
          }
          bay.disk(socket, [latch, 1.289, front - .044], [.01, .014, .01], [Math.PI / 2, 0, 0]);
          bay.block(rubber, [latch, 1.289, front - .053], [.004, .007, .007]);
        }

        for (let shelf = 0; shelf < 16; shelf++) {
          const y = .376 + shelf * .135;
          const patchPanel = open && patchRows.includes(shelf);
          const cooling = !patchPanel && (shelf + unit * 2) % 5 === 4;
          const blanking = !patchPanel && (shelf * 3 + unit) % 7 === 5;
          const facade = moduleFaces[(unit * 3 + shelf) % moduleFaces.length];
          bay.block(facade, [u, y, deck + .069], [.98, .112, .145]);
          bay.block(rubber, [u, y - .055, deck - .011], [.972, .012, .023]);
          for (const side of [-1, 1]) {
            bay.block(frame, [u + side * .467, y, deck - .013], [.049, .082, .035]);
            bay.disk(socket, [u + side * .477, y - .022, deck - .033], [.007, .007, .007], [Math.PI / 2, 0, 0]);
          }
          if (cooling) {
            bay.block(rubber, [u, y, deck - .011], [.84, .081, .023]);
            for (let slot = 0; slot < 4; slot++) {
              bay.block(frame, [u, y - .029 + slot * .019, deck - .025], [.834, .004, .012]);
            }
          }
          if (blanking || cooling) continue;
          const portCount = patchPanel ? 14 : 12;
          for (let port = 0; port < portCount; port++) {
            const x = u + (patchPanel ? .362 - port * .051 : -.374 + port * .062);
            if (patchPanel) {
              bay.block(socket, [x, y - .006, deck - .015], [.036, .036, .026]);
              bay.block(rubber, [x, y - .006, deck - .03], [.027, .023, .013]);
            } else {
              const pair = shelf % 3 !== 1;
              bay.block(rubber, [x, y + (pair ? .017 : 0), deck - .011], [.042, pair ? .014 : .034, .018]);
              if (pair) bay.block(rubber, [x, y - .012, deck - .011], [.042, .013, .018]);
            }
            const index = unit * 71 + shelf * 13 + port * 17;
            if (index % 11 < (patchPanel ? 7 : shelf % 4 === 0 ? 7 : 3)) {
              bay.block(status[index % 13 < 8 ? 0 : index % 13 < 12 ? 1 : 2], [x + .011, y + (patchPanel ? .028 : -.038), deck - .025], [.007, .005, .006]);
            }
            if (!patchPanel) continue;

            const jacket = fiber[(port + shelf) % fiber.length];
            const spread = port / (portCount - 1);
            const turn = u - .496 + spread * .076;
            const skin = deck - .272 + spread * .069;
            const sag = .164 - spread * .088;
            bay.block(frame, [x, y - .006, deck - .063], [.023, .023, .074]);
            bay.block(jacket, [x, y - .006, deck - .108], [.014, .016, .032]);
            bay.wire(jacket, [
              [x, y - .006, deck - .124], [x - .008, y - sag * .34, skin + .039],
              [x - .051 + spread * .02, y - sag * .88, skin + .013],
              [turn + .084 - spread * .048, y - sag, skin],
              [turn + .014, y - sag * .65, skin + .009],
              [turn, y + .005, skin + .026],
              [turn - .005, Math.min(y + .238, 2.565), deck - .159 + spread * .054]
            ], .0037, 40, 6, [x + .011, y + .028, deck - .031]);
          }
        }

        if (open) {
          const guide = u - .464;
          bay.block(rubber, [guide, 1.454, deck - .055], [.092, 2.25, .041]);
          for (let run = 0; run < 12; run++) {
            const line = guide - .044 + run * .0079;
            const depth = deck - .157 + (run % 4) * .014;
            bay.wire(fiber[run % fiber.length], [
              [line + .013, .374, deck + .034], [line, .544, depth],
              [line - .006, 1.112, depth - .015], [line + .003, 1.64, depth],
              [line - .002, 2.18, depth - .005], [line + .003, 2.48, depth + .016],
              [line + .049 + run * .001, 2.578, deck + .055]
            ], .0041, 23, 6, null);
          }
          for (const y of [.491, .876, 1.417, 1.956, 2.498]) {
            easedMetal(frame, [guide, y, deck - .075], [.136, .047, .243], .007);
            easedMetal(rubber, [guide, y, deck - .201], [.118, .046, .019], .006);
            bay.block(returnEdge, [guide - .046, y + .007, deck - .213], [.017, .019, .008]);
          }
        }
      });
      for (const y of [2.89, 3.32]) {
        easedMetal(frame, [midpoint, y, front + .038], [runWidth, .049, .15], .007);
      }
      units.forEach((u, index) => {
        bay.block(rubber, [u, 3.102, front + .135], [1.248, .419, .17]);
        for (let louver = 0; louver < 9; louver++) {
          bay.block(frame, [u, 2.929 + louver * .043, front + .051], [1.212, .018, .063], [.24, 0, 0]);
        }
        bay.block(returnEdge, [u - .624, 3.102, front + .034], [.044, .434, .117]);
        if (index % 2 === 0) {
          bay.block(frame, [u + .113, 3.375, front - .141], [.289, .036, .127]);
          bay.block(rubber, [u + .113, 3.354, front - .141], [.222, .015, .077]);
          bay.block(diffuser, [u + .113, 3.347, front - .141], [.154, .008, .034]);
        }
      });
      bay.block(returnEdge, [units.at(-1) + .624, 3.102, front + .034], [.044, .434, .117]);
      bay.block(casework, [midpoint, 3.412, 4.40], [runWidth, .125, 1.012]);
      bay.block(casework, [midpoint, .034, 4.59], [runWidth, .059, 1.135]);
      bay.block(returnEdge, [midpoint, .025, 3.994], [runWidth, .024, .051]);
    }

    const builders = {
      av: window.buildAmbrosiaAv,
      it: buildIt,
      broadcast: window.buildAmbrosiaBroadcast,
      telecom: window.buildAmbrosiaTelecom
    };
    const kit = {
      THREE, solid, lamp, screenMaterial, labelPlate, tabletop,
      heavy, voidBlack, vents, brushed, trim, steel, wool, graphite, dim, ice
    };
    for (const room of world.rooms) {
      const build = builders[room.id];
      if (!build) continue;
      const bay = createBay(room);
      build(bay, room, kit);
      bay.finish();
    }
    return sets;
  }

  window.buildAmbrosiaSystems = buildAmbrosiaSystems;
})();
