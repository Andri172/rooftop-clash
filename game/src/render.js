// Rooftop Clash — all drawing. A dusk sky, three parallax skyline layers,
// a neon-edged rooftop, two chunky vector fighters posed from their
// simulation state, and the fighting-game furniture: health bars with a
// trailing damage ghost, round pips, a timer, announcements and screens.

import { BODY_H, CROUCH_H, FIGHTERS, FLOOR_Y, MAX_HP, ROUNDS_TO_WIN, VIEW_H, VIEW_W } from './config.js';

/** Precomputed skyline layers (deterministic, built once per page load). */
export class Skyline {
  constructor(rng) {
    this.stars = [];
    for (let i = 0; i < 90; i += 1) this.stars.push({ x: rng() * VIEW_W, y: rng() * 210, r: rng() * 1.3 + 0.3, tw: rng() * Math.PI * 2 });
    this.layers = [];
    const defs = [
      { base: 392, minH: 90, maxH: 210, minW: 46, maxW: 92, color: '#1b2340', win: '#3d4a7a', lit: 0.16 },
      { base: 420, minH: 60, maxH: 150, minW: 38, maxW: 74, color: '#141a30', win: '#ffd98a', lit: 0.22 },
      { base: 446, minH: 26, maxH: 84, minW: 30, maxW: 60, color: '#0d1122', win: '#ffb35c', lit: 0.3 },
    ];
    for (const def of defs) {
      const buildings = [];
      let x = -30;
      while (x < VIEW_W + 40) {
        const w = def.minW + rng() * (def.maxW - def.minW);
        const h = def.minH + rng() * (def.maxH - def.minH);
        const windows = [];
        const cols = Math.floor(w / 11);
        const rows = Math.floor(h / 15);
        for (let c = 0; c < cols; c += 1) for (let r = 0; r < rows; r += 1) {
          if (rng() < def.lit) windows.push({ x: 4 + c * 11, y: 6 + r * 15 });
        }
        buildings.push({ x, w, h, windows });
        x += w + 2 + rng() * 10;
      }
      this.layers.push({ ...def, buildings });
    }
  }

  draw(ctx, camX, time) {
    // Sky: dusk gradient with a low sun-glow band.
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, '#171a38');
    grad.addColorStop(0.55, '#3a2350');
    grad.addColorStop(0.8, '#8a3b5c');
    grad.addColorStop(1, '#c95d4e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    for (const s of this.stars) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time * 0.001 + s.tw);
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;

    // The moon, low and large.
    ctx.fillStyle = '#f6ead2';
    ctx.beginPath();
    ctx.arc(792 + camX * 0.01, 92, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,180,150,0.5)';
    ctx.beginPath();
    ctx.arc(780 + camX * 0.01, 84, 7, 0, Math.PI * 2);
    ctx.arc(804 + camX * 0.01, 104, 5, 0, Math.PI * 2);
    ctx.fill();

    const factors = [0.015, 0.035, 0.06];
    this.layers.forEach((layer, li) => {
      const off = camX * factors[li];
      ctx.fillStyle = layer.color;
      for (const b of layer.buildings) {
        ctx.fillRect(b.x + off, layer.base - b.h, b.w, b.h);
      }
      ctx.fillStyle = layer.win;
      for (const b of layer.buildings) {
        for (const win of b.windows) ctx.fillRect(b.x + off + win.x, layer.base - b.h + win.y, 5, 7);
      }
    });
  }
}

