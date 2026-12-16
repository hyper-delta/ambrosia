(() => {
  const glyphs = " .:-=+*#%@";
  const defaultColor = "#d4fc57";
  const backgroundColor = "#080a07";
  const textureCache = new Map();

  function tintPalette(color) {
    let hex = /^#[\da-f]{3}([\da-f]{3})?$/i.test(color) ? color.slice(1) : defaultColor.slice(1);
    if (hex.length === 3) hex = [...hex].map((channel) => channel.repeat(2)).join("");
    const tint = [0, 2, 4].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));

    return Array.from(glyphs, (_, index) => {
      const level = index / (glyphs.length - 1);
      const brightness = .31 + level * .69;
      const shine = Math.max(0, (level - .6) * .95);
      const rgb = tint.map((channel) => Math.round((channel + (255 - channel) * shine) * brightness));
      return "rgb(" + rgb.join(",") + ")";
    });
  }

  function readTexture(image) {
    const url = image.currentSrc || image.src;
    if (textureCache.has(url)) return textureCache.get(url);

    const address = new URL(url);
    const file = address.protocol === "data:" ? "" : address.pathname.split("/").pop();
    const packed = window.ambrosiaAsciiSources?.[file];
    let texture;
    if (packed) {
      texture = {
        width: packed.width,
        height: packed.height,
        values: Uint8Array.from(atob(packed.luminance), (character) => character.charCodeAt(0)),
      };
    } else {
      // Local files need a luminance packet because Chrome blocks image pixel readback on file://.
      const scale = Math.min(1, 272 / Math.max(image.naturalWidth, image.naturalHeight));
      const source = document.createElement("canvas");
      source.width = Math.max(1, Math.round(image.naturalWidth * scale));
      source.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const reader = source.getContext("2d", { willReadFrequently: true });
      if (!reader) return null;

      try {
        reader.drawImage(image, 0, 0, source.width, source.height);
        const pixels = reader.getImageData(0, 0, source.width, source.height).data;
        const values = new Uint8Array(source.width * source.height);
        for (let i = 0; i < values.length; i++) {
          const index = i * 4;
          values[i] = Math.round((pixels[index] * .2126 + pixels[index + 1] * .7152 + pixels[index + 2] * .0722) * pixels[index + 3] / 255);
        }
        texture = { width: source.width, height: source.height, values };
      } catch (error) {
        if (error.name !== "SecurityError") throw error;
        return null;
      }
    }

    textureCache.set(url, texture);
    return texture;
  }

  function alignment(value) {
    if (value === "left" || value === "top") return 0;
    if (value === "right" || value === "bottom") return 1;
    if (value?.endsWith("%")) return Math.max(0, Math.min(1, Number.parseFloat(value) / 100));
    return .5;
  }

  function cropToCover(image, width, height, position) {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const cropWidth = width / (scale * image.naturalWidth);
    const cropHeight = height / (scale * image.naturalHeight);
    const [horizontal, vertical] = position.split(/\s+/);
    return {
      x: (1 - cropWidth) * alignment(horizontal),
      y: (1 - cropHeight) * alignment(vertical),
      width: cropWidth,
      height: cropHeight,
    };
  }

  function sampleTexture({ width, height, values }, x, y) {
    const column = x * (width - 1);
    const row = y * (height - 1);
    const x0 = Math.floor(column);
    const y0 = Math.floor(row);
    const x1 = Math.min(x0 + 1, width - 1);
    const y1 = Math.min(y0 + 1, height - 1);
    const dx = column - x0;
    const dy = row - y0;
    const top = values[y0 * width + x0] * (1 - dx) + values[y0 * width + x1] * dx;
    const bottom = values[y1 * width + x0] * (1 - dx) + values[y1 * width + x1] * dx;
    return top * (1 - dy) + bottom * dy;
  }

  function sampleGrid(texture, crop, columns, rows) {
    const cells = new Uint8Array(columns * rows);
    const histogram = new Uint32Array(256);
    const stepX = crop.width / columns;
    const stepY = crop.height / rows;

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = crop.x + column * stepX;
        const y = crop.y + row * stepY;
        const a = sampleTexture(texture, x + stepX * .23, y + stepY * .23);
        const b = sampleTexture(texture, x + stepX * .77, y + stepY * .23);
        const c = sampleTexture(texture, x + stepX * .23, y + stepY * .77);
        const d = sampleTexture(texture, x + stepX * .77, y + stepY * .77);
        const peak = Math.max(a, b, c, d);
        const luminance = Math.round((a + b + c + d + peak * .7) / 4.7);
        cells[row * columns + column] = luminance;
        histogram[luminance]++;
      }
    }

    // Favor useful tonal range even when most of the photograph is dark negative space.
    let peak = 255;
    let highlights = histogram[peak];
    while (peak > 85 && highlights < cells.length * .017) {
      peak--;
      highlights += histogram[peak];
    }
    return { cells, peak };
  }

  window.createAsciiField = function createAsciiField(canvas) {
    const context = canvas.getContext("2d", { alpha: false });
    let image;
    let tint = defaultColor;
    let renderedKey;

    function redraw() {
      if (!context || !image?.complete || !image.naturalWidth) return false;

      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return false;

      const density = Math.min(window.devicePixelRatio || 1, 2);
      const position = getComputedStyle(image).objectPosition || "50% 50%";
      const key = [image.currentSrc || image.src, tint, position, width, height, density].join("|");
      if (key === renderedKey) return true;

      const texture = readTexture(image);
      if (!texture) return false;

      const size = Math.max(5, Math.min(8.4, width / 148));
      const columns = Math.max(1, Math.round(width / size));
      const rows = Math.max(1, Math.round(height / (size * 1.65)));
      const letterWidth = width / columns;
      const letterHeight = height / rows;
      const palette = tintPalette(tint);
      const crop = cropToCover(image, width, height, position);
      const { cells, peak } = sampleGrid(texture, crop, columns, rows);

      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      context.setTransform(density, 0, 0, density, 0, 0);
      context.fillStyle = backgroundColor;
      context.fillRect(0, 0, width + 1, height + 1);
      context.textBaseline = "middle";
      context.textAlign = "center";
      context.font = String(Math.min(letterWidth * 1.58, letterHeight * 1.05)) + "px Consolas, 'Liberation Mono', monospace";

      for (let row = 0; row < rows; row++) {
        let currentLevel = -1;
        for (let column = 0; column < columns; column++) {
          const value = cells[row * columns + column];
          const normalized = Math.max(0, Math.min(1, (value - 9) / (peak - 9)));
          const level = Math.round(normalized ** .81 * (glyphs.length - 1));
          if (level === 0) continue;

          if (level !== currentLevel) {
            context.fillStyle = palette[level];
            currentLevel = level;
          }
          context.fillText(glyphs[level], (column + .5) * letterWidth, (row + .5) * letterHeight);
        }
      }

      renderedKey = key;
      return true;
    }

    if (context && typeof ResizeObserver === "function") new ResizeObserver(redraw).observe(canvas);

    return {
      render(source, color = defaultColor) {
        if (source !== image) {
          image?.removeEventListener("load", redraw);
          source?.addEventListener("load", redraw);
          image = source;
        }
        tint = color;
        return redraw();
      },
      redraw,
    };
  };
})();
