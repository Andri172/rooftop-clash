// Rooftop Clash — shared numbers: arena, physics and fighter tuning.
// The simulation runs on fixed ticks (60 per second) so a match plays out
// identically on every machine and the screenshot scenes are reproducible.

export const VIEW_W = 960;
export const VIEW_H = 540;

/** The rooftop floor line: fighters stand with their feet on it. */
export const FLOOR_Y = 452;
/** Fighters may not walk past these x bounds. */
export const STAGE_LEFT = 56;
export const STAGE_RIGHT = 904;

export const TICK = 1 / 60;
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;

export const BODY_W = 44; // fighter body box width
export const BODY_H = 98; // fighter body box height, standing
export const CROUCH_H = 68;

export const WALK_SPEED = 3.1;
export const JUMP_VEL = -13.2;
export const GRAVITY = 0.78;
export const MAX_HP = 100;

export const ATTACKS = {
  light: { startup: 5, active: 4, recovery: 8, reach: 66, damage: 6, stun: 11, blockstun: 6, push: 2.4, hitstop: 3, lift: 0 },
  heavy: { startup: 12, active: 5, recovery: 17, reach: 76, damage: 12, stun: 18, blockstun: 9, push: 5.2, hitstop: 6, lift: -3.4 },
};

/** Chip damage taken when an attack is blocked. */
export const CHIP = 1;

/** Player colours and names: index 0 is Player 1 (left, cyan), 1 is Player 2. */
export const FIGHTERS = [
  { name: 'VOLT', jacket: '#19c2d8', trim: '#0e7d99', skin: '#f2c094', hair: '#12303e', pants: '#232946', shoe: '#e8f6ff' },
  { name: 'EMBER', jacket: '#f2622e', trim: '#a83a14', skin: '#c98a5e', hair: '#ffd23e', pants: '#2e2a26', shoe: '#fff3d6' },
];

/** mulberry32: a tiny deterministic random generator, seeded per match. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
