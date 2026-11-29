// Rooftop Clash — page glue: canvas, the screen flow (title -> match ->
// win), the fixed-tick loop, sound dispatch, and the deterministic
// screenshot scenes behind ?shot=start|play|end&seed=N.

import { FIGHTERS, FLOOR_Y, TICK, VIEW_H, VIEW_W, makeRng } from './config.js';
import { Sfx } from './audio.js';
import { Keyboard, idleIntent, intentP1, intentP2 } from './input.js';
import { aiIntent, createMatch, startRound, stepMatch } from './fight.js';
import { Skyline, drawAnnouncement, drawFighter, drawHud, drawPaused, drawSparks, drawStage, drawTitle, drawWin } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - VIEW_W * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - VIEW_H * scale) / 2)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const kb = new Keyboard(window);
const sfx = new Sfx();
const skyline = new Skyline(makeRng(20261129));

let screen = 'title'; // 'title' | 'match'
let paused = false;
let match = createMatch(1, 'cpu');
let rng = makeRng(1);
let demo = makeDemo(7);
const hud = { shown: [100, 100] };

function makeDemo(seed) {
  const m = createMatch(seed, 'versus');
  m.phase = 'fight';
  m.phaseT = 0;
  return { state: m, rng: makeRng(seed * 31 + 5) };
}

/** A gentle brain for the title-screen backdrop fight: close in, trade
 *  light blows, never finish anyone (health is topped up off-screen). */
function demoIntent(state, idx, rng) {
  const me = state.fighters[idx];
  const foe = state.fighters[1 - idx];
  const intent = idleIntent();
  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  if (me.state === 'hit' || me.state === 'block') return intent;
  if (dist > 92) intent[toward] = true;
  else if (rng() < 0.10) intent.light = true;
  else if (rng() < 0.03) intent.heavy = true;
  else if (rng() < 0.02) intent.jump = true;
  return intent;
}

function stepDemo() {
  const s = demo.state;
  if (s.phase !== 'fight' || s.timerTicks < 900 || s.fighters[0].hp < 45 || s.fighters[1].hp < 45) {
    demo = makeDemo(7 + Math.floor(performance.now() % 500));
    return;
  }
  stepMatch(s, [demoIntent(s, 0, demo.rng), demoIntent(s, 1, demo.rng)], demo.rng);
}

function beginMatch(mode) {
  const seed = (Date.now() % 100000) + 1;
  match = createMatch(seed, mode);
  rng = makeRng(seed);
  hud.shown = [100, 100];
  screen = 'match';
  paused = false;
  sfx.unlock();
  sfx.select();
  announce(`Round 1. ${FIGHTERS[0].name} versus ${FIGHTERS[1].name}.`);
}

function announce(text) {
  if (status) status.textContent = text;
}

let lastPhase = '';
let lastRound = 0;
function watchAnnouncements() {
  if (match.phase !== lastPhase || match.round !== lastRound) {
    lastPhase = match.phase;
    lastRound = match.round;
    if (match.phase === 'intro') announce(`Round ${match.round}.`);
    if (match.phase === 'fight') announce('Fight!');
    if (match.phase === 'ko') announce('K.O.!');
    if (match.phase === 'matchEnd') {
      announce(`${FIGHTERS[match.wins[0] >= 2 ? 0 : 1].name} wins the match.`);
    }
  }
}

function playEvents() {
  for (const ev of match.events) {
    if (ev === 'swing') sfx.swing();
    else if (ev === 'swingHeavy') sfx.swingHeavy();
    else if (ev === 'hitLight') sfx.hitLight();
    else if (ev === 'hitHeavy') sfx.hitHeavy();
    else if (ev === 'block') sfx.blocked();
    else if (ev === 'jump') sfx.jump();
    else if (ev === 'bell') sfx.bell();
    else if (ev === 'ko') sfx.ko();
  }
}

function stepOnce() {
  if (screen === 'title') {
    stepDemo();
    kb.endTick();
    return;
  }
  if (kb.pressed.has('KeyM')) {
    sfx.muted = !sfx.muted;
  }
  if ((kb.pressed.has('KeyP') || kb.pressed.has('Escape')) && match.phase !== 'matchEnd') {
    paused = !paused;
    kb.endTick();
    return;
  }
  if (paused) {
    kb.endTick();
    return;
  }
  if (match.phase === 'matchEnd') {
    if (kb.pressed.has('KeyR')) beginMatch(match.mode);
    else if (kb.pressed.has('Enter')) screen = 'title';
    kb.endTick();
    return;
  }
  const p1 = intentP1(kb);
  const p2 = match.mode === 'cpu' ? aiIntent(match, rng) : intentP2(kb);
  stepMatch(match, [p1, p2], rng);
  playEvents();
  watchAnnouncements();
  // The damage ghost drains toward the real health a beat behind.
  for (let i = 0; i < 2; i += 1) {
    const hp = match.fighters[i].hp;
    if (hud.shown[i] > hp) hud.shown[i] = Math.max(hp, hud.shown[i] - 0.45);
    else hud.shown[i] = hp;
  }
  kb.endTick();
}

