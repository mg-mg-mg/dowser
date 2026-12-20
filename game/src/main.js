export function startFlightGame() {
  const canvas = document.getElementById('dowser-canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;

  const controls = readPilotControls(canvas);
  const audio = synthesizeFlightAudio();
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seedText = params.get('seed');
  const seed = /^-?\d+$/.test(seedText ?? '') && Number.isSafeInteger(Number(seedText))
    ? Number(seedText) : undefined;
  const state = ['cover', 'board', 'scoop', 'result'].includes(shot)
    ? prepareShotState(shot, seed) : createGameState(seed);
  const neutral = {
    throttleDelta: 0, wheelStep: 0, pitchGoal: 0, bankGoal: 0, rudder: 0,
    brake: false, drop: false, gear: false, confirm: false, pause: false,
    left: false, right: false, up: false, down: false, scoopHint: false,
  };
  const dt = 1 / 60;
  let previousFrame;
  let elapsed = 0;

  Object.defineProperty(window, '__dowser', { value: Object.freeze({
    get scene() { return state.scene; },
    get state() { return state; },
    get mission() { return state.mission; },
    get outcome() { return state.outcome; },
    telemetry() { return telemetryOf(state); },
  }) });

  function unlockAudio() {
    window.removeEventListener('keydown', unlockAudio);
    window.removeEventListener('pointerdown', unlockAudio);
    audio.unlock();
  }

  function resetInput() {
    controls.clear();
    previousFrame = undefined;
    elapsed = 0;
  }

  function frame(now) {
    elapsed += previousFrame === undefined ? dt : Math.min(0.1, (now - previousFrame) / 1000);
    previousFrame = now;
    while (elapsed >= dt) {
      elapsed -= dt;
      const { scene, paused } = state;
      runFirefightingSortie(ctx, state, state.frozen ? neutral : controls.sample(dt), dt);
      audio.update(state, dt);
      if (scene !== state.scene) {
        controls.clear();
        if (state.scene === 'touchdown' || state.scene === 'crash') audio.event(state.scene);
      }
      if (paused && !state.paused) elapsed = 0;
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener('keydown', unlockAudio);
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('blur', resetInput);
  document.addEventListener('visibilitychange', resetInput);
  requestAnimationFrame(frame);
}

import { synthesizeFlightAudio } from './audio/engine.js';
import { readPilotControls } from './flight/controls.js';
import { createGameState, runFirefightingSortie, telemetryOf } from './scenes/sortie.js';
import { prepareShotState } from './state/shots.js';

if (typeof document !== 'undefined') startFlightGame();
