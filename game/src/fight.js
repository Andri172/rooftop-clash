// Rooftop Clash — the match simulation. Pure state and fixed ticks: no DOM,
// no canvas, no clock. The same intents and seed always produce the same
// match, which is what makes the screenshot scenes and the smoke test
// trustworthy. Sound is decoupled: stepMatch appends event names to
// state.events and the glue plays them.

import {
  ATTACKS, BODY_H, BODY_W, CHIP, CROUCH_H, FLOOR_Y, GRAVITY, JUMP_VEL,
  MAX_HP, ROUNDS_TO_WIN, ROUND_SECONDS, STAGE_LEFT, STAGE_RIGHT, WALK_SPEED,
} from './config.js';
import { idleIntent } from './input.js';

function makeFighter(x, face) {
  return {
    x, y: FLOOR_Y, vx: 0, vy: 0, face,
    hp: MAX_HP,
    state: 'idle', // idle | walk | jump | crouch | light | heavy | hit | block | ko | win
    t: 0, // ticks spent in the current state
    stun: 0, // ticks a hit or a blocked hit keeps this fighter locked
    hasHit: false, // the current attack has already connected
    walkPhase: 0, // advances while walking; the renderer swings the legs
  };
}

export function createMatch(seed, mode) {
  const state = {
    seed, mode, // 'cpu' (1 player vs AI) or 'versus' (2 players)
    phase: 'intro', // intro | fight | ko | roundEnd | matchEnd
    phaseT: 0,
    round: 1,
    wins: [0, 0],
    timerTicks: ROUND_SECONDS * 60,
    fighters: [makeFighter(300, 1), makeFighter(660, -1)],
    sparks: [],
    shake: 0,
    hitstop: 0,
    events: [],
    ai: { thinkAt: 0, plan: 'approach', planT: 0, blockT: 0 },
    lastLoser: -1,
  };
  return state;
}

/** Reset both fighters for the next round; keeps the score. */
export function startRound(state) {
  state.fighters = [makeFighter(300, 1), makeFighter(660, -1)];
  state.sparks = [];
  state.timerTicks = ROUND_SECONDS * 60;
  state.hitstop = 0;
  state.shake = 0;
  state.phase = 'intro';
  state.phaseT = 0;
  state.lastLoser = -1;
  state.ai = { thinkAt: 0, plan: 'approach', planT: 0, blockT: 0 };
}

const INTRO_TICKS = 100;
const KO_TICKS = 130;
const END_TICKS = 120;

function awardRound(state, winner) {
  if (winner >= 0) state.wins[winner] += 1;
  if (winner >= 0 && state.wins[winner] >= ROUNDS_TO_WIN) {
    state.phase = 'matchEnd';
    state.fighters[winner].state = 'win';
    state.fighters[winner].t = 0;
  } else {
    state.round += 1;
    startRound(state);
  }
}

/**
 * Advance the match one tick. `intents` is [intentP1, intentP2]; in 'cpu'
 * mode the caller passes the AI's intent for player 2.
 */
export function stepMatch(state, intents, rng) {
  state.events.length = 0;
  updateSparks(state);
  if (state.shake > 0.2) state.shake *= 0.86; else state.shake = 0;
  state.phaseT += 1;

  if (state.phase === 'intro') {
    if (state.phaseT >= INTRO_TICKS) {
      state.phase = 'fight';
      state.phaseT = 0;
      state.events.push('bell');
    }
    return;
  }
  if (state.phase === 'ko') {
    stepFighter(state, 0, idleIntent(), rng);
    stepFighter(state, 1, idleIntent(), rng);
    if (state.phaseT >= KO_TICKS) awardRound(state, 1 - state.lastLoser);
    return;
  }
  if (state.phase === 'roundEnd') {
    if (state.phaseT >= END_TICKS) {
      const [a, b] = state.fighters;
      awardRound(state, a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1);
    }
    return;
  }
  if (state.phase !== 'fight') return;

  if (state.hitstop > 0) {
    state.hitstop -= 1;
    return;
  }

  state.currentIntents = intents;
  state.timerTicks -= 1;
  if (state.timerTicks <= 0) {
    state.timerTicks = 0;
    state.phase = 'roundEnd';
    state.phaseT = 0;
    return;
  }

  stepFighter(state, 0, intents[0], rng);
  stepFighter(state, 1, intents[1], rng);
  pushApart(state);
  resolveHits(state, rng);

  for (let i = 0; i < 2; i += 1) {
    if (state.fighters[i].hp <= 0) {
      state.fighters[i].hp = 0;
      state.fighters[i].state = 'ko';
      state.fighters[i].t = 0;
      state.lastLoser = i;
      state.phase = 'ko';
      state.phaseT = 0;
      state.shake = 11;
      state.events.push('ko');
      break;
    }
  }
}

