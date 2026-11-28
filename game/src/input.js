// Keyboard and pointer input. Held keys give a steering state; one-shot presses
// (jump, slide, hide, start, pause, mute) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost and never counted twice.
// Pointer: click / tap jumps, swipe down slides, long-press hides.
export const ACTION_JUMP = 1;
export const ACTION_SLIDE = 2;
export const ACTION_HIDE = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_PAUSE = 16;
export const ACTION_MUTE = 32;

const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const SLIDE = new Set(['ArrowDown', 'KeyS']);
const HIDE = new Set(['KeyH']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let actions = 0;
  let jumpHeld = false;
  let slideHeld = false;
  let pointerY = 0;

  window.addEventListener('keydown', (event) => {
    if (JUMP.has(event.code)) {
      jumpHeld = true;
      if (!event.repeat) actions |= ACTION_JUMP;
    } else if (SLIDE.has(event.code)) {
      slideHeld = true;
      if (!event.repeat) actions |= ACTION_SLIDE;
    } else if (HIDE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_HIDE;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (JUMP.has(event.code)) jumpHeld = false;
    else if (SLIDE.has(event.code)) slideHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    jumpHeld = false;
    slideHeld = false;
  });
  target.addEventListener('pointerdown', (event) => {
    pointerY = event.clientY;
    actions |= ACTION_JUMP;
  });
  target.addEventListener('pointerup', (event) => {
    if (event.clientY - pointerY > 60) actions |= ACTION_SLIDE;
  });

  return {
    /** True while the jump key (or pointer) is held — for variable jump height. */
    jumpHeld() {
      return jumpHeld;
    },
    /** True while the slide key is held. */
    slideHeld() {
      return slideHeld;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Queue an action from outside input (the autopilot, advanceTime). */
    push(action) {
      actions |= action;
    },
  };
}
