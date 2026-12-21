(() => {
  const outline = [
    [-.679, -.069], [-.587, -.124], [-.309, -.157], [-.014, -.201],
    [.288, -.257], [.553, -.265], [.668, -.213], [.679, -.167],
    [.679, .173], [.59, .253], [.334, .252], [.078, .206],
    [-.204, .15], [-.488, .107], [-.659, .081], [-.679, .048],
  ];

  function trace(path, points) {
    path.moveTo(...points[0]);
    for (const [x, y] of points.slice(1)) path.lineTo(x, y);
    path.closePath();
    return path;
  }

  function brushedFinish(THREE) {
    const width = 32;
    const height = 128;
    const pixels = new Uint8Array(width * height * 4);
    let seed = 31;
    const noise = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let y = 0; y < height; y++) {
      const grain = 147 + noise() * 80;
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        pixels[index] = pixels[index + 1] = pixels[index + 2] = grain + noise() * 24;
        pixels[index + 3] = 255;
      }
    }
    const texture = new THREE.DataTexture(pixels, width, height);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 1.65);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }

  window.createAmbrosiaSculptureModuleKit = function createAmbrosiaSculptureModuleKit(THREE) {
    const satin = new THREE.MeshPhysicalMaterial({
      color: 0x999286, metalness: .71, roughness: .49, roughnessMap: brushedFinish(THREE),
      clearcoat: .3, clearcoatRoughness: .35,
    });
    const baseMetal = new THREE.MeshStandardMaterial({ color: 0x3e4a49, metalness: .65, roughness: .42 });
    const polished = new THREE.MeshStandardMaterial({ color: 0x97947e, metalness: .74, roughness: .27 });
    const graphite = new THREE.MeshStandardMaterial({ color: 0x121b1b, metalness: .24, roughness: .49 });
    const hardware = new THREE.MeshStandardMaterial({ color: 0xb2a287, metalness: .58, roughness: .38 });
    const accent = new THREE.MeshStandardMaterial({
      color: 0xe8d39b, emissive: 0xe8d39b, emissiveIntensity: .78, metalness: .27, roughness: .25,
    });

    function shell(size, start, depth, bevel, holes = []) {
      const shape = trace(new THREE.Shape(), outline.map(([x, y]) => [x * size, y * size]));
      shape.holes.push(...holes);
      const geometry = new THREE.ExtrudeGeometry(shape, {
        steps: 1, depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2,
      });
      geometry.translate(0, 0, start);
      return geometry;
    }

    function box(size, position, angle = 0) {
      const geometry = new THREE.BoxGeometry(...size);
      if (angle) geometry.rotateZ(angle);
      geometry.translate(...position);
      return geometry;
    }

    function fastener(x, y) {
      const geometry = new THREE.CylinderGeometry(.022, .026, .013, 14);
      geometry.rotateX(Math.PI / 2);
      geometry.translate(x, y, .142);
      return geometry;
    }

    function combine(geometries) {
      const attributes = { position: [], normal: [], uv: [] };
      for (const geometry of geometries) {
        const source = geometry.index ? geometry.toNonIndexed() : geometry;
        for (const [name, values] of Object.entries(attributes)) {
          for (const value of source.attributes[name].array) values.push(value);
        }
        if (source !== geometry) source.dispose();
        geometry.dispose();
      }
      const merged = new THREE.BufferGeometry();
      for (const [name, values] of Object.entries(attributes)) {
        merged.setAttribute(name, new THREE.Float32BufferAttribute(values, name === "uv" ? 2 : 3));
      }
      return merged;
    }

    const ventHoles = Array.from({ length: 7 }, (_, index) => {
      const x = .309 - index * .074;
      const halfLength = .087 - index * .004;
      return trace(new THREE.Path(), [
        [x - .017, -halfLength + .013], [x - .014, halfLength - .013],
        [x + .001, halfLength], [x + .024, halfLength - .004],
        [x + .019, -halfLength + .009], [x + .004, -halfLength],
      ]);
    });

    const metalRail = combine([
      shell(.997, -.078, .014, .009),
      box([.264, .037, .031], [.385, .237, -.011], .05),
      box([.15, .033, .037], [.584, .211, -.007], -.72),
      box([.029, .235, .048], [.659, -.012, -.096]),
    ]);
    const mount = combine([
      shell(.965, -.057, .115, .007),
      box([.098, .075, .048], [.574, -.087, .117]),
      box([.255, .006, .014], [.401, .26, -.003]),
      box([.026, .244, .027], [.681, -.015, -.089]),
      box([.21, .004, .018], [.406, -.267, -.074]),
    ]);
    const indicators = [
      [[.043, .012, .011], [.573, -.077, .144]],
      [[.092, .007, .006], [.451, .263, -.003]],
      [[.006, .055, .008], [.696, .035, -.081]],
    ];
    const trim = combine([
      fastener(-.513, -.037), fastener(.53, .137), fastener(.377, -.151),
      box([.18, .008, .009], [.423, -.177, .137], -.1),
      box([.103, .014, .008], [-.407, .054, .137], .12),
    ]);

    const parts = [
      [shell(1, -.128, .061, .017), baseMetal],
      [mount, graphite],
      [metalRail, polished],
      [shell(.966, .055, .066, .013, ventHoles), satin],
      [trim, hardware],
    ];
    const uniqueIndicators = Array.from({ length: 12 }, (_, index) => combine([
      ...indicators.map(([size, position]) => box(size, position)),
      ...Array.from({ length: 4 }, (_, bit) => box(
        [.012, ((index + 1) & (1 << bit)) ? .023 : .009, .007],
        [.544 + bit * .02, -.102, .144],
      )),
    ]));

    function makePart(index) {
      const part = new THREE.Group();
      for (const [geometry, material] of parts) {
        part.add(new THREE.Mesh(geometry, material));
      }
      part.add(new THREE.Mesh(uniqueIndicators[index % uniqueIndicators.length], accent));
      return part;
    }

    return { makePart, accent };
  };
})();