/** Is this fighter holding a guard right now (crouch, or backing away)? */
function isDefending(state, idx, intent) {
  const me = state.fighters[idx];
  const foe = state.fighters[1 - idx];
  if (me.y < FLOOR_Y) return false;
  if (intent.crouch) return true;
  const away = foe.x > me.x ? intent.left : intent.right;
  return away && (me.state === 'idle' || me.state === 'walk');
}

function stepFighter(state, idx, intent, rng) {
  const me = state.fighters[idx];
  const foe = state.fighters[1 - idx];
  me.t += 1;
  const grounded = me.y >= FLOOR_Y;

  // States that run their course without steering.
  if (me.state === 'hit' || me.state === 'block') {
    if (me.t >= me.stun) { me.state = 'idle'; me.t = 0; }
    applyPhysics(state, me);
    return;
  }
  if (me.state === 'ko' || me.state === 'win') {
    applyPhysics(state, me);
    return;
  }
  if (me.state === 'light' || me.state === 'heavy') {
    const data = ATTACKS[me.state];
    if (me.t === data.startup) state.events.push(me.state === 'light' ? 'swing' : 'swingHeavy');
    // A step-in during the wind-up: attacks carry the fighter toward the
    // opponent, so a swing thrown at the edge of range still threatens.
    if (me.t < data.startup && me.y >= FLOOR_Y) me.vx = me.face * (me.state === 'light' ? 0.85 : 1.25);
    if (me.t >= data.startup + data.active + data.recovery) { me.state = 'idle'; me.t = 0; }
    applyPhysics(state, me);
    return;
  }

  // Free states: idle, walk, crouch, jump — the player steers.
  if (!grounded || me.state === 'jump') {
    if (intent.light) return startAttack(state, me, 'light');
    if (intent.heavy) return startAttack(state, me, 'heavy');
    me.vx = (intent.left ? -WALK_SPEED : 0) + (intent.right ? WALK_SPEED : 0);
    applyPhysics(state, me);
    if (me.y >= FLOOR_Y) { me.state = 'idle'; me.t = 0; }
    return;
  }

  // Grounded: face the opponent whenever free to do so.
  me.face = foe.x >= me.x ? 1 : -1;

  if (intent.light) return startAttack(state, me, 'light');
  if (intent.heavy) return startAttack(state, me, 'heavy');
  if (intent.jump) {
    me.vy = JUMP_VEL;
    me.vx = (intent.left ? -WALK_SPEED : 0) + (intent.right ? WALK_SPEED : 0);
    me.state = 'jump';
    me.t = 0;
    state.events.push('jump');
    applyPhysics(state, me);
    return;
  }
  if (intent.crouch) {
    me.state = 'crouch';
    me.vx = 0;
    applyPhysics(state, me);
    return;
  }
  const move = (intent.left ? -1 : 0) + (intent.right ? 1 : 0);
  me.vx = move * WALK_SPEED;
  me.state = move === 0 ? 'idle' : 'walk';
  if (move !== 0) me.walkPhase += 0.16;
  applyPhysics(state, me);
}

function startAttack(state, me, kind) {
  me.state = kind;
  me.t = 0;
  me.hasHit = false;
  if (me.y >= FLOOR_Y) me.vx = 0;
  applyPhysics(state, me);
}

function applyPhysics(state, me) {
  me.x += me.vx;
  me.y += me.vy;
  if (me.y < FLOOR_Y) me.vy += GRAVITY;
  if (me.y >= FLOOR_Y) {
    me.y = FLOOR_Y;
    me.vy = 0;
    if (me.state !== 'ko') me.vx *= 0.6; // ground friction outside attacks
  }
  if (me.x < STAGE_LEFT) me.x = STAGE_LEFT;
  if (me.x > STAGE_RIGHT) me.x = STAGE_RIGHT;
}

/** Two bodies cannot share the same rooftop: push overlapping fighters apart. */
function pushApart(state) {
  const [a, b] = state.fighters;
  const overlap = BODY_W - Math.abs(a.x - b.x);
  if (overlap > 0 && Math.abs(a.y - b.y) < BODY_H) {
    const dir = a.x <= b.x ? 1 : -1;
    a.x -= (dir * overlap) / 2;
    b.x += (dir * overlap) / 2;
    a.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, a.x));
    b.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, b.x));
  }
}

