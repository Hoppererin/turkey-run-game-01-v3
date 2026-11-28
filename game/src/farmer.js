// The farmer: a fair chaser, never a cheap one. He patrols behind the turkey,
// gets suspicious when the turkey lands hard or gets too close, chases when he
// is near, and lunges only after a clear telegraph — an exclamation, a crouch,
// a 0.45 s wind-up — so a jump or a slide at the right moment always dodges
// him. A missed lunge leaves him stunned and dizzy (free distance). When the
// turkey hides, he searches the hiding spot, then gives up and patrols again.
// His gap (px behind the turkey) is the whole chase: the turkey's scroll speed
// against his run speed. Pure state — no drawing, no browser.
import { FARMER, RUN } from './config.js';

export const FARMER_CAUGHT = 1;
export const FARMER_LUNGE = 2;
export const FARMER_TELEGRAPH = 4;
export const FARMER_DODGED = 8;

export const STATE_PATROL = 'patrol';
export const STATE_SUSPICIOUS = 'suspicious';
export const STATE_CHASE = 'chase';
export const STATE_TELEGRAPH = 'telegraph';
export const STATE_LUNGE = 'lunge';
export const STATE_STUN = 'stun';
export const STATE_SEARCH = 'search';

export function createFarmer() {
  const state = {
    gap: 700,
    mode: STATE_PATROL,
    timer: 0,
    walkPhase: 0,
    suspiciousTime: 0,
  };

  function reset() {
    state.gap = 700;
    state.mode = STATE_PATROL;
    state.timer = 0;
    state.walkPhase = 0;
    state.suspiciousTime = 0;
  }

  function chaseSpeed(distance) {
    return FARMER.chaseSpeed + distance * 0.05;
  }

  /**
   * One fixed step. `scrollSpeed` is how fast the world scrolls (the turkey's
   * run speed); `turkey` is { hiding, noisy, distance }. Returns FARMER_* flags.
   */
  function update(dt, scrollSpeed, turkey) {
    let events = 0;
    let speed = FARMER.patrolSpeed;

    // The turkey hid: the farmer walks to the spot, searches, gives up.
    if (turkey.hiding && state.mode !== STATE_SEARCH) {
      state.mode = STATE_SEARCH;
      state.timer = FARMER.searchTime;
    }

    switch (state.mode) {
      case STATE_PATROL:
        speed = FARMER.patrolSpeed;
        if (turkey.noisy || state.gap < FARMER.suspiciousGap) {
          state.mode = STATE_SUSPICIOUS;
          state.suspiciousTime = 0;
        }
        break;
      case STATE_SUSPICIOUS:
        speed = 340;
        state.suspiciousTime += dt;
        if (state.gap < FARMER.chaseStartGap) {
          state.mode = STATE_CHASE;
        } else if (state.suspiciousTime > 3 || state.gap > FARMER.giveUpGap) {
          state.mode = STATE_PATROL;
        }
        break;
      case STATE_CHASE:
        speed = chaseSpeed(turkey.distance);
        if (state.gap < FARMER.lungeRange) {
          state.mode = STATE_TELEGRAPH;
          state.timer = FARMER.telegraph;
          events |= FARMER_TELEGRAPH;
        } else if (state.gap > FARMER.giveUpGap) {
          state.mode = STATE_PATROL;
        }
        break;
      case STATE_TELEGRAPH:
        speed = FARMER.patrolSpeed * 0.5;
        state.timer -= dt;
        if (state.timer <= 0) {
          state.mode = STATE_LUNGE;
          state.timer = FARMER.lungeTime;
          events |= FARMER_LUNGE;
        }
        break;
      case STATE_LUNGE:
        speed = FARMER.lungeSpeed;
        state.timer -= dt;
        if (state.timer <= 0) {
          if (state.gap <= 0) {
            events |= FARMER_CAUGHT;
          } else {
            state.mode = STATE_STUN;
            state.timer = FARMER.stunTime;
            events |= FARMER_DODGED;
          }
        }
        break;
      case STATE_STUN:
        speed = 0;
        state.timer -= dt;
        if (state.timer <= 0) {
          state.mode = STATE_PATROL;
          state.gap = Math.max(state.gap, 420);
        }
        break;
      case STATE_SEARCH:
        speed = 260;
        state.timer -= dt;
        if (state.timer <= 0) {
          state.mode = STATE_PATROL;
          state.gap = 380;
        }
        break;
      default:
        break;
    }

    // The gap closes when the farmer outruns the scroll, opens when he lags.
    state.gap += (scrollSpeed - speed) * dt;
    if (state.gap < -40) state.gap = -40;
    if (state.gap > 1400) state.gap = 1400;

    // Caught: the farmer reached the turkey outside a lunge (chase or search).
    if (state.gap <= 0 && state.mode !== STATE_LUNGE && state.mode !== STATE_STUN) {
      events |= FARMER_CAUGHT;
    }

    state.walkPhase += dt * (speed / 60);
    return events;
  }

  /** Screen x of the farmer (the turkey sits at x=200). */
  function screenX(turkeyX) {
    return turkeyX - state.gap;
  }

  /** 0..1: how close the farmer is — the HUD danger meter. */
  function danger() {
    if (state.gap >= FARMER.suspiciousGap) return 0;
    return 1 - state.gap / FARMER.suspiciousGap;
  }

  /** True while the farmer is winding up a lunge (draw the "!" and the crouch). */
  function isTelegraphing() {
    return state.mode === STATE_TELEGRAPH;
  }

  return { state, reset, update, screenX, danger, isTelegraphing };
}
