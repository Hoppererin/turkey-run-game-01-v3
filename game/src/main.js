// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, caught and escaped.
//
// ?seed=N fixes the run. ?shot=title|play|kitchen|caught|escaped (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. The game also exposes two text hooks
// for the harness: window.render_game_to_text() describes the run in words,
// and window.advanceTime(ms) plays it forward deterministically.
import { BEST_KEY, STEP, TURKEY } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld,
  WORLD_CHILI, WORLD_DODGED, WORLD_ESCAPED, WORLD_FEATHER,
  WORLD_GOLD, WORLD_HEART, WORLD_HIT, WORLD_NEAR_MISS, WORLD_OVER,
  WORLD_PICKUP, WORLD_STAGE,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_HIDE, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE,
  ACTION_SLIDE, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { TURKEY_DOUBLE, TURKEY_HIDE, TURKEY_JUMP, TURKEY_LAND, TURKEY_SLIDE } from './turkey.js';
import { FARMER_LUNGE, FARMER_TELEGRAPH } from './farmer.js';
import { createRenderer, SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** A one-paragraph text version of the run, for screen readers and the harness. */
function renderGameToText() {
  const s = world.state;
  const stageNames = ['The Farmyard (dawn)', 'The Barn (dusk)', 'The Kitchen (night)', 'The Forest Gate'];
  const farmerModes = {
    patrol: 'patrolling behind you',
    suspicious: 'suspicious, closing in',
    chase: 'CHASING you',
    telegraph: 'winding up a lunge — jump!',
    lunge: 'LUNGING',
    stun: 'stunned and dizzy',
    search: 'searching for you',
  };
  let next = 'nothing ahead';
  for (const o of s.obstacles) {
    if (!o.active) continue;
    const dist = Math.round(o.x - (s.turkey.x + s.turkey.width));
    if (dist >= 0) {
      next = `${o.type} ${dist}px ahead`;
      break;
    }
  }
  const screen = s.escaped ? 'escaped' : s.over ? 'caught' : 'playing';
  return [
    `Turkey Run v3 — The Great Turkey Escape. Screen: ${screen}.`,
    `Stage: ${stageNames[s.stageIndex]}. Distance: ${Math.floor(s.distance)} m of 1,400 m.`,
    `Score: ${Math.floor(s.score)}. Lives: ${s.lives} of ${TURKEY.maxLives}. Combo: x${s.combo}.`,
    `Farmer: ${farmerModes[s.farmer.mode] || s.farmer.mode}, ${Math.round(s.farmer.gap)} px behind.`,
    `Next: ${next}.`,
    'Controls: Space or click to jump (twice in the air), S to slide, H to hide, P to pause, M to mute.',
  ].join(' ');
}

/**
 * Play the simulation forward by `ms` milliseconds with the autopilot, and
 * return the text description. Deterministic: the same seed and the same calls
 * always give the same run. Used by the harness to play the game in text mode.
 */
function advanceTime(ms) {
  const steps = Math.max(0, Math.round(ms / 1000 / STEP));
  for (let i = 0; i < steps; i += 1) {
    if (world.state.escaped || world.state.over) break;
    world.step(STEP, autopilot(world, 1), true);
  }
  return renderGameToText();
}

window.render_game_to_text = renderGameToText;
window.advanceTime = advanceTime;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.ensure();
    audio.setStage(0);
    announce(`Playing. ${TURKEY.maxLives} lives. Run for the Forest Gate!`);
  }

  function endGame(escaped) {
    screen = escaped ? SCREEN_ESCAPED : SCREEN_OVER;
    const score = Math.floor(world.state.score);
    if (score > best) {
      best = score;
      saveBest(best);
    }
    if (escaped) {
      audio.escaped();
      announce(`Escaped! Score ${score}. Best ${best}.`);
    } else {
      audio.caught();
      announce(`Caught for dinner. Score ${score}. Best ${best}.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.muted());
      announce(audio.muted() ? 'Muted.' : 'Sound on.');
    }
    if (actions & (ACTION_CONFIRM | ACTION_JUMP) && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_ESCAPED)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  function playSounds(events) {
    const turkeyEvents = world.state.turkeyEvents;
    const farmerEvents = world.state.farmerEvents;
    if (turkeyEvents & TURKEY_JUMP) audio.jump();
    if (turkeyEvents & TURKEY_DOUBLE) audio.doubleJump();
    if (turkeyEvents & TURKEY_LAND) audio.land();
    if (turkeyEvents & TURKEY_SLIDE) audio.slide();
    if (turkeyEvents & TURKEY_HIDE) audio.hide();
    if (farmerEvents & FARMER_TELEGRAPH) audio.telegraph();
    if (farmerEvents & FARMER_LUNGE) audio.lunge();
    if (events & WORLD_PICKUP) audio.pickup();
    if (events & WORLD_GOLD) audio.golden();
    if (events & WORLD_NEAR_MISS) audio.nearMiss();
    if (events & WORLD_HIT) audio.hit();
    if (events & WORLD_HEART) audio.heart();
    if (events & WORLD_FEATHER) audio.feather();
    if (events & WORLD_CHILI) audio.chili();
    if (events & WORLD_DODGED) audio.gate();
    if (events & WORLD_STAGE) {
      audio.stageChange();
      audio.setStage(world.state.stageIndex);
    }
  }

  function step(actions) {
    const events = world.step(STEP, actions, input.jumpHeld());
    playSounds(events);
    if (events & WORLD_ESCAPED) endGame(true);
    else if (events & WORLD_OVER) endGame(false);
    else if (events & WORLD_HIT) {
      announce(world.state.lives === 1 ? 'Hit! 1 life left.' : `Hit! ${world.state.lives} lives left.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions() || 0;
    if (screen === SCREEN_TITLE) {
      // Attract mode: the turkey plays itself behind the title panel.
      while (accumulator >= STEP) {
        if (world.state.over) world.reset();
        world.step(STEP, autopilot(world, 1), true);
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      // One-shot presses (jump/slide/hide) go to the first step only: passing
      // them to every sub-step would double-fire (a single jump press would
      // instantly double-jump). Held keys are read fresh inside each step.
      let first = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(first ? actions : 0);
        first = false;
        accumulator -= STEP;
      }
      audio.update();
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch the turkey unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('The Great Turkey Escape. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