/** The rooftop the fight happens on, plus its props. */
export function drawStage(ctx, time) {
  // Slab: top surface, then the building's face below it.
  ctx.fillStyle = '#2a2f45';
  ctx.fillRect(0, FLOOR_Y, VIEW_W, 14);
  ctx.fillStyle = '#171b2e';
  ctx.fillRect(0, FLOOR_Y + 14, VIEW_W, VIEW_H - FLOOR_Y - 14);
  // Neon edge strip, gently pulsing.
  const pulse = 0.75 + 0.25 * Math.sin(time * 0.004);
  ctx.fillStyle = `rgba(25, 194, 216, ${pulse})`;
  ctx.fillRect(0, FLOOR_Y, VIEW_W, 3);
  // Expansion joints on the roof surface.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let x = 60; x < VIEW_W; x += 120) ctx.fillRect(x, FLOOR_Y + 5, 2, 6);

  // Water tower silhouette, left.
  ctx.fillStyle = '#0d1122';
  ctx.fillRect(58, FLOOR_Y - 96, 8, 96);
  ctx.fillRect(102, FLOOR_Y - 96, 8, 96);
  ctx.beginPath();
  ctx.moveTo(48, FLOOR_Y - 92);
  ctx.lineTo(120, FLOOR_Y - 92);
  ctx.lineTo(110, FLOOR_Y - 138);
  ctx.lineTo(58, FLOOR_Y - 138);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(44, FLOOR_Y - 136);
  ctx.lineTo(84, FLOOR_Y - 162);
  ctx.lineTo(124, FLOOR_Y - 136);
  ctx.closePath();
  ctx.fill();

  // Antenna with a blinking beacon, right.
  ctx.fillRect(884, FLOOR_Y - 120, 5, 120);
  ctx.fillRect(872, FLOOR_Y - 96, 29, 4);
  ctx.fillRect(876, FLOOR_Y - 66, 21, 4);
  const blink = Math.sin(time * 0.005) > 0.4;
  ctx.fillStyle = blink ? '#ff4757' : '#5c1620';
  ctx.beginPath();
  ctx.arc(886, FLOOR_Y - 126, 4, 0, Math.PI * 2);
  ctx.fill();

  // An AC unit the fighters pass in front of.
  ctx.fillStyle = '#11152a';
  ctx.fillRect(452, FLOOR_Y - 26, 56, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(458, FLOOR_Y - 20, 44, 3);
  ctx.fillRect(458, FLOOR_Y - 13, 44, 3);
}

/** Health bars, names, round pips and the round timer. */
export function drawHud(ctx, state, hud) {
  const barW = 380;
  const barH = 20;
  const y = 22;
  drawBar(ctx, 28, y, barW, barH, state.fighters[0], hud.shown[0], false);
  drawBar(ctx, VIEW_W - 28 - barW, y, barW, barH, state.fighters[1], hud.shown[1], true);

  ctx.textAlign = 'left';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#e8f6ff';
  ctx.fillText(FIGHTERS[0].name, 30, y + barH + 20);
  ctx.textAlign = 'right';
  ctx.fillText(FIGHTERS[1].name, VIEW_W - 30, y + barH + 20);
  ctx.textAlign = 'center';

  drawPips(ctx, 150, y + barH + 14, state.wins[0], false);
  drawPips(ctx, VIEW_W - 150, y + barH + 14, state.wins[1], true);

  // Timer plate.
  const seconds = Math.ceil(state.timerTicks / 60);
  ctx.fillStyle = 'rgba(10,12,26,0.85)';
  roundRect(ctx, VIEW_W / 2 - 34, 14, 68, 42, 8);
  ctx.fill();
  ctx.strokeStyle = seconds <= 10 && state.phase === 'fight' ? '#ff4757' : '#3d4a7a';
  ctx.lineWidth = 2;
  roundRect(ctx, VIEW_W / 2 - 34, 14, 68, 42, 8);
  ctx.stroke();
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillStyle = seconds <= 10 && state.phase === 'fight' ? '#ff6b81' : '#ffffff';
  ctx.fillText(String(Math.max(0, seconds)), VIEW_W / 2, 48);

  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232,246,255,0.75)';
  ctx.fillText(`ROUND ${state.round}`, VIEW_W / 2, 76);
}

function drawBar(ctx, x, y, w, h, fighter, shown, flip) {
  ctx.fillStyle = 'rgba(10,12,26,0.85)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  const hpFrac = Math.max(0, fighter.hp / MAX_HP);
  const ghostFrac = Math.max(hpFrac, Math.max(0, shown / MAX_HP));
  const draw = (frac, color) => {
    if (frac <= 0) return;
    ctx.fillStyle = color;
    const fw = w * frac;
    ctx.fillRect(flip ? x + w - fw : x, y, fw, h);
  };
  draw(1, '#3a0f18'); // the empty trough
  draw(ghostFrac, '#e8e3d5'); // damage ghost, drains slowly in the glue
  draw(hpFrac, fighter.hp > 30 ? '#37d67a' : '#ffb03a');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x, y, w, 5);
}

