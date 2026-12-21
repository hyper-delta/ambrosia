(() => {
  function makeStudioEnvironment(THREE) {
    const width = 256;
    const height = 128;
    const pixels = new Uint16Array(width * height * 4);
    const up = new THREE.Vector3(0, 1, 0);
    const direction = new THREE.Vector3();

    function softbox(position, halfWidth, halfHeight, strength, color) {
      const forward = new THREE.Vector3(...position).normalize();
      const right = new THREE.Vector3().crossVectors(up, forward).normalize();
      const vertical = new THREE.Vector3().crossVectors(forward, right);
      return { forward, right, vertical, halfWidth, halfHeight, strength, color };
    }

    // Broad panels give the metal something to reflect, even when a face turns away from the key.
    const panels = [
      softbox([-3.3, 4.6, 4.4], .52, .22, 6.6, [1, .87, .68]),
      softbox([3.9, 1.3, -2.5], .19, .61, 5.4, [.47, .92, 1]),
      softbox([.7, 4.4, -1.3], .64, .15, 3.2, [.83, .94, 1]),
      softbox([1.2, -.45, 4.5], .56, .55, .7, [.88, .95, 1]),
      softbox([-1.3, -3.5, 1.9], .54, .27, .6, [1, .86, .67]),
    ];

    function edge(distance) {
      const t = THREE.MathUtils.clamp((1.18 - distance) / .28, 0, 1);
      return t * t * (3 - 2 * t);
    }

    const half = THREE.DataUtils.toHalfFloat;
    for (let y = 0; y < height; y++) {
      const latitude = ((y + .5) / height - .5) * Math.PI;
      const horizontal = Math.cos(latitude);
      const vertical = Math.sin(latitude);
      for (let x = 0; x < width; x++) {
        const longitude = ((x + .5) / width - .5) * Math.PI * 2;
        direction.set(horizontal * Math.cos(longitude), vertical, horizontal * Math.sin(longitude));
        let r = .028;
        let g = .035;
        let b = .037;
        for (const panel of panels) {
          const facing = direction.dot(panel.forward);
          if (facing <= 0) continue;
          const u = Math.abs(direction.dot(panel.right)) / (facing * panel.halfWidth);
          const v = Math.abs(direction.dot(panel.vertical)) / (facing * panel.halfHeight);
          const light = edge(Math.max(u, v)) * panel.strength;
          r += panel.color[0] * light;
          g += panel.color[1] * light;
          b += panel.color[2] * light;
        }

        const index = (y * width + x) * 4;
        pixels[index] = half(r);
        pixels[index + 1] = half(g);
        pixels[index + 2] = half(b);
        pixels[index + 3] = half(1);
      }
    }

    const texture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.LinearSRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }

  window.createAmbrosiaSculptureStage = function createAmbrosiaSculptureStage(THREE, renderer) {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(39, 1, .1, 32);
    const focus = new THREE.Vector3(0, .035, 0);
    const tint = new THREE.Color();
    const cool = new THREE.Color(0x9be3eb);
    const vertical = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.26;

    // Three.js prefilters this texture into a PMREM on first use, keeping the softboxes out of frame.
    scene.environment = makeStudioEnvironment(THREE);
    scene.environmentIntensity = .86;
    scene.add(new THREE.HemisphereLight(0xc8d7da, 0x594638, .40));

    const key = new THREE.DirectionalLight(0xffe7cc, 2.1);
    key.position.set(-3.3, 4.6, 4.4);
    const rim = new THREE.DirectionalLight(cool, 1.85);
    rim.position.set(3.9, 1.3, -2.5);
    const fill = new THREE.DirectionalLight(0xcedcf2, .52);
    fill.position.set(2.6, -.65, 4.5);
    scene.add(key, rim, fill);

    function aim(pose, spread) {
      const { yaw, pitch, roll, framing, tint: channels } = pose;
      const amount = THREE.MathUtils.clamp(spread, 0, 1);
      const heightFraming = 3.97 / (.88 * vertical * 2);
      const widthFraming = 4.28 / (.86 * vertical * 2 * camera.aspect);
      const distance = Math.max(6.55, heightFraming, widthFraming)
        * THREE.MathUtils.lerp(framing, 1.28, amount);
      const elevation = Math.cos(pitch);
      camera.position.set(-Math.sin(yaw) * elevation, Math.sin(pitch), Math.cos(yaw) * elevation);
      camera.position.multiplyScalar(distance).add(focus);
      camera.lookAt(focus);
      camera.rotateZ(-roll);

      tint.setRGB(channels[0] / 255, channels[1] / 255, channels[2] / 255, THREE.SRGBColorSpace);
      rim.color.copy(cool).lerp(tint, .22);
      rim.intensity = 1.85 + .67 * amount;
      key.intensity = 2.10 - .35 * amount;
    }

    return { scene, camera, aim };
  };
})();
