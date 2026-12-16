window.createAmbrosiaMaterials = async function createAmbrosiaMaterials(THREE, anisotropy, lightweight) {
  const source = window.AmbrosiaPbrMaps;
  if (!source) return {};

  async function readMap(url, labelledColor, repeat) {
    const image = new Image();
    image.src = url;
    await image.decode();
    const texture = new THREE.Texture(image);
    texture.colorSpace = labelledColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat, repeat);
    texture.anisotropy = Math.min(anisotropy, lightweight ? 2 : 8);
    texture.needsUpdate = true;
    return texture;
  }

  async function readSet(name, repeat) {
    const urls = source[name];
    const [albedo, normal, surface] = await Promise.all([
      readMap(urls.albedo, true, repeat),
      readMap(urls.normal, false, repeat),
      readMap(urls.surface, false, repeat),
    ]);
    return { map: albedo, normalMap: normal, roughnessMap: surface, aoMap: surface };
  }

  function brushedSteel() {
    const width = 256;
    const height = 512;
    const grain = new Uint8Array(width * height * 4);
    let seed = 4019;
    const random = () => {
      seed = Math.imul(seed, 1664525) + 1013904223 | 0;
      return (seed >>> 0) / 4294967296;
    };
    for (let y = 0; y < height; y++) {
      const row = random();
      const streak = row > .91 ? -17 * row : 0;
      const amplitude = Math.sin(y * .102) * 4 + Math.sin(y * .017) * 3;
      for (let x = 0; x < width; x++) {
        const pixel = (y * width + x) * 4;
        const value = Math.round(198 + streak + amplitude + 15 * row + 9 * (random() - .5));
        grain[pixel] = value;
        grain[pixel + 1] = value;
        grain[pixel + 2] = value;
        grain[pixel + 3] = 255;
      }
    }
    const texture = new THREE.DataTexture(grain, width, height);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return new THREE.MeshPhysicalMaterial({
      color: 0x323536,
      metalness: .72,
      roughness: .61,
      roughnessMap: texture,
      anisotropy: lightweight ? 0 : .32,
      anisotropyRotation: Math.PI / 2,
      envMapIntensity: .55,
    });
  }

  const [rock, concrete] = await Promise.allSettled([readSet("basalt", 1), readSet("floor", 1.7)]);
  const materials = { metal: brushedSteel() };
  if (rock.status === "fulfilled") {
    materials.basalt = new THREE.MeshStandardMaterial({
      ...rock.value,
      color: 0x6d7776,
      roughness: .96,
      metalness: .02,
      aoMapIntensity: .8,
      normalScale: new THREE.Vector2(.78, .78),
      envMapIntensity: .62,
    });
  }
  if (concrete.status === "fulfilled") {
    materials.floor = new THREE.MeshStandardMaterial({
      ...concrete.value,
      color: 0x536963,
      roughness: .54,
      metalness: .13,
      aoMapIntensity: .42,
      normalScale: new THREE.Vector2(.19, .19),
      envMapIntensity: .66,
    });
  }
  return materials;
};