function drawPips(ctx, cx, cy, wins, flip) {
  for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
    const x = flip ? cx - i * 20 : cx + i * 20;
    ctx.beginPath();
    ctx.arc(x, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = i < wins ? '#ffd23e' : 'rgba(255,255,255,0.18)';
    ctx.fill();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** One fighter, posed from its simulation state. Drawn facing +x; the
 *  caller flips with the fighter's facing so poses only exist once. */
export function drawFighter(ctx, f, palette, time) {
  // Ground shadow, tighter as the fighter rises.
  const air = Math.max(0, FLOOR_Y - f.y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, FLOOR_Y + 8, Math.max(12, 30 - air * 0.08), 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.face, 1);

  if (f.state === 'ko') {
    // Flat on the roof: body along the ground, head to the front.
    ctx.rotate(0.06 * Math.sin(Math.min(f.t, 20) * 0.3));
    ctx.fillStyle = palette.pants;
    ctx.fillRect(-34, -13, 40, 11); // legs
    ctx.fillStyle = palette.shoe;
    ctx.fillRect(2, -13, 10, 11);
    ctx.fillStyle = palette.jacket;
    roundRect(ctx, -2, -17, 36, 15, 5);
    ctx.fill();
    ctx.fillStyle = palette.skin;
    ctx.beginPath();
    ctx.arc(44, -10, 10, 0, Math.PI * 2);
    ctx.fill();
    drawHair(ctx, palette, 44, -10, 'down');
    ctx.restore();
    return;
  }

  const crouch = f.state === 'crouch' || f.state === 'block';
  const hipY = crouch ? -34 : -48;
  const shoulderY = crouch ? -62 : -80;
  const lean = f.state === 'hit' ? -0.16 : f.state === 'heavy' ? windup(f) * 0.14 : 0.04;
  const bounce = f.state === 'win' ? Math.abs(Math.sin(f.t * 0.18)) * 7 : 0;

  ctx.translate(0, -bounce);
  ctx.rotate(lean);

  // Legs: back leg and front leg, swung by the walk cycle or the pose.
  const stride = f.state === 'walk' ? Math.sin(f.walkPhase * 6) * 13 : 0;
  const legSwing = f.y < FLOOR_Y ? 8 : stride;
  limb(ctx, -3, hipY, -6 - legSwing * 0.4, hipY + 22, -7 - legSwing, 0, palette.pants, 9);
  limb(ctx, 4, hipY, 7 + legSwing * 0.4, hipY + 22, 8 + legSwing, 0, palette.pants, 9);
  ctx.fillStyle = palette.shoe;
  ctx.fillRect(-13 - legSwing, -5, 13, 6);
  ctx.fillRect(2 + legSwing, -5, 13, 6);

  // Torso: the jacket, with its trim stripe.
  ctx.fillStyle = palette.jacket;
  roundRect(ctx, -13, shoulderY, 27, hipY - shoulderY + 6, 7);
  ctx.fill();
  ctx.fillStyle = palette.trim;
  ctx.fillRect(-13, shoulderY + 9, 27, 4);

  // Back arm: guards the chin.
  limb(ctx, -6, shoulderY + 5, -13, shoulderY + 20, -6, shoulderY + 30, palette.jacket, 8);
  glove(ctx, -6, shoulderY + 31, palette.trim);

  // Front arm: the one that punches. Extension follows the attack's frames.
  const ext = attackExtension(f);
  const fistX = 12 + ext * 34;
  const fistY = shoulderY + 12 - (f.state === 'heavy' ? ext * 4 : 0);
  if (f.state === 'block') {
    limb(ctx, 8, shoulderY + 5, 16, shoulderY + 16, 13, shoulderY + 30, palette.jacket, 8);
    glove(ctx, 13, shoulderY + 31, palette.trim);
    limb(ctx, 2, shoulderY + 6, 12, shoulderY + 22, 9, shoulderY + 36, palette.jacket, 8);
    glove(ctx, 9, shoulderY + 37, palette.trim);
  } else {
    limb(ctx, 8, shoulderY + 5, 14 + ext * 16, shoulderY + 14, fistX, fistY, palette.jacket, 8);
    glove(ctx, fistX + 3, fistY, palette.trim);
  }

  // Head and hair.
  const headX = 3;
  const headY = shoulderY - 12;
  ctx.fillStyle = palette.skin;
  ctx.beginPath();
  ctx.arc(headX, headY, 11, 0, Math.PI * 2);
  ctx.fill();
  drawHair(ctx, palette, headX, headY, hairStyle(palette));
  // Eye: a single determined dot, plus a flail star when stunned.
  ctx.fillStyle = '#14141c';
  if (f.state === 'hit') {
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('×', headX + 5, headY + 3);
  } else {
    ctx.beginPath();
    ctx.arc(headX + 5, headY - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Hit sparks live in world space, drawn unflipped.
  void time;
}

function hairStyle(palette) {
  return palette.hair === '#ffd23e' ? 'mohawk' : 'flat';
}

function drawHair(ctx, palette, x, y, style) {
  ctx.fillStyle = palette.hair;
  if (style === 'mohawk') {
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 8);
    ctx.lineTo(x - 1, y - 20);
    ctx.lineTo(x + 2, y - 10);
    ctx.lineTo(x + 5, y - 19);
    ctx.lineTo(x + 7, y - 8);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'down') {
    ctx.beginPath();
    ctx.arc(x, y - 2, 10, Math.PI, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(x, y - 2, 11, Math.PI * 1.05, Math.PI * 1.95);
    ctx.lineTo(x + 10, y - 4);
    ctx.lineTo(x - 10, y - 4);
    ctx.closePath();
    ctx.fill();
  }
}

/** A thick two-segment limb from shoulder/hip to hand/foot. */
function limb(ctx, x0, y0, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function glove(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 6.5, 0, Math.PI * 2);
  ctx.fill();
}

/** -0.35 (wound back) .. 1 (fully extended) across an attack's frames. */
function attackExtension(f) {
  if (f.state !== 'light' && f.state !== 'heavy') return 0;
  const startup = f.state === 'light' ? 5 : 12;
  const active = f.state === 'light' ? 4 : 5;
  const recovery = f.state === 'light' ? 8 : 17;
  if (f.t < startup) return f.state === 'heavy' ? -0.35 * (f.t / startup) : 0.15 * (f.t / startup);
  if (f.t < startup + active) return 1;
  const back = (f.t - startup - active) / recovery;
  return Math.max(0, 1 - back);
}

function windup(f) {
  if (f.state !== 'heavy') return 0;
  return f.t < 12 ? f.t / 12 : Math.max(0, 1 - (f.t - 12) / 10);
}

/** Sparks: short-lived star particles, fading over their life. */
export function drawSparks(ctx, state) {
  for (const s of state.sparks) {
    ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Big centre announcements driven by the match phase. */
export function drawAnnouncement(ctx, state) {
  ctx.textAlign = 'center';
  if (state.phase === 'intro') {
    if (state.phaseT < 62) {
      banner(ctx, `ROUND ${state.round}`, 62, '#ffffff');
    } else {
      banner(ctx, 'FIGHT!', 74, '#ffd23e');
    }
  } else if (state.phase === 'ko' && state.phaseT < 90) {
    banner(ctx, 'K.O.!', 92, '#ff4757');
  } else if (state.phase === 'roundEnd' && state.phaseT < 80) {
    banner(ctx, 'TIME UP', 62, '#ffffff');
  }
}

function banner(ctx, text, size, color) {
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(8,10,22,0.9)';
  ctx.strokeText(text, VIEW_W / 2, 218);
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW_W / 2, 218);
}

/** The title screen: logo, the two fighters squaring up, and the menu. */
export function drawTitle(ctx, skyline, demo, time) {
  const camX = Math.sin(time * 0.0002) * 30;
  skyline.draw(ctx, camX, time);
  drawStage(ctx, time);
  drawFighter(ctx, demo.fighters[0], FIGHTERS[0], time);
  drawFighter(ctx, demo.fighters[1], FIGHTERS[1], time);

  ctx.textAlign = 'center';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(8,10,22,0.92)';
  ctx.strokeText('ROOFTOP CLASH', VIEW_W / 2, 128);
  const grad = ctx.createLinearGradient(0, 70, 0, 130);
  grad.addColorStop(0, '#8ef4ff');
  grad.addColorStop(0.55, '#19c2d8');
  grad.addColorStop(1, '#f2622e');
  ctx.fillStyle = grad;
  ctx.fillText('ROOFTOP CLASH', VIEW_W / 2, 128);

  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a3';
  ctx.fillText('A SAME-SCREEN FIGHTING GAME FOR ONE OR TWO PLAYERS', VIEW_W / 2, 162);

  if (Math.sin(time * 0.005) > -0.25) {
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PRESS 1 — FIGHT THE CPU      ·      PRESS 2 — TWO PLAYERS', VIEW_W / 2, 236);
  }

  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232,246,255,0.92)';
  ctx.fillText('PLAYER 1 · VOLT — A/D move · W jump · S block · F light · G heavy', VIEW_W / 2, 500);
  ctx.fillText('PLAYER 2 · EMBER — ←/→ move · ↑ jump · ↓ block · , light · . heavy', VIEW_W / 2, 524);
}

/** The end-of-match screen over the frozen final frame. */
export function drawWin(ctx, state, time) {
  ctx.fillStyle = 'rgba(6,8,18,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const winner = state.wins[0] >= ROUNDS_TO_WIN ? 0 : 1;
  ctx.textAlign = 'center';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(8,10,22,0.92)';
  const label = `${FIGHTERS[winner].name} WINS`;
  ctx.strokeText(label, VIEW_W / 2, 200);
  ctx.fillStyle = winner === 0 ? '#8ef4ff' : '#ffb03a';
  ctx.fillText(label, VIEW_W / 2, 200);
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.mode === 'cpu'
    ? (winner === 0 ? 'You took the roof. The city is yours tonight.' : 'The CPU keeps the roof — run it back.')
    : 'Best of three rounds. Bragging rights settled.', VIEW_W / 2, 234);
  if (Math.sin(time * 0.005) > -0.25) {
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a3';
    ctx.fillText('PRESS R — REMATCH      ·      PRESS ENTER — TITLE', VIEW_W / 2, 268);
  }
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,8,18,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', VIEW_W / 2, 250);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232,246,255,0.9)';
  ctx.fillText('P or Esc to resume · M mutes the sound', VIEW_W / 2, 284);
}
