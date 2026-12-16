window.createAmbrosiaPointerArt = (canvas) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const size = 144;
  const origin = size / 2;
  const pi = Math.PI;
  const tau = 2 * pi;
  const pearl = "#fff4d9";
  const blueGlass = "#afc7d1";
  const shadow = "#101719";
  const neutral = "#d8c092";
  const profiles = {
    default: { radius: 10, width: 1, height: 1, rotation: -.30, arc: .69, metal: 0, glass: 0 },
    action: { radius: 10.5, width: 1.03, height: .97, rotation: -.54, arc: .56, metal: .66, glass: .09 },
    portal: { radius: 16.5, width: 1, height: .95, rotation: -.32, arc: .93, metal: .87, glass: .23 },
    view: { radius: 16, width: 1.06, height: .93, rotation: -.45, arc: 1.03, metal: .85, glass: .45 },
    drag: { radius: 14, width: 1.24, height: .67, rotation: 0, arc: .81, metal: .96, glass: .71 },
    signal: { radius: 13, width: 1.02, height: .98, rotation: -.12, arc: 1.37, metal: 1, glass: .82 },
  };

  let ratio = 0;
  const mix = (from, to, amount) => from + (to - from) * amount;

  function resize() {
    const next = Math.min(devicePixelRatio || 1, 2.5);
    if (ratio === next) return;
    ratio = next;
    canvas.width = Math.round(size * ratio);
    canvas.height = Math.round(size * ratio);
    ctx.setTransform(canvas.width / size, 0, 0, canvas.height / size, 0, 0);
  }

  function clear() {
    ctx.clearRect(0, 0, size, size);
  }

  function rimPath(a, b, rotation, start, span) {
    ctx.beginPath();
    ctx.ellipse(0, 0, a, b, rotation, start, start + span);
  }

  function stroke(color, opacity, thickness) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = opacity;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }

  function drawRefraction(a, b, rotation, amount, tone) {
    if (amount < .02) return;

    const coating = ctx.createRadialGradient(-1.5, -2, 5, 0, 0, Math.max(a, b) + 1);
    coating.addColorStop(0, "transparent");
    coating.addColorStop(.60, "#f1e5ca00");
    coating.addColorStop(.87, "#f1e5ca10");
    coating.addColorStop(1, "#a0bcc320");
    rimPath(a - .6, b - .6, rotation, 0, tau);
    ctx.fillStyle = coating;
    ctx.globalAlpha = amount;
    ctx.fill();

    // Reflections sit just inside the metal. Both edges move with the glass profile.
    rimPath(Math.max(5.6, a - 2.7), Math.max(5.6, b - 2.7), rotation, -2.93, .81);
    stroke(blueGlass, amount * .83, .76);
    rimPath(Math.max(5.6, a - 2.1), Math.max(5.6, b - 2.1), rotation, .36, .91);
    stroke(tone, amount * .83, .8);
  }

  function drawBezel(a, b, rotation, arc, amount, bloom) {
    if (amount < .02) return;
    const metal = ctx.createLinearGradient(-a * .72, -b, a * .82, b);
    metal.addColorStop(0, "#9d8161");
    metal.addColorStop(.22, "#f7e9d1");
    metal.addColorStop(.47, "#dfcbab");
    metal.addColorStop(.67, "#758480");
    metal.addColorStop(.84, "#e9d5aa");
    metal.addColorStop(1, "#fff3d4");

    rimPath(a, b, rotation, -pi / 2 - arc * .76, arc * 1.62);
    stroke(shadow, amount * .84, 3);
    stroke(metal, amount, 1.12 + bloom * .23);
    rimPath(a + 2.1, b + 2.1, rotation, -pi / 2 - arc * .50, arc * .69);
    stroke(pearl, amount * (.30 + bloom * .26), .75);

    rimPath(a, b, rotation, pi / 2 - arc * .59, arc * 1.11);
    stroke(shadow, amount * .72, 2.85);
    stroke(metal, amount * .85, 1.08);
    rimPath(a + 1.95, b + 1.95, rotation, pi / 2 - arc * .19, arc * .47);
    stroke(blueGlass, amount * .42, .72);
  }

  function drawGlint(angle, charge, tone, intensity) {
    const amount = charge * intensity;
    if (amount < .04) return;
    ctx.save();
    ctx.translate(origin, origin);
    ctx.rotate(angle);

    const sheen = ctx.createLinearGradient(-18, 0, -4, 0);
    sheen.addColorStop(0, "#ffffff00");
    sheen.addColorStop(.53, tone);
    sheen.addColorStop(1, pearl);
    ctx.beginPath();
    ctx.moveTo(-16, .7);
    ctx.bezierCurveTo(-12.5, .4, -8.5, -1.8, -5, -.35);
    stroke(sheen, amount * .76, 1.1);
    ctx.restore();
  }

  function drawEcho(phase, rotation, a, b, tone, strength) {
    if (phase <= 0 || phase >= 1) return;
    const progress = 1 - (1 - phase) ** 3;
    const alpha = (1 - phase) ** 2 * strength;
    const reach = 4 + 13 * progress;
    rimPath(a + reach, b + reach * .83, rotation, -2.53 + progress * .36, .73 - phase * .28);
    stroke(tone, alpha * .46, 2.45 - phase);
    stroke(pearl, alpha * .79, .78);
    rimPath(a + reach, b + reach * .83, rotation, .61 + progress * .36, .73 - phase * .28);
    stroke(tone, alpha * .69, .91);
  }

  function draw({ mode, previousMode = mode, transition = 1, charge = 0, angle = 0,
    press = 0, echo = 1, lock = 0, tone = neutral, driftX = 0, driftY = 0 }) {
    if (!ratio) resize();
    clear();

    const from = profiles[previousMode] || profiles.default;
    const target = profiles[mode] || profiles.default;
    const amount = mix(from.metal, target.metal, transition);
    const glass = mix(from.glass, target.glass, transition);
    const radius = mix(from.radius, target.radius, transition) - 2.8 * press;
    const a = radius * mix(from.width, target.width, transition) + charge * glass * .85;
    const b = radius * mix(from.height, target.height, transition);
    const tilt = mix(from.rotation, target.rotation, transition) + Math.sin(angle) * charge * glass * .26;
    const arc = mix(from.arc, target.arc, transition);
    const shift = Math.min(.8, glass) * (1 - .48 * press);
    const driftScale = Math.min(1, 2 / (Math.hypot(driftX, driftY) || 1)) * shift;

    drawGlint(angle, charge, tone, (1 - amount) * .50);
    if (amount < .02 && (echo <= 0 || echo >= 1)) return;

    ctx.save();
    ctx.translate(origin + driftX * driftScale, origin + driftY * driftScale);
    ctx.lineCap = "round";
    drawRefraction(a, b, tilt, glass, tone);
    drawBezel(a, b, tilt, arc, amount, lock);
    if (lock > .025) {
      rimPath(a + 2.6, b + 2.6, tilt, -1.06 - lock * .22, .27 + lock * .52);
      stroke(tone, lock * .28, 3.3);
      stroke(pearl, lock * .94, .86);
    }
    drawEcho(echo, tilt, a, b, tone, Math.max(.44, amount));
    ctx.restore();
  }

  return { resize, clear, draw };
};
