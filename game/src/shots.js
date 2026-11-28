// The screenshot scenes behind ?shot=title|play|kitchen|caught|escaped. Each one
// plays the real rules forward from a fresh world for a fixed stretch, steered
// by a simple autopilot (jump the jumpable, slide the low, hide when the farmer
// winds up, grab the corn when it is safe), so the frame is what a real game
// looks like and the same seed always gives the same frame.
import { FIELD, OBSTACLES, STEP } from './config.js';
import { ACTION_HIDE, ACTION_JUMP, ACTION_SLIDE } from './input.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 5;
const PLAY_SECONDS = 20;
const LIMIT_SECONDS = 600;
const KITCHEN_METRES = 1000;

/** The nearest obstacle ahead of the turkey, or null. */
function nextObstacle(state) {
  const tx = state.turkey.x + state.turkey.width;
  let best = null;
  for (const o of state.obstacles) {
    if (!o.active || o.x + o.width < tx) continue;
    if (best === null || o.x < best.x) best = o;
  }
  return best;
}

/** The nearest pickup ahead of the turkey, or null. */
function nextPickup(state) {
  const tx = state.turkey.x + state.turkey.width;
  let best = null;
  for (const p of state.pickups) {
    if (!p.active || p.x + p.width < tx) continue;
    if (best === null || p.x < best.x) best = p;
  }
  return best;
}

/**
 * The autopilot: one step's actions. It jumps the jumpable, slides the low,
 * hides behind a bale when the farmer winds up a lunge, and grabs mid-air corn
 * when the way is clear. `skill` 1 is a good player; 0 is a passive one that
 * never jumps or slides (used for the caught scene).
 */
export function autopilot(world, skill) {
  const state = world.state;
  const turkey = state.turkey;
  const farmer = state.farmer;
  if (skill === 0) return 0;

  // The farmer is winding up a lunge: jump over him.
  if (farmer.mode === 'telegraph' && turkey.grounded) return ACTION_JUMP;

  const obstacle = nextObstacle(state);
  if (obstacle) {
    const def = OBSTACLES[obstacle.type];
    const dist = obstacle.x - (turkey.x + turkey.width);
    if (def.clear === 'slide' || def.kind === 'hang' || def.kind === 'swing') {
      // Slide under it; the turkey buffers a slide pressed in the air, so this
      // fires even while airborne from the previous jump. Slide late enough
      // that the 0.75 s duck still covers the obstacle passing through.
      if (dist < 100) return ACTION_SLIDE;
    } else if (def.clear === 'hide' && (farmer.mode === 'chase' || farmer.mode === 'telegraph')) {
      if (dist < 110 && turkey.grounded) return ACTION_HIDE;
    } else {
      // Jumpable: jump when close; double-jump for the tall ones.
      if (dist < 120 && turkey.grounded) return ACTION_JUMP;
      if (dist < 70 && !turkey.grounded && turkey.jumpsUsed === 1 && obstacle.height > 90) return ACTION_JUMP;
    }
    // A pickup is not worth a death: do not jump for corn near an obstacle.
    return 0;
  }

  // No obstacle near: grab mid-air corn.
  const pickup = nextPickup(state);
  if (pickup) {
    const dist = pickup.x - (turkey.x + turkey.width);
    if (dist < 170 && dist > 0 && pickup.y < FIELD.groundY - 70 && turkey.grounded) {
      return ACTION_JUMP;
    }
  }
  return 0;
}

/**
 * Set `world` to the named scene (title, play, kitchen, caught, escaped; any
 * other name is title) and return the screen to draw over it and the best
 * score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'kitchen' && name !== 'caught' && name !== 'escaped') {
    // Title: the turkey plays itself behind the panel for 5 seconds.
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
      if (world.state.over) world.reset();
      world.step(STEP, autopilot(world, 1), true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'caught') {
    // A passive turkey runs into everything; the farmer closes in on every
    // stumble and the run ends caught.
    world.state.farmer.gap = 260;
    for (let i = 0; i < LIMIT_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(world, 0), false);
      if (world.state.over) break;
    }
    return { screen: SCREEN_OVER, best: Math.floor(world.state.score) };
  }

  if (name === 'escaped') {
    for (let i = 0; i < LIMIT_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(world, 1), true);
      if (world.state.escaped || world.state.over) break;
    }
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_ESCAPED, best: Math.floor(world.state.score) };
  }

  if (name === 'kitchen') {
    for (let i = 0; i < LIMIT_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(world, 1), true);
      if (world.state.over || world.state.distance >= KITCHEN_METRES) break;
    }
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.score) };
  }

  // play: a good run, 20 seconds in.
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
    world.step(STEP, autopilot(world, 1), true);
    if (world.state.over) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.score) };
}
