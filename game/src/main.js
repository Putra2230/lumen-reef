// Lumen Reef — bootstrap. Fixed 1/60 s steps driven by requestAnimationFrame,
// screen state machine, live-region announcements, and the ?shot= staging
// mode the screenshots are taken from. The world does the simulating; this
// file only wires input, audio, rendering and the probe the tests read.
import { STEP } from './config.js';
import { createWorld } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { runShotScene } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '7', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 7;
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const world = createWorld(seed);
const input = createInput(canvas);
const audio = createAudio();

window.__world = world;
window.__shotReady = false;

function syncProbe() {
  const s = world.state;
  window.__lumen = {
    screen: s.screen,
    score: s.score,
    combo: s.combo,
    lives: s.lives,
    wave: s.wave,
    over: s.over,
    best: s.best,
    triple: Math.max(0, s.player.triple),
    rapid: Math.max(0, s.player.rapid),
    shield: Math.max(0, s.player.shield),
  };
  if (s.statusDirty) {
    statusEl.textContent = s.statusText;
    s.statusDirty = false;
  }
}

function draw() {
  world.state.aimX = input.aimX;
  world.state.aimY = input.aimY;
  render(ctx, world.state);
  syncProbe();
}

function startPlaying() {
  audio.unlock();
  world.startGame(audio);
  input.clearPressed();
}

function togglePause() {
  const s = world.state;
  if (s.screen === 'play') {
    s.screen = 'paused';
    s.statusText = 'Paused. Press P to resume.';
    s.statusDirty = true;
  } else if (s.screen === 'paused') {
    s.screen = 'play';
    s.statusText = `Resumed. Wave ${s.wave}.`;
    s.statusDirty = true;
  }
}

function handlePresses() {
  const s = world.state;
  if (input.consume('Enter') || input.consume('Mouse0')) {
    if (s.screen === 'title' || s.screen === 'over') startPlaying();
    else if (s.screen === 'paused') togglePause();
  }
  if (input.consume('KeyP') || input.consume('Escape')) {
    if (s.screen === 'play' || s.screen === 'paused') togglePause();
  }
  if (input.consume('KeyM')) {
    const muted = audio.toggleMute();
    s.statusText = muted ? 'Sound muted.' : 'Sound on.';
    s.statusDirty = true;
  }
  if (input.consume('KeyR')) {
    if (s.screen === 'play' || s.screen === 'paused' || s.screen === 'over') startPlaying();
  }
  input.clearPressed();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && world.state.screen === 'play') togglePause();
});

if (shotName) {
  // Staging mode: no live loop, no audio; the driver steps the real
  // simulation, renders between batches, and flags readiness at the end.
  input.aimX = 640;
  input.aimY = 300;
  draw();
  runShotScene(world, input, shotName, draw).then(() => {
    draw();
    window.__shotReady = true;
  });
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    handlePresses();
    if (world.state.screen === 'play') {
      input.aimX = input.mouseX;
      input.aimY = input.mouseY;
    }
    acc += dt;
    while (acc >= STEP) {
      world.step(input, audio, STEP);
      acc -= STEP;
    }
    draw();
    requestAnimationFrame(frame);
  }
  draw();
  requestAnimationFrame(frame);
}
