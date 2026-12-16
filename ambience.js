{
  const toggle = document.querySelector("[data-ambience-toggle]");
  const journey = document.querySelector(".journey");
  const SoundContext = window.AudioContext || window.webkitAudioContext;

  if (toggle) toggle.hidden = true;
  if (toggle && journey && SoundContext) enableAmbience(toggle, journey, SoundContext);
}

function enableAmbience(toggle, journey, SoundContext) {
  const label = toggle.querySelector("[data-ambience-label]");
  if (!label) return;

  // Open fifths and restrained filter changes keep the sound in the background.
  const chapters = [
    { root: 82.41, filter: 460, air: .061 },
    { root: 92.50, filter: 640, air: .057 },
    { root: 73.42, filter: 510, air: .064 },
    { root: 98.00, filter: 790, air: .050 },
    { root: 87.31, filter: 570, air: .059 },
  ];
  let chapter = chapters[0];
  let audio;
  let active = false;
  let activation = 0;
  let fadeTimer;

  function updateToggle(enabled) {
    active = enabled;
    toggle.setAttribute("aria-pressed", String(enabled));
    label.textContent = enabled ? "Sound on" : "Sound off";
  }

  function buildAudio() {
    const context = new SoundContext();
    const output = context.createGain();
    output.gain.value = 0;
    output.connect(context.destination);

    const tone = context.createGain();
    tone.gain.value = .76;
    tone.connect(output);
    const voices = [
      { ratio: 1, level: .047 },
      { ratio: 1.5, level: .023 },
      { ratio: 2, level: .012 },
    ].map(({ ratio, level }) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = chapter.root * ratio;
      gain.gain.value = level;
      oscillator.connect(gain).connect(tone);
      oscillator.start();
      return { frequency: oscillator.frequency, ratio };
    });

    const sway = context.createOscillator();
    const swayDepth = context.createGain();
    sway.frequency.value = .085;
    swayDepth.gain.value = .09;
    sway.connect(swayDepth).connect(tone.gain);
    sway.start();

    const noiseBuffer = context.createBuffer(1, context.sampleRate * 6, context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    let previous = 0;
    for (let frame = 0; frame < samples.length; frame++) {
      const white = Math.random() * 2 - 1;
      previous = previous * .989 + white * .095;
      samples[frame] = previous * .6 + white * .065;
    }
    const overlap = Math.round(context.sampleRate * .035);
    for (let frame = 0; frame < overlap; frame++) {
      const tail = samples.length - overlap + frame;
      const blend = frame / overlap;
      samples[tail] = samples[tail] * (1 - blend) + samples[frame] * blend;
    }
    const noise = context.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    noise.loopStart = overlap / context.sampleRate;

    const highpass = context.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 80;
    const lowpass = context.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = chapter.filter;
    const air = context.createGain();
    air.gain.value = chapter.air;
    noise.connect(highpass).connect(lowpass).connect(air).connect(output);
    noise.start();

    return { context, output: output.gain, filter: lowpass.frequency, air: air.gain, voices };
  }

  function applyChapter() {
    const time = audio.context.currentTime;
    audio.voices.forEach(({ frequency, ratio }) => {
      frequency.setTargetAtTime(chapter.root * ratio, time, .85);
    });
    audio.filter.setTargetAtTime(chapter.filter, time, 1.15);
    audio.air.setTargetAtTime(chapter.air, time, 1.15);
  }

  function fadeTo(level, timeConstant) {
    const time = audio.context.currentTime;
    const gain = audio.output;
    if (typeof gain.cancelAndHoldAtTime === "function") {
      gain.cancelAndHoldAtTime(time);
    } else {
      const currentLevel = gain.value;
      gain.cancelScheduledValues(time);
      gain.setValueAtTime(currentLevel, time);
    }
    gain.setTargetAtTime(level, time, timeConstant);
  }

  function stop(immediately = false) {
    const currentActivation = ++activation;
    updateToggle(false);
    clearTimeout(fadeTimer);
    if (!audio) return;

    const silence = () => {
      if (activation !== currentActivation) return;
      audio.output.cancelScheduledValues(audio.context.currentTime);
      audio.output.setValueAtTime(0, audio.context.currentTime);
      audio.context.suspend().catch(() => {});
    };

    if (immediately || audio.context.state !== "running") {
      silence();
      return;
    }

    fadeTo(0, .13);
    audio.output.setValueAtTime(0, audio.context.currentTime + .68);
    fadeTimer = setTimeout(silence, 760);
  }

  toggle.setAttribute("aria-label", "Ambient sound");
  updateToggle(false);
  toggle.hidden = false;

  toggle.addEventListener("click", async (event) => {
    if (!event.isTrusted || document.hidden) return;
    if (active) {
      stop();
      return;
    }

    const currentActivation = ++activation;
    clearTimeout(fadeTimer);
    updateToggle(true);
    try {
      audio ||= buildAudio();
      await audio.context.resume();
      if (activation !== currentActivation) return;

      applyChapter();
      fadeTo(.42, .29);
    } catch {
      if (activation === currentActivation) stop(true);
    }
  });

  journey.addEventListener("world:chapter", (event) => {
    const index = event.detail?.index;
    if (!Number.isInteger(index) || !chapters[index]) return;

    chapter = chapters[index];
    if (active && audio?.context.state === "running" && !document.hidden) applyChapter();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop(true);
  });
  window.addEventListener("pagehide", () => stop(true));
}
