// Keyboard input: a live set of held keys plus a per-tick set of keys that
// went down since the last tick, so attacks and jumps fire on the press,
// not while held. Player 1 plays on WASD + F/G; Player 2 on the arrows +
// comma/period. A handful of game keys (Enter, 1, 2, P, R, M) are read the
// same way by the screen glue.

const GAME_KEYS = new Set([
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG',
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Comma', 'Period',
  'Enter', 'Digit1', 'Digit2', 'KeyP', 'KeyR', 'KeyM', 'Escape', 'Space',
]);

export class Keyboard {
  constructor(target) {
    this.held = new Set();
    this.pressed = new Set();
    target.addEventListener('keydown', (ev) => {
      if (GAME_KEYS.has(ev.code)) ev.preventDefault();
      if (!ev.repeat) this.pressed.add(ev.code);
      this.held.add(ev.code);
    });
    target.addEventListener('keyup', (ev) => {
      this.held.delete(ev.code);
    });
    target.addEventListener('blur', () => {
      this.held.clear();
    });
  }

  /** Call once per simulation tick, after intents have been read. */
  endTick() {
    this.pressed.clear();
  }
}

/** The empty intent: what a fighter does when nobody is steering it. */
export function idleIntent() {
  return { left: false, right: false, jump: false, crouch: false, light: false, heavy: false };
}

/** Read Player 1's intent (WASD to move, F light attack, G heavy attack). */
export function intentP1(kb) {
  return {
    left: kb.held.has('KeyA'),
    right: kb.held.has('KeyD'),
    jump: kb.pressed.has('KeyW'),
    crouch: kb.held.has('KeyS'),
    light: kb.pressed.has('KeyF'),
    heavy: kb.pressed.has('KeyG'),
  };
}

/** Read Player 2's intent (arrows to move, comma light, period heavy). */
export function intentP2(kb) {
  return {
    left: kb.held.has('ArrowLeft'),
    right: kb.held.has('ArrowRight'),
    jump: kb.pressed.has('ArrowUp'),
    crouch: kb.held.has('ArrowDown'),
    light: kb.pressed.has('Comma'),
    heavy: kb.pressed.has('Period'),
  };
}
