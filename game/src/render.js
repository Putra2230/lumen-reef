// Lumen Reef — everything drawn, nothing simulated. Reads world state and
// paints the reef, the drone, the spores, the HUD and the screens onto a
// 1280x720 canvas that CSS scales to the window.
//
// Revision: bullets are now velocity tracer streaks instead of dots, the
// player's aim point gets a small reticle while playing, and a pulsing red
// vignette warns when the drone is down to its last life.
import { ARENA_W, ARENA_H, COLOR, FONT, POWERUP_STYLE, PLAYER } from './config.js';

const KIND_COLOR = ['#ff5d8f', '#c77dff', '#ff9e5e', '#ff3d5e'];

function heart(ctx, x, y, size, fill) {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.35);
  ctx.bezierCurveTo(x - size, y - size * 0.55, x - size * 0.45, y - size, x, y - size * 0.35);
  ctx.bezierCurveTo(x + size * 0.45, y - size, x + size, y - size * 0.55, x, y + size * 0.35);
  ctx.closePath();
  if (fill) ctx.fill();
  else ctx.stroke();
}

function spore(ctx, e, time) {
  const wobble = 1 + Math.sin(time * 5 + e.zigPhase * 3) * 0.06;
  const r = e.radius * wobble;
  const color = KIND_COLOR[e.kind];
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  if (e.kind === 1) {
    // Darter: a dart with a flicking tail, nose along its velocity.
    const a = Math.atan2(e.vy, e.vx);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(r * 1.25, 0);
    ctx.lineTo(-r * 0.8, r * 0.75);
    ctx.lineTo(-r * 0.4, 0);
    ctx.lineTo(-r * 0.8, -r * 0.75);
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 2) {
    // Splitter: two lobes straining apart.
    ctx.beginPath();
    ctx.arc(-r * 0.45, 0, r * 0.68, 0, Math.PI * 2);
    ctx.arc(r * 0.45, 0, r * 0.68, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Drifter / brute: a wobbling spore ringed with spikes.
    ctx.beginPath();
    const spikes = e.kind === 3 ? 12 : 9;
    for (let i = 0; i <= spikes * 2; i += 1) {
      const ang = (i / (spikes * 2)) * Math.PI * 2;
      const rr = i % 2 === 0 ? r * 1.18 : r * 0.82;
      const px = Math.cos(ang) * rr;
      const py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  // Pale core eyes, so each spore reads as a little creature.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(-r * 0.25, -r * 0.15, r * 0.16, 0, Math.PI * 2);
  ctx.arc(r * 0.3, -r * 0.1, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#101018';
  ctx.beginPath();
  ctx.arc(-r * 0.25, -r * 0.15, r * 0.07, 0, Math.PI * 2);
  ctx.arc(r * 0.3, -r * 0.1, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  if (e.kind === 3) {
    // Brute health pips under the body.
    ctx.fillStyle = '#f2f7ff';
    for (let i = 0; i < 5; i += 1) {
      ctx.globalAlpha = i < e.hp ? 1 : 0.25;
      ctx.fillRect(-r * 0.8 + i * r * 0.36, r * 0.95, r * 0.26, 4);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawBackground(ctx, state) {
  const time = state.time;
  const grad = ctx.createLinearGradient(0, 0, 0, ARENA_H);
  grad.addColorStop(0, COLOR.bg);
  grad.addColorStop(0.6, COLOR.deep);
  grad.addColorStop(1, '#0a1a2e');
  ctx.fillStyle = grad;
  ctx.fillRect(-20, -20, ARENA_W + 40, ARENA_H + 40);

  for (const s of state.stars) {
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.4 + s.phase));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillStyle = '#bfe9ff';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  for (const c of state.corals) {
    ctx.fillStyle = c.variant === 0 ? COLOR.coralA : COLOR.coralB;
    ctx.beginPath();
    ctx.moveTo(c.x - c.w / 2, ARENA_H);
    ctx.quadraticCurveTo(c.x - c.w * 0.32, ARENA_H - c.h * 0.75, c.x - c.w * 0.12, ARENA_H - c.h);
    ctx.quadraticCurveTo(c.x, ARENA_H - c.h * 1.12, c.x + c.w * 0.12, ARENA_H - c.h);
    ctx.quadraticCurveTo(c.x + c.w * 0.32, ARENA_H - c.h * 0.75, c.x + c.w / 2, ARENA_H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(95,242,224,0.25)';
    ctx.beginPath();
    ctx.arc(c.x, ARENA_H - c.h * 0.9, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#9fd8c9';
  for (const pl of state.plankton) {
    const x = pl.x + Math.sin(time * 0.3 + pl.phase) * 12;
    const y = pl.y + Math.cos(time * 0.22 + pl.phase) * 8;
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time + pl.phase);
    ctx.beginPath();
    ctx.arc(x, y, pl.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDrone(ctx, state) {
  const p = state.player;
  const time = state.time;
  ctx.save();
  ctx.translate(p.x, p.y);
  const blink = p.invulnerable > 0 ? (Math.sin(time * 24) > 0 ? 0.35 : 1) : 1;
  ctx.globalAlpha = blink;
  if (p.shield > 0) {
    ctx.strokeStyle = COLOR.shield;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.7 * blink;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = blink;
  }
  ctx.rotate(p.angle);
  ctx.shadowColor = COLOR.drone;
  ctx.shadowBlur = 18;
  ctx.fillStyle = COLOR.drone;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.quadraticCurveTo(6, -13, -12, -9);
  ctx.lineTo(-20, -15);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-20, 15);
  ctx.lineTo(-12, 9);
  ctx.quadraticCurveTo(6, 13, 20, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLOR.droneCore;
  ctx.beginPath();
  ctx.arc(2, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#081018';
  ctx.beginPath();
  ctx.arc(9, -4, 2.2, 0, Math.PI * 2);
  ctx.arc(9, 4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // The lure: a glowing bead on a stalk ahead of the snout.
  ctx.strokeStyle = COLOR.drone;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(14, -6);
  ctx.quadraticCurveTo(24, -14, 28, -10);
  ctx.stroke();
  ctx.fillStyle = COLOR.gold;
  ctx.shadowColor = COLOR.gold;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(29, -10, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function render(ctx, state) {
  const time = state.time;
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }

  drawBackground(ctx, state);

  // Power-ups.
  for (const u of state.powerups) {
    if (!u.active) continue;
    const style = POWERUP_STYLE[u.kind];
    const blink = u.life < 2 ? (Math.sin(time * 12) > 0 ? 1 : 0.35) : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(u.x, u.y);
    ctx.shadowColor = style.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = style.color;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#081018';
    ctx.font = `bold ${u.kind === 'extra' ? 13 : 16}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(style.label, 0, 1);
    ctx.restore();
  }

  // Enemies and their orbs.
  for (const e of state.enemies) if (e.active) spore(ctx, e, time);
  for (const o of state.orbs) {
    if (!o.active) continue;
    ctx.save();
    ctx.shadowColor = COLOR.orb;
    ctx.shadowBlur = 14;
    ctx.fillStyle = COLOR.orb;
    ctx.beginPath();
    ctx.arc(o.x, o.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5d0fe';
    ctx.beginPath();
    ctx.arc(o.x, o.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Bullets as glowing tracer streaks along their velocity.
  ctx.save();
  ctx.strokeStyle = COLOR.bullet;
  ctx.shadowColor = COLOR.bullet;
  ctx.shadowBlur = 10;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const b of state.bullets) {
    if (!b.active) continue;
    const speed = Math.hypot(b.vx, b.vy) || 1;
    const tx = b.x - (b.vx / speed) * 16;
    const ty = b.y - (b.vy / speed) * 16;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();

  // The drone, while playing or paused.
  if (state.screen === 'play' || state.screen === 'paused') drawDrone(ctx, state);

  // Aim reticle at the mouse while playing.
  if (state.screen === 'play' && Number.isFinite(state.aimX) && Number.isFinite(state.aimY)) {
    ctx.save();
    ctx.strokeStyle = 'rgba(242,247,255,0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(state.aimX, state.aimY, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.moveTo(state.aimX + dx * 14, state.aimY + dy * 14);
      ctx.lineTo(state.aimX + dx * 19, state.aimY + dy * 19);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Particles and score popups.
  for (const pt of state.particles) {
    if (!pt.active) continue;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    if (!pop.active) continue;
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Last-life warning: a slow red pulse at the edges of the water.
  if (state.screen === 'play' && state.lives === 1) {
    const pulse = 0.10 + 0.08 * Math.sin(time * 4);
    const edge = ctx.createRadialGradient(
      ARENA_W / 2, ARENA_H / 2, Math.min(ARENA_W, ARENA_H) * 0.42,
      ARENA_W / 2, ARENA_H / 2, Math.max(ARENA_W, ARENA_H) * 0.72,
    );
    edge.addColorStop(0, 'rgba(255,77,109,0)');
    edge.addColorStop(1, `rgba(255,77,109,${pulse.toFixed(3)})`);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  }

  drawHud(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'paused') drawPaused(ctx);
  else if (state.screen === 'over') drawOver(ctx, state);
  else if (state.wavePhase === 'banner' || state.wavePhase === 'clear') drawBanner(ctx, state);
}

function drawHud(ctx, state) {
  ctx.save();
  ctx.textBaseline = 'top';
  // Score, best and combo, top-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOR.text;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, 24, 18);
  ctx.fillStyle = COLOR.dim;
  ctx.font = `15px ${FONT}`;
  ctx.fillText(`BEST ${String(state.best).padStart(6, '0')}`, 24, 50);
  if (state.combo > 1) {
    const mult = Math.min(state.combo, 8);
    ctx.fillStyle = COLOR.gold;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(`COMBO x${mult}`, 24, 72);
    const frac = Math.max(0, state.comboTimer / PLAYER.comboWindow);
    ctx.fillStyle = 'rgba(255,209,102,0.25)';
    ctx.fillRect(24, 96, 120, 6);
    ctx.fillStyle = COLOR.gold;
    ctx.fillRect(24, 96, 120 * frac, 6);
  }
  // Wave number, top-centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOR.text;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText(`WAVE ${state.wave}`, ARENA_W / 2, 20);
  // Lives as hearts, top-right.
  for (let i = 0; i < PLAYER.maxLives; i += 1) {
    const x = ARENA_W - 36 - i * 34;
    const y = 40;
    if (i < state.lives) {
      ctx.fillStyle = COLOR.life;
      ctx.shadowColor = COLOR.life;
      ctx.shadowBlur = 10;
      heart(ctx, x, y, 13, true);
      ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = 'rgba(255,107,157,0.4)';
      ctx.lineWidth = 2;
      heart(ctx, x, y, 13, false);
    }
  }
  // Active power-up timers, bottom-left.
  const timers = [];
  if (state.player.triple > 0) timers.push({ label: 'TRIPLE', left: state.player.triple, total: 12, color: COLOR.triple });
  if (state.player.rapid > 0) timers.push({ label: 'RAPID', left: state.player.rapid, total: 10, color: COLOR.rapid });
  if (state.player.shield > 0) timers.push({ label: 'SHIELD', left: state.player.shield, total: 20, color: COLOR.shield });
  ctx.textAlign = 'left';
  timers.forEach((t, i) => {
    const y = ARENA_H - 30 - i * 26;
    ctx.fillStyle = t.color;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`${t.label} ${Math.ceil(t.left)}s`, 24, y);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(110, y + 3, 90, 7);
    ctx.fillStyle = t.color;
    ctx.fillRect(110, y + 3, 90 * Math.max(0, t.left / t.total), 7);
  });
  ctx.restore();
}

function drawBanner(ctx, state) {
  const total = state.wavePhase === 'banner' ? 2.5 : 2.0;
  const frac = Math.max(0, Math.min(1, state.bannerTimer / total));
  const alpha = frac > 0.8 ? (1 - frac) / 0.2 : frac < 0.25 ? frac / 0.25 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#5ff2e0';
  ctx.shadowBlur = 24;
  ctx.fillStyle = COLOR.text;
  ctx.font = `bold 54px ${FONT}`;
  ctx.fillText(state.bannerText, ARENA_W / 2, ARENA_H / 2 - 40);
  ctx.restore();
}

function overlay(ctx) {
  ctx.fillStyle = 'rgba(4,8,26,0.72)';
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);
}

function drawTitle(ctx, state) {
  overlay(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const glow = ctx.createLinearGradient(ARENA_W / 2 - 260, 0, ARENA_W / 2 + 260, 0);
  glow.addColorStop(0, '#5ff2e0');
  glow.addColorStop(0.5, '#eafffb');
  glow.addColorStop(1, '#4cc9f0');
  ctx.shadowColor = '#5ff2e0';
  ctx.shadowBlur = 30;
  ctx.fillStyle = glow;
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText('LUMEN REEF', ARENA_W / 2, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLOR.dim;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('A lanternfish drone against the ink-spore tide', ARENA_W / 2, 252);
  ctx.fillStyle = COLOR.text;
  ctx.font = `18px ${FONT}`;
  const lines = [
    'WASD or arrow keys — swim   ·   Mouse — aim   ·   Hold click or Space — fire',
    'Chain kills to raise your combo up to x8   ·   Graze a spore for +25',
    'Catch drops: triple shot, rapid fire, shield, 1-up   ·   P pause   ·   M mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, ARENA_W / 2, 330 + i * 32));
  ctx.fillStyle = COLOR.gold;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(`BEST  ${String(state.best).padStart(6, '0')}`, ARENA_W / 2, 452);
  ctx.fillStyle = COLOR.text;
  ctx.font = `bold 24px ${FONT}`;
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER OR CLICK TO START', ARENA_W / 2, 512);
  ctx.restore();
}

function drawPaused(ctx) {
  overlay(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLOR.text;
  ctx.font = `bold 56px ${FONT}`;
  ctx.fillText('PAUSED', ARENA_W / 2, ARENA_H / 2 - 30);
  ctx.fillStyle = COLOR.dim;
  ctx.font = `19px ${FONT}`;
  ctx.fillText('P or Esc to resume   ·   R to restart', ARENA_W / 2, ARENA_H / 2 + 30);
  ctx.restore();
}

function drawOver(ctx, state) {
  overlay(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = COLOR.danger;
  ctx.shadowBlur = 24;
  ctx.fillStyle = COLOR.danger;
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('GAME OVER', ARENA_W / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLOR.text;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`FINAL SCORE  ${state.score}`, ARENA_W / 2, 300);
  ctx.fillStyle = COLOR.gold;
  ctx.font = `22px ${FONT}`;
  ctx.fillText(`BEST  ${state.best}`, ARENA_W / 2, 348);
  ctx.fillStyle = COLOR.dim;
  ctx.font = `20px ${FONT}`;
  ctx.fillText(`WAVES CLEARED  ${state.wavesCleared}`, ARENA_W / 2, 388);
  ctx.fillStyle = COLOR.text;
  ctx.font = `bold 22px ${FONT}`;
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER TO PLAY AGAIN', ARENA_W / 2, 462);
  ctx.restore();
}