/** The active frames of an attack: does its fist reach the other body? */
function resolveHits(state, rng) {
  for (let atk = 0; atk < 2; atk += 1) {
    const me = state.fighters[atk];
    const foe = state.fighters[1 - atk];
    if (me.state !== 'light' && me.state !== 'heavy') continue;
    const data = ATTACKS[me.state];
    if (me.hasHit || me.t < data.startup || me.t >= data.startup + data.active) continue;
    if (foe.state === 'ko') continue;

    const fistX = me.x + me.face * (BODY_W / 2 + data.reach / 2);
    const fistHalf = data.reach / 2;
    const foeH = foe.state === 'crouch' ? CROUCH_H : BODY_H;
    const overlapX = Math.abs(fistX - foe.x) < fistHalf + BODY_W / 2;
    const overlapY = me.y - BODY_H / 2 > foe.y - foeH - 14 && me.y - BODY_H / 2 < foe.y + 14;
    if (!overlapX || !overlapY) continue;

    me.hasHit = true;
    const foeIntent = state.currentIntents ? state.currentIntents[1 - atk] : idleIntent();
    const sparkX = foe.x - me.face * BODY_W * 0.4;
    const sparkY = foe.y - foeH * 0.62;

    if (isDefending(state, 1 - atk, foeIntent)) {
      foe.hp -= CHIP;
      foe.state = 'block';
      foe.stun = data.blockstun;
      foe.t = 0;
      foe.vx = me.face * data.push * 0.7;
      spawnSparks(state, sparkX, sparkY, 6, '#ffe9a3', 2.6, rng);
      state.events.push('block');
    } else {
      foe.hp -= data.damage;
      foe.state = 'hit';
      foe.stun = data.stun;
      foe.t = 0;
      foe.vx = me.face * data.push;
      if (data.lift !== 0 && foe.y >= FLOOR_Y) foe.vy = data.lift;
      state.hitstop = data.hitstop;
      if (me.state === 'heavy') state.shake = Math.max(state.shake, 6);
      spawnSparks(state, sparkX, sparkY, me.state === 'heavy' ? 16 : 10, me.state === 'heavy' ? '#ffb03a' : '#fff3b0', me.state === 'heavy' ? 4.4 : 3.2, rng);
      state.events.push(me.state === 'heavy' ? 'hitHeavy' : 'hitLight');
    }
  }
}

function spawnSparks(state, x, y, count, color, power, rng) {
  for (let i = 0; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const speed = (0.3 + rng() * 0.7) * power;
    state.sparks.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1,
      life: 14 + Math.floor(rng() * 12),
      maxLife: 26,
      color,
      size: 1.5 + rng() * 2.5,
    });
  }
  if (state.sparks.length > 240) state.sparks.splice(0, state.sparks.length - 240);
}

function updateSparks(state) {
  for (let i = state.sparks.length - 1; i >= 0; i -= 1) {
    const s = state.sparks[i];
    s.x += s.vx;
    s.y += s.vy;
    s.vy += 0.25;
    s.life -= 1;
    if (s.life <= 0) state.sparks.splice(i, 1);
  }
}

// ---------------------------------------------------------------------------
// The CPU opponent: a small brain that re-plans a few times a second. It
// walks in, strikes when in reach, guards when a swing is coming, and
// sometimes leaps in or backs off after a hit so fights do not flatline.
// Round 2 and 3 it thinks faster and swings heavier.

export function aiIntent(state, rng) {
  const ai = state.ai;
  const me = state.fighters[1];
  const foe = state.fighters[0];
  const intent = idleIntent();
  if (state.phase !== 'fight' || me.state === 'ko') return intent;

  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  const away = foe.x > me.x ? 'left' : 'right';
  const tick = state.phaseT + state.round * 100000;

  if (ai.blockT > 0) {
    ai.blockT -= 1;
    intent.crouch = true;
    return intent;
  }

  // Guard on reaction: the opponent's swing is starting and we are close.
  const foeSwinging = (foe.state === 'light' || foe.state === 'heavy') && foe.t < ATTACKS[foe.state].startup + 2;
  if (foeSwinging && dist < 150 && rng() < 0.06 + state.round * 0.02) {
    ai.blockT = 12 + Math.floor(rng() * 8);
    intent.crouch = true;
    return intent;
  }

  if (tick >= ai.thinkAt) {
    const aggression = 0.55 + state.round * 0.12;
    ai.thinkAt = tick + 12 + Math.floor(rng() * 10) - state.round * 2;
    if (dist > 190) ai.plan = rng() < 0.16 ? 'jumpin' : 'approach';
    else if (dist > 96) ai.plan = rng() < aggression ? 'approach' : 'strafe';
    else ai.plan = rng() < 0.82 ? 'attack' : 'retreat';
    ai.planT = 0;
  }
  ai.planT += 1;

  if (ai.plan === 'approach' || ai.plan === 'jumpin') {
    intent[toward] = true;
    if (ai.plan === 'jumpin' && ai.planT === 2 && me.y >= FLOOR_Y) intent.jump = true;
    if (dist <= 92 && me.y >= FLOOR_Y) {
      intent[toward] = false;
      if (rng() < 0.5) intent.light = true; else intent.heavy = true;
    }
  } else if (ai.plan === 'strafe') {
    intent[ai.planT % 40 < 20 ? toward : away] = true;
    if (dist <= 88 && rng() < 0.3) intent.light = true;
  } else if (ai.plan === 'attack') {
    if (dist > 84) intent[toward] = true;
    else if (rng() < 0.62) intent.light = true;
    else intent.heavy = true;
  } else if (ai.plan === 'retreat') {
    intent[away] = true;
    if (ai.planT > 22) ai.plan = 'approach';
  }
  return intent;
}