function handleTitleKeys() {
  if (kb.pressed.has('Digit1') || kb.pressed.has('Enter')) beginMatch('cpu');
  else if (kb.pressed.has('Digit2')) beginMatch('versus');
}

function draw(time) {
  ctx.save();
  if (screen === 'title') {
    drawTitle(ctx, skyline, demo.state, time);
  } else {
    const mid = (match.fighters[0].x + match.fighters[1].x) / 2;
    const camX = (VIEW_W / 2 - mid) * 0.14;
    if (match.shake > 0) {
      ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
    }
    skyline.draw(ctx, camX, time);
    drawStage(ctx, time);
    // Draw the farther fighter first so overlaps read naturally.
    const order = match.fighters[0].x < match.fighters[1].x ? [0, 1] : [1, 0];
    for (const i of order) drawFighter(ctx, match.fighters[i], FIGHTERS[i], time);
    drawSparks(ctx, match);
    drawHud(ctx, match, hud);
    drawAnnouncement(ctx, match);
    if (match.phase === 'matchEnd') drawWin(ctx, match, time);
    if (paused) drawPaused(ctx);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Screenshot scenes: with ?shot=..., stage one deterministic frame, draw it
// once, and flag readiness. No loop runs, so the capture is exact.

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

function stageShot(name, shotSeed) {
  if (name === 'play') {
    const m = createMatch(shotSeed, 'versus');
    const r = makeRng(shotSeed * 97 + 13);
    m.phase = 'fight';
    m.phaseT = 0;
    for (let i = 0; i < 330; i += 1) {
      stepMatch(m, [demoIntent(m, 0, r), demoIntent(m, 1, r)], r);
      if (m.phase !== 'fight') break;
    }
    // Keep the sim's scoreline, but pose the frame itself: a heavy blow
    // landing right now reads as a fighting game at a glance, where the
    // sim's random 330th tick might catch both fighters standing still.
    const [a, b] = m.fighters;
    m.phase = 'fight';
    a.hp = Math.min(a.hp, 91);
    b.hp = Math.min(b.hp, 82);
    a.x = 400; a.y = FLOOR_Y; a.state = 'heavy'; a.t = 13; a.face = 1; a.hasHit = true;
    b.x = 488; b.y = FLOOR_Y; b.state = 'hit'; b.t = 2; b.stun = 18; b.face = -1;
    m.sparks = [];
    for (let i = 0; i < 18; i += 1) {
      const ang = r() * Math.PI * 2;
      const vx = Math.cos(ang) * 3.6;
      const vy = Math.sin(ang) * 3.6 - 1;
      const travel = r() * 5; // as if a few ticks old, so the burst has spread
      m.sparks.push({ x: 464 + vx * travel, y: 390 + vy * travel, vx, vy, life: 18, maxLife: 22, color: i % 3 === 0 ? '#fff3b0' : '#ffb03a', size: 2.4 + r() * 1.6 });
    }
    m.timerTicks = 47 * 60;
    return { screen: 'match', state: m };
  }
  if (name === 'end') {
    const m = createMatch(shotSeed, 'versus');
    m.phase = 'matchEnd';
    m.round = 3;
    m.wins = [2, 1];
    m.fighters[0].state = 'win';
    m.fighters[0].x = 430;
    m.fighters[1].state = 'ko';
    m.fighters[1].hp = 0;
    m.fighters[1].x = 560;
    m.timerTicks = 31 * 60;
    return { screen: 'match', state: m };
  }
  const d = makeDemo(shotSeed * 7 + 3);
  for (let i = 0; i < 150; i += 1) {
    stepMatch(d.state, [demoIntent(d.state, 0, d.rng), demoIntent(d.state, 1, d.rng)], d.rng);
  }
  d.state.fighters[0].x = 268;
  d.state.fighters[1].x = 692;
  for (const f of d.state.fighters) { f.state = 'idle'; f.t = 0; f.hp = 100; }
  return { screen: 'title', state: d.state };
}

if (shot !== null) {
  const staged = stageShot(shot, seed);
  screen = staged.screen;
  if (staged.screen === 'title') demo = { state: staged.state, rng: makeRng(seed) };
  else {
    match = staged.state;
    hud.shown = [match.fighters[0].hp, match.fighters[1].hp];
  }
  draw(1400);
  window.__shotReady = true;
} else {
  // The live game: a fixed-tick loop behind requestAnimationFrame.
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= TICK) {
      if (screen === 'title') handleTitleKeys();
      stepOnce();
      acc -= TICK;
    }
    draw(now);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// A small handle for the smoke test (and curious players in devtools).
window.__clash = {
  get screen() { return screen; },
  get state() { return match; },
  start: beginMatch,
  stepMatch,
  startRound,
};
