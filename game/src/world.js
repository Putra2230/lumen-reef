// Lumen Reef — the simulation. Fixed 1/60 s steps, seeded random, pooled
// entities. The renderer only reads this state; input only writes the shared
// input object. Shot scenes drive the same step function with an autopilot.
import {
  ARENA_W, ARENA_H, STEP, PLAYER, BULLET, ENEMY, BRUTE_SHOT_INTERVAL,
  BRUTE_SHOT_RANGE, BRUTE_CLOSE, BRUTE_FAR, ORB, WAVE, COMBO_MAX,
  GRAZE_BONUS, GRAZE_EXTRA, DROP_CHANCE, EXTRA_WEIGHT, POWERUP, POOL,
  BACKDROP, BEST_KEY,
} from './config.js';
import { mulberry32, shuffle } from './random.js';

function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const n = raw === null ? 0 : Number.parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Best score is a nicety; storage may be unavailable in some contexts.
  }
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const state = {
    screen: 'title',
    over: false,
    time: 0,
    score: 0,
    best: loadBest(),
    combo: 0,
    comboTimer: 0,
    lives: PLAYER.startLives,
    wave: 1,
    wavesCleared: 0,
    wavePhase: 'idle',
    bannerTimer: 0,
    bannerText: '',
    clearTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    spawnInterval: WAVE.spawnIntervalStart,
    shake: 0,
    statusText: 'Lumen Reef. Press Enter or click to start.',
    statusDirty: true,
    player: {
      x: ARENA_W / 2, y: ARENA_H - 200, angle: -Math.PI / 2,
      invulnerable: 0, shield: 0, triple: 0, rapid: 0, fireTimer: 0,
    },
    bullets: [],
    enemies: [],
    orbs: [],
    powerups: [],
    particles: [],
    popups: [],
    stars: [],
    corals: [],
    plankton: [],
  };

  for (let i = 0; i < POOL.bullets; i += 1) state.bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  for (let i = 0; i < POOL.enemies; i += 1) state.enemies.push({ active: false, kind: 0, x: 0, y: 0, vx: 0, vy: 0, hp: 1, radius: 16, speed: 72, value: 50, grazed: false, shootTimer: 0, zigPhase: 0 });
  for (let i = 0; i < POOL.orbs; i += 1) state.orbs.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  for (let i = 0; i < POOL.powerups; i += 1) state.powerups.push({ active: false, kind: 'triple', x: 0, y: 0, life: 0 });
  for (let i = 0; i < POOL.particles; i += 1) state.particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  for (let i = 0; i < POOL.popups; i += 1) state.popups.push({ active: false, x: 0, y: 0, text: '', life: 0, maxLife: 1, color: '#ffffff' });

  // Backdrop, all from the same seed: 130 stars, 9 reef corals on the floor,
  // 46 drifting plankton motes.
  for (let i = 0; i < BACKDROP.stars; i += 1) {
    state.stars.push({ x: rng() * ARENA_W, y: rng() * ARENA_H, size: 0.6 + rng() * 1.8, phase: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < BACKDROP.corals; i += 1) {
    state.corals.push({ x: 30 + (i * (ARENA_W - 60)) / BACKDROP.corals + rng() * 40, w: 34 + rng() * 46, h: 42 + rng() * 78, variant: i % 2 });
  }
  for (let i = 0; i < BACKDROP.plankton; i += 1) {
    state.plankton.push({ x: rng() * ARENA_W, y: rng() * ARENA_H, size: 1 + rng() * 2.4, drift: 6 + rng() * 14, phase: rng() * Math.PI * 2 });
  }

  let particleCursor = 0;
  let popupCursor = 0;

  function burst(x, y, color, count, speed) {
    for (let n = 0; n < count; n += 1) {
      const p = state.particles[particleCursor];
      particleCursor = (particleCursor + 1) % POOL.particles;
      const a = rng() * Math.PI * 2;
      const v = speed * (0.35 + rng() * 0.85);
      p.active = true;
      p.x = x; p.y = y;
      p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v;
      p.maxLife = 0.35 + rng() * 0.45;
      p.life = p.maxLife;
      p.size = 1.5 + rng() * 2.5;
      p.color = color;
    }
  }

  function popup(x, y, text, color) {
    const p = state.popups[popupCursor];
    popupCursor = (popupCursor + 1) % POOL.popups;
    p.active = true;
    p.x = x;
    // Keep floating scores below the HUD strip so the score stays readable.
    p.y = Math.max(132, y);
    p.text = text;
    p.maxLife = 1.0;
    p.life = 1.0;
    p.color = color;
  }

  function announce(text) {
    state.statusText = text;
    state.statusDirty = true;
  }

  function rollKind(wave) {
    if (wave >= 2 && rng() < 0.10) return 3;
    if (rng() < 0.25) return 2;
    if (rng() < 0.50) return 1;
    return 0;
  }

  function buildQueue(wave) {
    const count = WAVE.baseCount + WAVE.perWave * wave;
    const queue = [];
    for (let i = 0; i < count; i += 1) queue.push(rollKind(wave));
    return shuffle(rng, queue);
  }

  function spawnEnemy(kind) {
    const slot = state.enemies.find((e) => !e.active);
    if (!slot) return null;
    const def = ENEMY[kind];
    const edge = rng();
    let x, y;
    if (edge < 0.6) { x = 40 + rng() * (ARENA_W - 80); y = -44; }
    else if (edge < 0.8) { x = -44; y = 40 + rng() * (ARENA_H - 80); }
    else { x = ARENA_W + 44; y = 40 + rng() * (ARENA_H - 80); }
    const speedScale = 1 + WAVE.speedGrowth * (state.wave - 1);
    slot.active = true;
    slot.kind = kind;
    slot.x = x; slot.y = y;
    slot.vx = 0; slot.vy = 0;
    slot.hp = def.hp;
    slot.radius = def.radius;
    slot.speed = def.speed * speedScale;
    slot.value = def.value;
    slot.grazed = false;
    slot.shootTimer = BRUTE_SHOT_INTERVAL * (0.6 + rng() * 0.8);
    slot.zigPhase = rng() * Math.PI * 2;
    return slot;
  }

  function startWave(n, sfx) {
    state.wave = n;
    state.spawnQueue = buildQueue(n);
    state.spawnInterval = Math.max(WAVE.spawnIntervalMin, WAVE.spawnIntervalStart - WAVE.spawnIntervalStep * (n - 1));
    state.spawnTimer = 0;
    state.wavePhase = 'banner';
    state.bannerTimer = WAVE.bannerSeconds;
    state.bannerText = `WAVE ${n}`;
    announce(`Wave ${n}. ${state.spawnQueue.length} ink spores incoming.`);
    if (sfx) sfx.wave();
  }

  function resetRun() {
    for (const list of [state.bullets, state.enemies, state.orbs, state.powerups, state.particles, state.popups]) {
      for (const e of list) e.active = false;
    }
    state.score = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.lives = PLAYER.startLives;
    state.wavesCleared = 0;
    state.over = false;
    state.shake = 0;
    const p = state.player;
    p.x = ARENA_W / 2; p.y = ARENA_H - 200; p.angle = -Math.PI / 2;
    p.invulnerable = 0; p.shield = 0; p.triple = 0; p.rapid = 0; p.fireTimer = 0;
  }

  function startGame(sfx) {
    resetRun();
    state.screen = 'play';
    startWave(1, sfx);
    announce('Game started. Wave 1. Good luck, little lanternfish.');
  }

  function startAtWave(n, sfx) {
    resetRun();
    state.screen = 'play';
    startWave(n, sfx);
  }

  function gameOver(sfx) {
    state.screen = 'over';
    state.over = true;
    state.wavesCleared = Math.max(0, state.wave - 1);
    if (state.score > state.best) {
      state.best = state.score;
      saveBest(state.score);
    }
    announce(`Game over. Final score ${state.score}. Best ${state.best}. Waves cleared ${state.wavesCleared}. Press Enter to play again.`);
    if (sfx) sfx.over();
  }

  function dropRoll(x, y) {
    if (rng() >= DROP_CHANCE) return;
    let kind;
    const r = rng();
    if (state.lives < PLAYER.maxLives && r < EXTRA_WEIGHT) kind = 'extra';
    else if (r < 0.37) kind = 'triple';
    else if (r < 0.68) kind = 'rapid';
    else kind = 'shield';
    const slot = state.powerups.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.kind = kind;
    slot.x = Math.max(20, Math.min(ARENA_W - 20, x));
    slot.y = Math.max(20, Math.min(ARENA_H - 20, y));
    slot.life = POWERUP.life;
  }

  function killEnemy(e, sfx, awardScore) {
    e.active = false;
    const colors = ['#ff5d8f', '#c77dff', '#ff9e5e', '#ff3d5e'];
    burst(e.x, e.y, colors[e.kind], e.kind === 3 ? 22 : 12, 190);
    if (awardScore) {
      state.combo += 1;
      state.comboTimer = PLAYER.comboWindow;
      const mult = Math.min(state.combo, COMBO_MAX);
      const gained = e.value * mult;
      state.score += gained;
      if (state.score > state.best) state.best = state.score;
      popup(e.x, e.y - e.radius - 6, `+${gained}${mult > 1 ? ` x${mult}` : ''}`, '#ffd166');
    }
    if (sfx) sfx.kill();
    dropRoll(e.x, e.y);
    if (e.kind === 2) {
      for (const dx of [-34, 34]) {
        const child = spawnEnemy(0);
        if (child) {
          child.x = Math.max(24, Math.min(ARENA_W - 24, e.x + dx));
          child.y = Math.max(24, Math.min(ARENA_H - 24, e.y));
        }
      }
    }
  }

  function hitPlayer(source, sfx) {
    const p = state.player;
    if (p.invulnerable > 0 || state.screen !== 'play') return false;
    if (p.shield > 0) {
      p.shield = 0;
      burst(p.x, p.y, '#80ed99', 18, 220);
      popup(p.x, p.y - 30, 'SHIELD!', '#80ed99');
      if (source) killEnemy(source, sfx, true);
      if (sfx) sfx.powerup();
      return true;
    }
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    p.invulnerable = PLAYER.invulnerableSeconds;
    state.shake = 9;
    burst(p.x, p.y, '#ff4d6d', 26, 260);
    if (sfx) sfx.hurt();
    if (state.lives <= 0) gameOver(sfx);
    return true;
  }

  function fireBullet(angle) {
    const slot = state.bullets.find((b) => !b.active);
    if (!slot) return;
    const p = state.player;
    slot.active = true;
    slot.x = p.x + Math.cos(angle) * 24;
    slot.y = p.y + Math.sin(angle) * 24;
    slot.vx = Math.cos(angle) * BULLET.speed;
    slot.vy = Math.sin(angle) * BULLET.speed;
    slot.life = BULLET.life;
  }

  function fire(sfx) {
    const p = state.player;
    if (p.triple > 0) {
      fireBullet(p.angle - 0.18);
      fireBullet(p.angle);
      fireBullet(p.angle + 0.18);
    } else {
      fireBullet(p.angle);
    }
    if (sfx) sfx.shoot();
  }

  function step(input, sfx, dt = STEP) {
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    for (const p of state.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.96; p.vy *= 0.96;
    }
    for (const p of state.popups) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
      // Rise, but never drift up into the HUD strip.
      else p.y = Math.max(132, p.y - 34 * dt);
    }
    if (state.screen !== 'play') return;

    const p = state.player;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (p.invulnerable > 0) p.invulnerable -= dt;
    if (p.triple > 0) p.triple -= dt;
    if (p.rapid > 0) p.rapid -= dt;
    if (p.shield > 0) p.shield -= dt;

    // Movement.
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      p.x += (mx / len) * PLAYER.speed * dt;
      p.y += (my / len) * PLAYER.speed * dt;
    }
    p.x = Math.max(PLAYER.radius, Math.min(ARENA_W - PLAYER.radius, p.x));
    p.y = Math.max(PLAYER.radius, Math.min(ARENA_H - PLAYER.radius, p.y));
    p.angle = Math.atan2(input.aimY - p.y, input.aimX - p.x);

    // Firing.
    p.fireTimer -= dt;
    if (input.firing && p.fireTimer <= 0) {
      fire(sfx);
      p.fireTimer = p.rapid > 0 ? BULLET.rapidInterval : BULLET.fireInterval;
    }

    // Wave machine.
    if (state.wavePhase === 'banner') {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) { state.wavePhase = 'spawning'; state.spawnTimer = 0; }
    } else if (state.wavePhase === 'spawning') {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.spawnQueue.length > 0) {
        spawnEnemy(state.spawnQueue.shift());
        state.spawnTimer = state.spawnInterval;
      }
      if (state.spawnQueue.length === 0) state.wavePhase = 'fighting';
    } else if (state.wavePhase === 'fighting') {
      if (!state.enemies.some((e) => e.active)) {
        const bonus = WAVE.clearBonus * state.wave;
        state.score += bonus;
        if (state.score > state.best) state.best = state.score;
        state.bannerText = `WAVE ${state.wave} CLEAR  +${bonus}`;
        state.bannerTimer = WAVE.clearPause;
        state.wavePhase = 'clear';
        announce(`Wave ${state.wave} clear. Bonus ${bonus} points.`);
      }
    } else if (state.wavePhase === 'clear') {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) startWave(state.wave + 1, sfx);
    }

    // Enemies.
    for (const e of state.enemies) {
      if (!e.active) continue;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      let vx = 0;
      let vy = 0;
      if (e.kind === 1) {
        const zig = Math.sin(state.time * 6 + e.zigPhase) * 0.75;
        const cx = nx + -ny * zig;
        const cy = ny + nx * zig;
        const cl = Math.hypot(cx, cy) || 1;
        vx = (cx / cl) * e.speed;
        vy = (cy / cl) * e.speed;
      } else if (e.kind === 3) {
        if (dist > BRUTE_FAR) { vx = nx * e.speed; vy = ny * e.speed; }
        else if (dist < BRUTE_CLOSE) { vx = -nx * e.speed * 0.8; vy = -ny * e.speed * 0.8; }
        else {
          const sway = Math.sin(state.time * 2 + e.zigPhase) > 0 ? 1 : -1;
          vx = -ny * sway * e.speed * 0.5;
          vy = nx * sway * e.speed * 0.5;
        }
        e.shootTimer -= dt;
        if (dist < BRUTE_SHOT_RANGE && e.shootTimer <= 0) {
          const orb = state.orbs.find((o) => !o.active);
          if (orb) {
            orb.active = true;
            orb.x = e.x + nx * (e.radius + 10);
            orb.y = e.y + ny * (e.radius + 10);
            orb.vx = nx * ORB.speed;
            orb.vy = ny * ORB.speed;
            orb.life = 4;
          }
          e.shootTimer = BRUTE_SHOT_INTERVAL;
        }
      } else {
        vx = nx * e.speed;
        vy = ny * e.speed;
      }
      e.vx = vx; e.vy = vy;
      e.x += vx * dt;
      e.y += vy * dt;

      // Graze: close pass without a collision, once per enemy.
      if (!e.grazed) {
        const d = Math.hypot(p.x - e.x, p.y - e.y);
        if (d < PLAYER.radius + e.radius + GRAZE_EXTRA && d >= PLAYER.radius + e.radius) {
          e.grazed = true;
          state.score += GRAZE_BONUS;
          if (state.score > state.best) state.best = state.score;
          popup(p.x, p.y - 28, `GRAZE +${GRAZE_BONUS}`, '#5ff2e0');
          if (sfx) sfx.graze();
        }
      }
    }

    // Bullets.
    for (const b of state.bullets) {
      if (!b.active) continue;
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life <= 0 || b.x < -20 || b.x > ARENA_W + 20 || b.y < -20 || b.y > ARENA_H + 20) {
        b.active = false;
        continue;
      }
      for (const e of state.enemies) {
        if (!e.active) continue;
        const d = Math.hypot(e.x - b.x, e.y - b.y);
        if (d < e.radius + BULLET.radius) {
          b.active = false;
          e.hp -= 1;
          burst(b.x, b.y, '#ffe066', 4, 120);
          if (e.hp <= 0) killEnemy(e, sfx, true);
          break;
        }
      }
    }

    // Orbs.
    for (const o of state.orbs) {
      if (!o.active) continue;
      o.life -= dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (o.life <= 0 || o.x < -20 || o.x > ARENA_W + 20 || o.y < -20 || o.y > ARENA_H + 20) {
        o.active = false;
        continue;
      }
      const d = Math.hypot(p.x - o.x, p.y - o.y);
      if (d < PLAYER.radius + ORB.radius) {
        o.active = false;
        hitPlayer(null, sfx);
      }
    }

    // Player vs enemy collisions.
    for (const e of state.enemies) {
      if (!e.active) continue;
      const d = Math.hypot(p.x - e.x, p.y - e.y);
      if (d < PLAYER.radius + e.radius) {
        e.grazed = true;
        hitPlayer(e, sfx);
        if (state.screen !== 'play') return;
      }
    }

    // Power-ups drift down and expire; pickups apply their effect.
    for (const u of state.powerups) {
      if (!u.active) continue;
      u.life -= dt;
      u.y += POWERUP.fallSpeed * dt;
      if (u.life <= 0 || u.y > ARENA_H + 20) { u.active = false; continue; }
      const d = Math.hypot(p.x - u.x, p.y - u.y);
      if (d < PLAYER.radius + POWERUP.radius) {
        u.active = false;
        if (u.kind === 'triple') { p.triple = POWERUP.tripleSeconds; popup(p.x, p.y - 30, 'TRIPLE SHOT!', '#4cc9f0'); }
        else if (u.kind === 'rapid') { p.rapid = POWERUP.rapidSeconds; popup(p.x, p.y - 30, 'RAPID FIRE!', '#f72585'); }
        else if (u.kind === 'shield') { p.shield = POWERUP.shieldSeconds; popup(p.x, p.y - 30, 'SHIELD!', '#80ed99'); }
        else if (u.kind === 'extra') { state.lives = Math.min(PLAYER.maxLives, state.lives + 1); popup(p.x, p.y - 30, '1-UP!', '#ff6b9d'); }
        burst(p.x, p.y, '#ffffff', 10, 150);
        if (sfx) sfx.powerup();
      }
    }
  }

  return {
    state,
    step,
    startGame,
    startAtWave,
    gameOver,
    // Shot-scene staging helpers (not part of normal play).
    spawnPowerup(kind, x, y) {
      const slot = state.powerups.find((p) => !p.active);
      if (!slot) return;
      slot.active = true;
      slot.kind = kind;
      slot.x = Math.max(20, Math.min(ARENA_W - 20, x));
      slot.y = Math.max(20, Math.min(ARENA_H - 20, y));
      slot.life = POWERUP.life;
    },
    forceHit(sfx) {
      state.player.invulnerable = 0;
      state.player.shield = 0;
      hitPlayer(null, sfx);
    },
  };
}
