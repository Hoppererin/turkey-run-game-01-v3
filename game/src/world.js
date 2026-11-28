// The world: stages, distance, spawning, collisions, score, combo, near-miss,
// particles, popups and the Forest Gate finale. The turkey runs in place while
// the world scrolls left; distance is metres, 1 m = 24 px. Everything is driven
// by a seeded random, so the same seed gives the same run. Pools are allocated
// once at boot; nothing allocates during play.
import {
  COMBO, FIELD, FARMER, NEAR_MISS, OBSTACLES, PICKUPS, POOL, RUN,
  STAGES, STAGE_LOOK, STAGE_OBSTACLES, STAGE_PICKUPS, STEP, TURKEY,
} from './config.js';
import { pick, range } from './random.js';
import { createTurkey, TURKEY_DOUBLE, TURKEY_HIDE, TURKEY_JUMP, TURKEY_LAND, TURKEY_SLIDE, TURKEY_UNHIDE, HARD_LANDING } from './turkey.js';
import { createFarmer, FARMER_CAUGHT, FARMER_DODGED, FARMER_LUNGE, FARMER_TELEGRAPH, STATE_CHASE } from './farmer.js';

export const WORLD_HIT = 1;
export const WORLD_PICKUP = 2;
export const WORLD_GOLD = 4;
export const WORLD_NEAR_MISS = 8;
export const WORLD_STAGE = 16;
export const WORLD_ESCAPED = 32;
export const WORLD_OVER = 64;
export const WORLD_HEART = 128;
export const WORLD_FEATHER = 256;
export const WORLD_CHILI = 512;
export const WORLD_DODGED = 1024;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const turkey = createTurkey();
  const farmer = createFarmer();

  const obstacles = [];
  for (let i = 0; i < POOL.obstacle; i += 1) {
    obstacles.push({ active: false, type: '', x: 0, y: 0, width: 0, height: 0, hit: false, passed: false, nearEligible: false, swing: 0, rollDir: 0 });
  }
  const pickups = [];
  for (let i = 0; i < POOL.pickup; i += 1) {
    pickups.push({ active: false, type: '', x: 0, y: 0, width: 0, height: 0, bob: 0 });
  }
  const particles = [];
  for (let i = 0; i < POOL.particle; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff', kind: 'dust', gravity: 0 });
  }
  const popups = [];
  for (let i = 0; i < POOL.popup; i += 1) {
    popups.push({ active: false, x: 0, y: 0, text: '', life: 0, maxLife: 1, color: '#fff', size: 22 });
  }
  const props = [];
  for (let i = 0; i < POOL.prop; i += 1) {
    props.push({ active: false, kind: '', x: 0, y: 0, variant: 0, scale: 1 });
  }

  const state = {
    turkey: turkey.state,
    farmer: farmer.state,
    obstacles, pickups, particles, popups, props,
    distance: 0,
    scrollX: 0,
    speed: RUN.baseSpeed,
    score: 0,
    lives: TURKEY.maxLives,
    combo: 1,
    comboTimer: 0,
    stageIndex: 0,
    stageBanner: 0,
    elapsed: 0,
    obstacleTimer: 1.2,
    pickupTimer: 0.9,
    propTimer: 0.4,
    ambientTimer: 0,
    mudTimer: 0,
    chiliTimer: 0,
    featherTimer: 0,
    shake: 0,
    hitStop: 0,
    gateLit: false,
    finalChase: false,
    escaped: false,
    over: false,
    best: 0,
    turkeyEvents: 0,
    farmerEvents: 0,
  };

  function reset() {
    turkey.reset();
    farmer.reset();
    for (const o of obstacles) o.active = false;
    for (const p of pickups) p.active = false;
    for (const p of particles) p.active = false;
    for (const p of popups) p.active = false;
    for (const p of props) p.active = false;
    state.distance = 0;
    state.scrollX = 0;
    state.speed = RUN.baseSpeed;
    state.score = 0;
    state.lives = TURKEY.maxLives;
    state.combo = 1;
    state.comboTimer = 0;
    state.stageIndex = 0;
    state.stageBanner = 2.5;
    state.elapsed = 0;
    state.obstacleTimer = 1.4;
    state.pickupTimer = 0.9;
    state.propTimer = 0.4;
    state.ambientTimer = 0;
    state.mudTimer = 0;
    state.chiliTimer = 0;
    state.featherTimer = 0;
    state.shake = 0;
    state.hitStop = 0;
    state.gateLit = false;
    state.finalChase = false;
    state.escaped = false;
    state.over = false;
  }

  function free(list) {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function spawnParticle(x, y, vx, vy, life, size, color, kind, gravity) {
    const p = free(particles);
    if (!p) return;
    p.active = true;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life; p.size = size; p.color = color; p.kind = kind; p.gravity = gravity;
  }

  function burst(x, y, count, color, kind, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = range(random, speed * 0.4, speed);
      spawnParticle(x, y, Math.cos(angle) * v, Math.sin(angle) * v - speed * 0.3, range(random, 0.4, 0.9), range(random, 2, 5), color, kind, 500);
    }
  }

  function popup(x, y, text, color, size) {
    const p = free(popups);
    if (!p) return;
    p.active = true;
    p.x = x; p.y = y; p.text = text; p.life = 1.1; p.maxLife = 1.1; p.color = color; p.size = size || 22;
  }

  function stageLook() {
    return STAGE_LOOK[state.stageIndex];
  }

  function runSpeed() {
    let speed = Math.min(RUN.maxSpeed, RUN.baseSpeed + state.distance * RUN.speedPerMetre);
    if (state.mudTimer > 0) speed *= 0.6;
    if (state.chiliTimer > 0) speed *= 1.3;
    return speed;
  }

  function spawnObstacle() {
    const item = free(obstacles);
    if (!item) return;
    const type = pick(random, STAGE_OBSTACLES[state.stageIndex]);
    const def = OBSTACLES[type];
    item.active = true;
    item.type = type;
    item.width = def.w;
    item.height = def.h;
    item.x = FIELD.width + 80;
    // 'hang' and 'swing' obstacles dangle at head height: their box is a band
    // from just above the turkey's head down to just above slide height, so a
    // standing turkey hits them and a sliding turkey (30 px tall) passes under.
    // A jump clears them too. The box is the hazard, not the full sprite.
    if (def.kind === 'hang' || def.kind === 'swing') {
      item.y = FIELD.groundY - 72;
      item.height = 40;
    } else {
      item.y = FIELD.groundY - def.h;
      item.height = def.h;
    }
    item.hit = false;
    item.passed = false;
    item.nearEligible = false;
    item.swing = random() * Math.PI * 2;
    item.rollDir = -1;
  }

  function spawnPickup() {
    const item = free(pickups);
    if (!item) return;
    const type = pick(random, STAGE_PICKUPS[state.stageIndex]);
    item.active = true;
    item.type = type;
    item.width = 30;
    item.height = 30;
    item.x = FIELD.width + 80;
    // Pickups float at jump height, slide height, or ground level.
    const lane = random();
    item.y = lane < 0.45 ? FIELD.groundY - 150 : lane < 0.75 ? FIELD.groundY - 90 : FIELD.groundY - 40;
    item.bob = random() * Math.PI * 2;
  }

  function spawnProp() {
    const item = free(props);
    if (!item) return;
    const look = stageLook();
    item.active = true;
    item.kind = pick(random, look.props);
    item.x = FIELD.width + 60;
    item.y = FIELD.groundY;
    item.variant = Math.floor(random() * 3);
    item.scale = range(random, 0.85, 1.25);
  }

  function ambientParticle() {
    const look = stageLook();
    const x = range(random, 0, FIELD.width);
    if (look.particle === 'leaf') {
      spawnParticle(x, -10, range(random, -30, 10), range(random, 40, 90), range(random, 3, 6), range(random, 3, 6), look.leaf, 'leaf', 12);
    } else if (look.particle === 'dust') {
      spawnParticle(x, range(random, FIELD.groundY - 120, FIELD.groundY), range(random, -60, -20), range(random, -8, 8), range(random, 1.5, 3), range(random, 2, 4), '#d9c9a8', 'dust', 0);
    } else if (look.particle === 'ember') {
      spawnParticle(range(random, FIELD.width * 0.5, FIELD.width), FIELD.groundY, range(random, -20, 20), range(random, -90, -40), range(random, 1, 2.2), range(random, 2, 4), '#ff9f1c', 'ember', -30);
    } else {
      spawnParticle(x, range(random, 60, FIELD.height - 120), range(random, -12, 12), range(random, -8, 8), range(random, 2, 4), range(random, 2, 4), '#e9f5a1', 'firefly', 0);
    }
  }

  /** The nearest hiding spot (hay bale / barrel / pot) within reach. */
  function nearHideSpot() {
    for (const o of obstacles) {
      if (!o.active) continue;
      const def = OBSTACLES[o.type];
      if (def.clear !== 'hide') continue;
      if (Math.abs(o.x + o.width / 2 - (turkey.state.x + turkey.state.width / 2)) < 110) return o;
    }
    return null;
  }

  function damage(source) {
    if (state.featherTimer > 0 || turkey.state.invulnerable > 0) return false;
    state.lives -= 1;
    state.combo = 1;
    state.comboTimer = 0;
    turkey.state.invulnerable = TURKEY.invulnerable;
    state.shake = 14;
    state.hitStop = 0.09;
    burst(turkey.state.x + 28, turkey.state.y + 20, 14, '#f4ead5', 'feather', 260);
    if (state.lives <= 0) {
      state.over = true;
      return true;
    }
    return false;
  }

  /**
   * One fixed step. `actions` are the input bit flags, `jumpHeld` is true while
   * the jump key is down. Returns WORLD_* event flags.
   */
  function step(dt, actions, jumpHeld) {
    let events = 0;
    if (state.escaped || state.over) return events;
    state.elapsed += dt;

    // Hit-stop: a brief freeze on big moments (pickup, hit) for game feel.
    if (state.hitStop > 0) {
      state.hitStop -= dt;
      return events;
    }

    state.speed = runSpeed();
    const scroll = state.speed * dt;
    state.scrollX += scroll;
    state.distance += scroll / RUN.pxPerMetre;
    state.score += scroll / RUN.pxPerMetre;

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }
    if (state.mudTimer > 0) state.mudTimer -= dt;
    if (state.chiliTimer > 0) state.chiliTimer -= dt;
    if (state.featherTimer > 0) state.featherTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    if (state.stageBanner > 0) state.stageBanner -= dt;

    // Stage changes.
    let nextStage = state.stageIndex;
    for (let i = 0; i < STAGES.length; i += 1) {
      if (state.distance >= STAGES[i].start && state.distance < STAGES[i].end) nextStage = i;
    }
    if (nextStage !== state.stageIndex) {
      state.stageIndex = nextStage;
      state.stageBanner = 2.5;
      events |= WORLD_STAGE;
    }

    // The finale: at 1,300 m the forest closes in and the farmer makes his
    // last desperate chase. At 1,400 m the turkey is through the gate: ESCAPED.
    if (!state.finalChase && state.distance >= RUN.gateMetres) {
      state.finalChase = true;
      state.gateLit = true;
      farmer.state.gap = 300;
      farmer.state.mode = STATE_CHASE;
      events |= WORLD_STAGE;
    }
    if (state.distance >= RUN.totalMetres) {
      state.escaped = true;
      state.score += 500;
      burst(turkey.state.x + 28, turkey.state.y, 40, '#ffd60a', 'sparkle', 320);
      events |= WORLD_ESCAPED;
      return events;
    }

    // The turkey.
    const canHide = nearHideSpot() !== null;
    const turkeyEvents = turkey.update(dt, actions, jumpHeld, canHide);
    state.turkeyEvents = turkeyEvents;
    if (turkeyEvents & TURKEY_LAND) {
      burst(turkey.state.x + 28, FIELD.groundY, 8, '#c9b896', 'dust', 120);
    }
    const noisy = (turkeyEvents & TURKEY_LAND) && turkey.state.fallSpeed > HARD_LANDING;

    // The farmer.
    const farmerEvents = farmer.update(dt, state.speed, { hiding: turkey.state.hiding, noisy, distance: state.distance });
    state.farmerEvents = farmerEvents;
    if (farmerEvents & FARMER_DODGED) {
      // The lunge ended without catching the turkey: a triumph, +50.
      state.score += 50;
      popup(turkey.state.x + 28, turkey.state.y - 30, 'DODGED! +50', '#90be6d', 24);
      events |= WORLD_DODGED;
    }
    if (farmerEvents & FARMER_CAUGHT) {
      if (damage('farmer')) {
        events |= WORLD_OVER;
        return events;
      }
      // Caught once: the farmer drops back, the turkey gets a head start.
      farmer.state.gap = 420;
      farmer.state.mode = 'patrol';
      events |= WORLD_HIT;
    }

    // Spawning.
    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      spawnObstacle();
      // Room to land and jump again: at ~300 px/s a 1.0 s gap is ~300 px, more
      // than one jump's travel, so two obstacles never demand one jump.
      const base = 1.35 - state.stageIndex * 0.08 - Math.min(0.2, state.distance * 0.0001);
      state.obstacleTimer = Math.max(1.0, base + random() * 0.35);
    }
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0) {
      spawnPickup();
      state.pickupTimer = 1.3 + random() * 0.9;
    }
    state.propTimer -= dt;
    if (state.propTimer <= 0) {
      spawnProp();
      state.propTimer = 0.9 + random() * 1.4;
    }
    state.ambientTimer -= dt;
    if (state.ambientTimer <= 0) {
      ambientParticle();
      state.ambientTimer = 0.24;
    }
    // Running dust.
    if (turkey.state.grounded && !turkey.state.hiding) {
      spawnParticle(turkey.state.x + 8, FIELD.groundY - 2, range(random, -90, -40), range(random, -40, -8), 0.5, 3, '#c9b896', 'dust', 60);
    }

    // Move the world left; obstacles, pickups and props scroll past.
    for (const o of obstacles) {
      if (!o.active) continue;
      o.x -= scroll;
      if (o.type === 'chicken') o.x += Math.sin(state.elapsed * 3 + o.swing) * 30 * dt;
      if (o.type === 'rollingpin') o.x -= 60 * dt;
      if (o.type === 'lantern') o.swing += dt * 2.2;
      if (o.x + o.width < -40) {
        o.active = false;
        continue;
      }
      // Near-miss: it passed the turkey without touching, and the turkey was
      // close — airborne just over it, or sliding just under it.
      if (!o.passed && o.x + o.width < turkey.state.x) {
        o.passed = true;
        const def = OBSTACLES[o.type];
        const turkeyBottom = turkey.state.y + turkey.state.height;
        const closeJump = !turkey.state.grounded && turkeyBottom - o.y < 80 && def.clear === 'jump';
        const closeSlide = turkey.state.slideTimer > 0 && def.clear === 'slide';
        if ((closeJump || closeSlide) && !o.hit) {
          state.score += NEAR_MISS.points * state.combo;
          popup(turkey.state.x + 28, turkey.state.y - 44, `NEAR MISS! +${NEAR_MISS.points * state.combo}`, '#ffd60a', 24);
          events |= WORLD_NEAR_MISS;
        }
      }
    }
    for (const p of pickups) {
      if (!p.active) continue;
      p.x -= scroll;
      p.bob += dt * 4;
      if (p.x + p.width < -40) p.active = false;
    }
    for (const p of props) {
      if (!p.active) continue;
      p.x -= scroll;
      if (p.x < -160) p.active = false;
    }

    // Collisions: turkey vs obstacles.
    const box = turkey.hitbox();
    if (box) {
      for (const o of obstacles) {
        if (!o.active || o.hit) continue;
        const def = OBSTACLES[o.type];
        // Hanging things (beam, knife rack) hang above: only the turkey's head
        // can hit them, so a sliding turkey passes under.
        const rect = { x: o.x, y: o.y, width: o.width, height: o.height };
        if (def.kind === 'swing') {
          rect.x += Math.sin(o.swing) * 26;
        }
        if (!overlaps(box, rect)) continue;
        if (def.kind === 'mud') {
          if (!o.hit) {
            o.hit = true;
            state.mudTimer = 1.0;
            popup(turkey.state.x + 28, turkey.state.y - 30, 'MUD! Slowed', '#c9b896', 20);
          }
          continue;
        }
        o.hit = true;
        if (damage('obstacle')) {
          events |= WORLD_OVER;
          return events;
        }
        // A stumble lets the farmer close in: hits have a real consequence.
        farmer.state.gap = Math.max(0, farmer.state.gap - 140);
        events |= WORLD_HIT;
      }
    }

    // Collisions: turkey vs pickups.
    if (box) {
      for (const p of pickups) {
        if (!p.active) continue;
        const bobY = p.y + Math.sin(p.bob) * 5;
        if (!overlaps(box, { x: p.x, y: bobY, width: p.width, height: p.height })) continue;
        p.active = false;
        const def = PICKUPS[p.type];
        state.combo = Math.min(COMBO.max, state.combo + 1);
        state.comboTimer = COMBO.window;
        const gained = def.points * state.combo;
        state.score += gained;
        burst(p.x + 15, bobY + 15, 10, '#ffd60a', 'sparkle', 180);
        popup(p.x + 15, bobY - 10, `+${gained}${state.combo > 1 ? ` x${state.combo}` : ''}`, '#ffd60a', state.combo > 2 ? 26 : 22);
        state.hitStop = 0.05;
        if (p.type === 'goldcorn') events |= WORLD_GOLD;
        else if (p.type === 'heart') {
          state.lives = Math.min(TURKEY.maxLives, state.lives + 1);
          events |= WORLD_HEART;
        } else if (p.type === 'feather') {
          state.featherTimer = 3;
          events |= WORLD_FEATHER;
        } else if (p.type === 'chili') {
          state.chiliTimer = 4;
          events |= WORLD_CHILI;
        } else {
          events |= WORLD_PICKUP;
        }
      }
    }

    // Particles and popups.
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'leaf') p.x += Math.sin(state.elapsed * 4 + p.maxLife * 20) * 20 * dt;
      if (p.y > FIELD.groundY + 10) p.active = false;
    }
    for (const p of popups) {
      if (!p.active) continue;
      p.life -= dt;
      p.y -= 34 * dt;
      if (p.life <= 0) p.active = false;
    }

    return events;
  }

  reset();
  return { state, reset, step, stageLook, turkey, farmer, burst, popup };
}
