export function synthesizeFlightAudio() {
  let context, engine, wind, noise, voices, nextBeep = 0, disposed = false;
  return { unlock, update, event, dispose };

  function unlock() {
    if (disposed) return;
    try {
      if (!context) {
        const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        engine = volume(filter, context.destination);
        voices = ['sawtooth', 'triangle'].map((type, i) => {
          const voice = context.createOscillator();
          voice.type = type;
          voice.detune.value = i ? 8 : -8;
          voice.frequency.value = 55;
          voice.connect(filter);
          voice.start();
          return voice;
        });

        noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        let seed = 19;
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          data[i] = seed / 2147483648 - 1;
        }
        const source = context.createBufferSource();
        source.buffer = noise;
        source.loop = true;
        wind = volume(source, context.destination);
        source.start();
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch {
      close();
    }
  }

  function update(state, dt) {
    if (!context || context.state !== 'running') return;
    try {
      const { plane, scene, paused } = state;
      const flying = !!plane && !paused && (scene === 'flight' || scene === 'touchdown');
      const t = context.currentTime;
      const glide = Math.max(0.015, dt || 0);
      const speed = flying ? Math.min(1, Math.max(0, plane.V / 82)) : 0;
      const power = flying && plane.fuel > 0 ? plane.throttle : 0;
      engine.gain.setTargetAtTime(flying && plane.fuel > 0 ? 0.025 + power * 0.075 : 0, t, glide);
      wind.gain.setTargetAtTime(0.072 * speed ** 2, t, glide);
      for (const voice of voices) voice.frequency.setTargetAtTime(55 + 28 * power + 12 * speed, t, glide);
      if (flying && (plane.stallWarn || plane.stalled || plane.temp > 105) && t >= nextBeep) {
        burst('square', plane.stallWarn || plane.stalled ? 630 : 880, 540, 0.095, 0.055);
        nextBeep = t + 0.5;
      }
    } catch {}
  }

  function event(name) {
    if (!context || context.state !== 'running' || !Object.hasOwn(sounds, name)) return;
    try {
      burst(...sounds[name]);
    } catch {}
  }

  function burst(type, start, end, duration, level) {
    const useNoise = type === 'noise';
    const source = useNoise ? context.createBufferSource() : context.createOscillator();
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    source.connect(filter);
    const gain = volume(filter, context.destination).gain;
    const t = context.currentTime;
    if (useNoise) source.buffer = noise;
    else source.type = type;
    const frequency = useNoise ? filter.frequency : source.frequency;
    if (!useNoise) filter.frequency.value = 3600;
    frequency.setValueAtTime(start, t);
    frequency.exponentialRampToValueAtTime(end, t + duration);
    gain.setValueAtTime(0.0001, t);
    gain.exponentialRampToValueAtTime(level, t + 0.008);
    gain.exponentialRampToValueAtTime(0.0001, t + duration);
    source.start(t);
    source.stop(t + duration);
  }

  function volume(source, destination) {
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(destination);
    return gain;
  }

  function dispose() {
    disposed = true;
    close();
  }

  function close() {
    if (!context) return;
    try {
      context.close().catch(() => {});
    } catch {}
    context = engine = wind = noise = voices = undefined;
  }
}

const sounds = {
  splash: ['noise', 2900, 470, 0.30, 0.13],
  drop: ['noise', 770, 200, 0.42, 0.17],
  touchdown: ['noise', 340, 90, 0.25, 0.12],
  crash: ['noise', 1100, 50, 0.65, 0.27],
  medal: ['triangle', 440, 880, 0.25, 0.14],
  click: ['triangle', 960, 500, 0.065, 0.10],
};
