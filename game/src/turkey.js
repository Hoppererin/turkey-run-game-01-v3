// The turkey: a runner with a snappy, forgiving jump. Double jump, coyote time,
// jump buffering and variable jump height (release early, jump shorter) make it
// feel responsive; sliding ducks under low things; hiding (H) near a hay bale,
// barrel or pot lets the farmer search past. Squash and stretch plus landing
// dust sell every jump and landing. Pure physics and state — no drawing, no
// browser — so the same code drives the game, the shots and advanceTime.
import { FIELD, STEP, TURKEY } from './config.js';
import { ACTION_HIDE, ACTION_JUMP, ACTION_SLIDE } from './input.js';

export const TURKEY_JUMP = 1;
export const TURKEY_DOUBLE = 2;
export const TURKEY_LAND = 4;
export const TURKEY_SLIDE = 8;
export const TURKEY_HIDE = 16;
export const TURKEY_UNHIDE = 32;

/** How hard the turkey was falling when it landed (for dust + farmer noise). */
export const HARD_LANDING = 900;

export function createTurkey() {
  const state = {
    x: TURKEY.x,
    y: FIELD.groundY - TURKEY.height,
    width: TURKEY.width,
    height: TURKEY.height,
    vy: 0,
    grounded: true,
    jumpsUsed: 0,
    coyote: 0,
    buffer: 0,
    slideTimer: 0,
    slideCooldown: 0,
    slideBuffer: 0,
    hiding: false,
    hideTimer: 0,
    invulnerable: 0,
    squash: 1,
    stretch: 1,
    fallSpeed: 0,
    dustTimer: 0,
  };

  function reset() {
    state.x = TURKEY.x;
    state.y = FIELD.groundY - TURKEY.height;
    state.width = TURKEY.width;
    state.height = TURKEY.height;
    state.vy = 0;
    state.grounded = true;
    state.jumpsUsed = 0;
    state.coyote = 0;
    state.buffer = 0;
    state.slideTimer = 0;
    state.slideCooldown = 0;
    state.slideBuffer = 0;
    state.hiding = false;
    state.hideTimer = 0;
    state.invulnerable = 0;
    state.squash = 1;
    state.stretch = 1;
    state.fallSpeed = 0;
    state.dustTimer = 0;
  }

  /**
   * One fixed step. `actions` are the input bit flags (jump/slide/hide), `jumpHeld`
   * is true while the jump key is down (variable height), `canHide` is true when
   * a hiding spot is within reach. Returns TURKEY_* event flags.
   */
  function update(dt, actions, jumpHeld, canHide) {
    let events = 0;
    const wasGrounded = state.grounded;

    if (state.invulnerable > 0) state.invulnerable = Math.max(0, state.invulnerable - dt);
    if (state.slideCooldown > 0) state.slideCooldown = Math.max(0, state.slideCooldown - dt);

    // Hiding: duck behind a hay bale / barrel / pot. The farmer walks past.
    if (actions & ACTION_HIDE) {
      if (canHide && state.grounded && !state.hiding) {
        state.hiding = true;
        state.hideTimer = TURKEY.hideTime;
        events |= TURKEY_HIDE;
      } else if (state.hiding) {
        state.hiding = false;
        state.hideTimer = 0;
        events |= TURKEY_UNHIDE;
      }
    }
    if (state.hiding) {
      state.hideTimer -= dt;
      if (state.hideTimer <= 0) {
        state.hiding = false;
        events |= TURKEY_UNHIDE;
      }
      // Hidden turkeys do not move, jump or slide.
      state.vy = 0;
      return events;
    }

    // Jump buffering: a press a little before landing still jumps.
    if (actions & ACTION_JUMP) state.buffer = TURKEY.buffer;
    else if (state.buffer > 0) state.buffer = Math.max(0, state.buffer - dt);

    if (state.grounded) {
      state.coyote = TURKEY.coyote;
      state.jumpsUsed = 0;
    } else if (state.coyote > 0) {
      state.coyote = Math.max(0, state.coyote - dt);
    }

    // Jump from the ground (or coyote time), else the double jump in the air.
    if (state.buffer > 0 && (state.grounded || state.coyote > 0)) {
      state.vy = TURKEY.jumpVel;
      state.grounded = false;
      state.coyote = 0;
      state.jumpsUsed = 1;
      state.buffer = 0;
      state.slideTimer = 0;
      state.stretch = 1.18;
      state.squash = 0.86;
      events |= TURKEY_JUMP;
    } else if (state.buffer > 0 && state.jumpsUsed === 1) {
      state.vy = TURKEY.doubleJumpVel;
      state.jumpsUsed = 2;
      state.buffer = 0;
      state.stretch = 1.22;
      state.squash = 0.84;
      events |= TURKEY_DOUBLE;
    }

    // Variable jump height: let go early and the jump is cut short.
    if (!jumpHeld && state.vy < TURKEY.jumpCutVel) state.vy = TURKEY.jumpCutVel;

    // Slide: a low, fast duck. Cancels on jump, ends on its own timer. A slide
    // pressed in the air is buffered and fires on landing, like the jump.
    if (actions & ACTION_SLIDE) {
      if (state.grounded && state.slideCooldown <= 0 && state.slideTimer <= 0) {
        state.slideTimer = TURKEY.slideTime;
        state.slideCooldown = TURKEY.slideTime + TURKEY.slideCooldown;
        state.height = TURKEY.slideHeight;
        state.y = FIELD.groundY - state.height;
        events |= TURKEY_SLIDE;
      } else if (!state.grounded) {
        state.slideBuffer = 0.18;
      }
    } else if (state.slideBuffer > 0) {
      state.slideBuffer = Math.max(0, state.slideBuffer - dt);
    }
    if (state.slideTimer > 0) {
      state.slideTimer = Math.max(0, state.slideTimer - dt);
      if (state.slideTimer === 0) {
        state.height = TURKEY.height;
        state.y = FIELD.groundY - state.height;
      }
    }

    // Gravity: heavier on the way down, so jumps feel snappy, not floaty.
    const gravity = TURKEY.gravity * (state.vy > 0 ? TURKEY.fallGravityMult : 1);
    state.vy = Math.min(1600, state.vy + gravity * dt);
    state.y += state.vy * dt;
    if (state.vy > 0) state.fallSpeed = state.vy;

    // Land.
    const floor = FIELD.groundY - state.height;
    if (state.y >= floor) {
      const justLanded = !wasGrounded;
      if (justLanded) {
        events |= TURKEY_LAND;
        state.squash = 0.68;
        state.stretch = 1.12;
        state.dustTimer = 0.18;
      }
      state.y = floor;
      state.vy = 0;
      state.grounded = true;
      state.fallSpeed = 0;
      // A buffered slide fires the moment the turkey touches down.
      if (justLanded && state.slideBuffer > 0 && state.slideCooldown <= 0) {
        state.slideTimer = TURKEY.slideTime;
        state.slideCooldown = TURKEY.slideTime + TURKEY.slideCooldown;
        state.height = TURKEY.slideHeight;
        state.y = FIELD.groundY - state.height;
        state.slideBuffer = 0;
        events |= TURKEY_SLIDE;
      }
    } else {
      state.grounded = false;
    }

    // Squash and stretch ease back to normal.
    state.squash += (1 - state.squash) * Math.min(1, dt * 14);
    state.stretch += (1 - state.stretch) * Math.min(1, dt * 14);
    if (state.dustTimer > 0) state.dustTimer = Math.max(0, state.dustTimer - dt);

    return events;
  }

  /** The collision box right now (short while sliding, none while hidden). */
  function hitbox() {
    if (state.hiding) return null;
    return { x: state.x + 6, y: state.y + 4, width: state.width - 12, height: state.height - 6 };
  }

  return { state, reset, update, hitbox };
}

// Re-export STEP for callers that only import the turkey.
export { STEP };
