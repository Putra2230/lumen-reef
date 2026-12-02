// Lumen Reef — staged screenshot scenes (?shot=name&seed=N).
// Each scene drives the real simulation with an autopilot that picks, every
// step, the safest of nine movement directions and aims at the nearest spore.
// The driver steps the world in batches and renders between them, so a scene
// finishes in well under a second of wall time.
import { ARENA_W, ARENA_H, PLAYER, STEP } from './config.js';

const SILENT = {
  shoot() {}, kill() {}, graze() {}, hurt() {}, powerup() {}, wave() {}, over() {},
};

const DIRECTIONS = [
  [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

function nearestEnemy(state) {
  let best = null;
  let bd = Infinity;
  for (const e of state.enemies) {
    if (!e.active) continue;
    const d = (e.x - state.player.x) ** 2 + (e.y - state.player.y) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function nearestPowerup(state) {
  let best = null;
  let bd = Infinity;
  for (const u of state.powerups) {
    if (!u.active) continue;
    const d = (u.x - state.player.x) ** 2 + (u.y - state.player.y) ** 2;
    if (d < bd) { bd = d; best = u; }
  }
  return best;
}

// How long the drone survives if it runs this way: enemies and orbs are
// extrapolated on their current velocity for a short horizon, and the first
// predicted overlap ends the run. The longest-lived direction wins; ties go
// to the direction that ends farthest from every threat, then closest to a
// power-up or to the arena centre.
function safestDirection(state, horizon) {
  const p = state.player;
  const step = 0.1;
  const steps = Math.max(1, Math.round(horizon / step));
  let bestDir = DIRECTIONS[0];
  let bestSurvive = -1;
  let bestClear = -1;
  let bestPull = Infinity;
  const target = nearestPowerup(state);
  const tx = target ? target.x : ARENA_W / 2;
  const ty = target ? target.y : ARENA_H / 2;
  for (const [dx, dy] of DIRECTIONS) {
    const len = Math.hypot(dx, dy) || 1;
    const vx = (dx / len) * PLAYER.speed;
    const vy = (dy / len) * PLAYER.speed;
    let survive = horizon;
    outer: for (let s = 1; s <= steps; s += 1) {
      const t = s * step;
      const px = Math.max(PLAYER.radius, Math.min(ARENA_W - PLAYER.radius, p.x + vx * t));
      const py = Math.max(PLAYER.radius, Math.min(ARENA_H - PLAYER.radius, p.y + vy * t));
      for (const e of state.enemies) {
        if (!e.active) continue;
        const ex = e.x + e.vx * t;
        const ey = e.y + e.vy * t;
        const rr = PLAYER.radius + e.radius + 4;
        if ((px - ex) ** 2 + (py - ey) ** 2 < rr * rr) { survive = t - step; break outer; }
      }
      for (const o of state.orbs) {
        if (!o.active) continue;
        const ox = o.x + o.vx * t;
        const oy = o.y + o.vy * t;
        const rr = PLAYER.radius + 8 + 4;
        if ((px - ox) ** 2 + (py - oy) ** 2 < rr * rr) { survive = t - step; break outer; }
      }
    }
    // Clearance at the end of the survived run: how much open water is left.
    const endX = Math.max(PLAYER.radius, Math.min(ARENA_W - PLAYER.radius, p.x + vx * survive));
    const endY = Math.max(PLAYER.radius, Math.min(ARENA_H - PLAYER.radius, p.y + vy * survive));
    let clear = Infinity;
    for (const e of state.enemies) {
      if (!e.active) continue;
      const ex = e.x + e.vx * survive;
      const ey = e.y + e.vy * survive;
      clear = Math.min(clear, Math.hypot(endX - ex, endY - ey) - e.radius);
    }
    for (const o of state.orbs) {
      if (!o.active) continue;
      clear = Math.min(clear, Math.hypot(endX - (o.x + o.vx * survive), endY - (o.y + o.vy * survive)) - 8);
    }
    const pull = (endX - tx) ** 2 + (endY - ty) ** 2;
    const better = survive > bestSurvive + 1e-9
      || (Math.abs(survive - bestSurvive) < 1e-9 && clear > bestClear + 1e-9)
      || (Math.abs(survive - bestSurvive) < 1e-9 && Math.abs(clear - bestClear) < 1e-9 && pull < bestPull);
    if (better) {
      bestSurvive = survive;
      bestClear = clear;
      bestPull = pull;
      bestDir = [dx, dy];
    }
  }
  return bestDir;
}

function applyDirection(input, dir) {
  const [dx, dy] = dir;
  input.left = dx < 0;
  input.right = dx > 0;
  input.up = dy < 0;
  input.down = dy > 0;
}

function smartPilot(world, input, firing) {
  const state = world.state;
  const foe = nearestEnemy(state);
  if (foe) {
    input.aimX = foe.x;
    input.aimY = foe.y;
  }
  input.firing = firing && foe !== null;
  // While firing the pilot looks a shorter way ahead, so the pull toward
  // open water and the arena centre steers it more often.
  const horizon = firing ? 0.5 : state.lives <= 1 ? 1.2 : 0.8;
  applyDirection(input, safestDirection(state, horizon));
}

function dumbPilot(world, input, firing) {
  // Walks straight at the nearest spore while firing: brave, and doomed.
  const state = world.state;
  const foe = nearestEnemy(state);
  if (foe) {
    input.aimX = foe.x;
    input.aimY = foe.y;
    input.firing = firing;
    const dx = foe.x - state.player.x;
    const dy = foe.y - state.player.y;
    input.left = dx < -8;
    input.right = dx > 8;
    input.up = dy < -8;
    input.down = dy > 8;
  } else {
    input.firing = false;
    input.left = input.right = input.up = input.down = false;
    input.aimX = state.player.x;
    input.aimY = state.player.y - 100;
  }
}

function idlePilot(input) {
  input.firing = false;
  input.left = input.right = input.up = input.down = false;
}

const tick = () => new Promise((res) => setTimeout(res, 0));

async function runFor(world, input, seconds, pilot, onFrame) {
  const steps = Math.round(seconds / STEP);
  const chunk = 240;
  for (let done = 0; done < steps; done += chunk) {
    const n = Math.min(chunk, steps - done);
    for (let i = 0; i < n; i += 1) {
      pilot(world, input);
      world.step(input, SILENT, STEP);
      if (world.state.screen === 'over') return false;
    }
    onFrame();
    await tick();
  }
  return world.state.screen !== 'over';
}

async function runUntil(world, input, capSeconds, test, pilot, onFrame) {
  const chunk = 240;
  let elapsed = 0;
  while (elapsed < capSeconds) {
    const n = Math.min(chunk, Math.round((capSeconds - elapsed) / STEP));
    for (let i = 0; i < n; i += 1) {
      pilot(world, input);
      world.step(input, SILENT, STEP);
      elapsed += STEP;
      if (world.state.screen === 'over' || test(world.state)) return world.state.screen !== 'over';
    }
    onFrame();
    await tick();
  }
  return false;
}

export async function runShotScene(world, input, name, onFrame) {
  const state = world.state;
  if (name === 'cover') {
    world.startAtWave(2, SILENT);
    await runFor(world, input, 12, (w, i) => smartPilot(w, i, false), onFrame);
    await runFor(world, input, 2, (w, i) => smartPilot(w, i, true), onFrame);
  } else if (name === 'action') {
    world.startAtWave(3, SILENT);
    const t0 = state.time;
    let placed = false;
    await runUntil(world, input, 15, () => false, (w, i) => {
      smartPilot(w, i, false);
      if (!placed && w.state.time - t0 >= 8) {
        placed = true;
        // Drop it right on the drone so the pickup is certain on the next
        // step; the frame then shows the triple fire it grants.
        w.spawnPowerup('triple', w.state.player.x, w.state.player.y - 20);
      }
      return null;
    }, onFrame);
    await runFor(world, input, 3, (w, i) => smartPilot(w, i, true), onFrame);
  } else if (name === 'danger') {
    world.startAtWave(2, SILENT);
    // Score a little first, then sit still and let the tide take its toll.
    await runUntil(world, input, 30, (s) => s.score >= 50, (w, i) => smartPilot(w, i, true), onFrame);
    let idleTime = 0;
    let lastForce = 0;
    await runUntil(world, input, 70, (s) => s.lives <= 1, (w, i) => {
      idlePilot(i);
      idleTime += STEP;
      if (idleTime > 25 && idleTime - lastForce > 2.5 && w.state.lives > 1) {
        lastForce = idleTime;
        w.forceHit(SILENT);
      }
      return null;
    }, onFrame);
    await runFor(world, input, 2, (w, i) => idlePilot(i), onFrame);
  } else if (name === 'end') {
    world.startAtWave(2, SILENT);
    let elapsed = 0;
    let lastForce = 0;
    await runUntil(world, input, 150, (s) => s.screen === 'over', (w, i) => {
      elapsed += STEP;
      if (elapsed > 75) {
        idlePilot(i);
        if (elapsed - lastForce > 3) { lastForce = elapsed; w.forceHit(SILENT); }
      } else {
        dumbPilot(w, i, true);
      }
      return null;
    }, onFrame);
  } else {
    world.startGame(SILENT);
    await runFor(world, input, 3, (w, i) => smartPilot(w, i, true), onFrame);
  }
  onFrame();
  return state.screen;
}
