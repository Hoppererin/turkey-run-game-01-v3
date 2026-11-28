// Every tuning number, colour and stage definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. The turkey runs in place
// at a fixed screen x while the world scrolls left; distance is measured in
// metres, 1 m = 24 px of scroll. The escape is 1,400 m: Farmyard dawn, Barn
// dusk, Kitchen night, then the Forest Gate finale.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Metres of scroll per pixel, and the whole escape. */
export const RUN = {
  pxPerMetre: 24,
  totalMetres: 1400,
  gateMetres: 1300,
  baseSpeed: 290,
  speedPerMetre: 0.18,
  maxSpeed: 560,
};

export const TURKEY = {
  x: 200,
  width: 56,
  height: 64,
  gravity: 2600,
  jumpVel: -1200,
  doubleJumpVel: -1050,
  fallGravityMult: 1.5,
  jumpCutVel: -400,
  coyote: 0.14,
  buffer: 0.18,
  slideTime: 0.75,
  slideHeight: 30,
  slideCooldown: 0.1,
  hideTime: 3.0,
  invulnerable: 1.6,
  maxLives: 3,
};

export const FARMER = {
  patrolSpeed: 205,
  chaseSpeed: 465,
  lungeSpeed: 920,
  lungeRange: 270,
  telegraph: 0.45,
  lungeTime: 0.25,
  stunTime: 1.2,
  searchTime: 2.0,
  chaseStartGap: 260,
  suspiciousGap: 420,
  giveUpGap: 520,
  width: 64,
  height: 96,
};

/** Combo: a pickup within this many seconds of the last one raises the combo. */
export const COMBO = { window: 2.5, max: 5 };

export const NEAR_MISS = { points: 25, slack: 42 };

/** Stage boundaries, in metres. */
export const STAGES = [
  { name: 'The Farmyard', sub: 'Dawn — escape the yard', start: 0, end: 450 },
  { name: 'The Barn', sub: 'Dusk — through the barn', start: 450, end: 950 },
  { name: 'The Kitchen', sub: 'Night — past the oven', start: 950, end: 1300 },
  { name: 'The Forest Gate', sub: 'Run for the trees!', start: 1300, end: 1400 },
];

/**
 * Obstacle kinds. `clear` is how the turkey gets past it:
 * jump — clear it in the air; slide — pass under it; hide — a hiding spot the
 * turkey can duck behind (H) when the farmer is searching; roll — it rolls
 * toward the turkey; swing — it swings, low is safe to slide under, high is
 * safe to jump; mud — jumping clears it, running through it slows the turkey.
 */
export const OBSTACLES = {
  fence: { w: 36, h: 72, clear: 'jump', label: 'Fence' },
  haybale: { w: 64, h: 92, clear: 'hide', label: 'Hay bale' },
  mud: { w: 110, h: 14, clear: 'jump', kind: 'mud', label: 'Mud puddle' },
  chicken: { w: 48, h: 44, clear: 'jump', kind: 'walk', label: 'Chicken' },
  rake: { w: 36, h: 34, clear: 'jump', label: 'Rake' },
  barrel: { w: 60, h: 84, clear: 'hide', label: 'Barrel' },
  lantern: { w: 40, h: 58, clear: 'swing', kind: 'swing', label: 'Swinging lantern' },
  pitchfork: { w: 32, h: 66, clear: 'jump', label: 'Pitchfork' },
  cart: { w: 84, h: 112, clear: 'jump', label: 'Hay cart' },
  beam: { w: 54, h: 44, clear: 'slide', kind: 'hang', label: 'Low beam' },
  pot: { w: 64, h: 86, clear: 'hide', label: 'Cooking pot' },
  panstack: { w: 56, h: 98, clear: 'jump', label: 'Pan stack' },
  oven: { w: 72, h: 112, clear: 'jump', kind: 'fire', label: 'Hot oven' },
  kniferack: { w: 50, h: 46, clear: 'slide', kind: 'hang', label: 'Knife rack' },
  rollingpin: { w: 48, h: 30, clear: 'jump', kind: 'roll', label: 'Rolling pin' },
};

/** Which obstacles each stage throws, in spawn order weight. */
export const STAGE_OBSTACLES = [
  ['fence', 'haybale', 'mud', 'chicken', 'rake', 'fence', 'haybale'],
  ['barrel', 'lantern', 'pitchfork', 'cart', 'beam', 'barrel', 'lantern'],
  ['pot', 'panstack', 'oven', 'kniferack', 'rollingpin', 'pot', 'oven'],
  ['fence', 'rollingpin', 'chicken', 'rake'],
];

/** Pickups: points, and the effect they grant. */
export const PICKUPS = {
  corn: { points: 10, label: 'Corn' },
  goldcorn: { points: 50, label: 'Golden corn' },
  feather: { points: 15, effect: 'feather', label: 'Feather' },
  chili: { points: 15, effect: 'chili', label: 'Chili' },
  heart: { points: 20, effect: 'heart', label: 'Heart' },
  pie: { points: 25, label: 'Pumpkin pie' },
};

/** Which pickups each stage offers. */
export const STAGE_PICKUPS = [
  ['corn', 'corn', 'corn', 'goldcorn', 'feather', 'chili'],
  ['corn', 'corn', 'goldcorn', 'feather', 'chili', 'heart'],
  ['corn', 'corn', 'goldcorn', 'pie', 'feather', 'chili'],
  ['goldcorn', 'corn', 'feather'],
];

/** Per-stage look: sky gradient, ground, parallax layers, props and particles. */
export const STAGE_LOOK = [
  {
    skyTop: '#f7b267', skyMid: '#f4845f', skyBot: '#e85d4a',
    sun: '#ffe9a8', sunX: 1020, sunY: 120,
    ground: '#7a5a34', groundDark: '#5f4526',
    far: '#c97e4a', mid: '#a86438', near: '#8a4f2c',
    accent: '#f2c94c', leaf: '#7fb069',
    props: ['sunflower', 'fencepost', 'haystack', 'chicken-coop'],
    particle: 'leaf',
  },
  {
    skyTop: '#5b4a8a', skyMid: '#b56576', skyBot: '#e56b6f',
    sun: '#ffd6a5', sunX: 240, sunY: 150,
    ground: '#4a3226', groundDark: '#38241b',
    far: '#6d4c7d', mid: '#5a3d63', near: '#472e4d',
    accent: '#ffb703', leaf: '#c77d4a',
    props: ['barn-wall', 'lantern-post', 'barrel-stack', 'hayloft'],
    particle: 'dust',
  },
  {
    skyTop: '#1d3557', skyMid: '#3a4a7a', skyBot: '#6d597a',
    sun: '#ffd166', sunX: 1080, sunY: 100,
    ground: '#3a2e2a', groundDark: '#2b211e',
    far: '#4a4a7a', mid: '#3d3a63', near: '#2f2c4d',
    accent: '#ff9f1c', leaf: '#e07a5f',
    props: ['window', 'hanging-garlic', 'pot-rack', 'table'],
    particle: 'ember',
  },
  {
    skyTop: '#0f2027', skyMid: '#203a43', skyBot: '#2c5364',
    sun: '#f4f1de', sunX: 200, sunY: 90,
    ground: '#1e2b22', groundDark: '#16211a',
    far: '#1a3a2e', mid: '#14301f', near: '#0e2415',
    accent: '#e9f5a1', leaf: '#90be6d',
    props: ['pine', 'mushroom', 'firefly-bush', 'gate'],
    particle: 'firefly',
  },
];

export const PALETTE = {
  backdrop: '#14100c',
  panel: '#241d18',
  panelEdge: '#4a3a28',
  text: '#fdf6e3',
  muted: '#c9b896',
  turkeyBody: '#b5651d',
  turkeyDark: '#8a4a12',
  turkeyTail: ['#d2691e', '#e8a33c', '#f2c94c'],
  turkeyHead: '#f4ead5',
  wattle: '#e5534b',
  farmerShirt: '#5b7a3a',
  farmerPants: '#3a4a6b',
  farmerHat: '#d9a441',
  farmerSkin: '#e8b88a',
  danger: '#e63946',
  good: '#90be6d',
  gold: '#ffd60a',
  heart: '#ef476f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run-v3.best';

/** How many obstacles / pickups / props can exist at once; pools are allocated once. */
export const POOL = { obstacle: 24, pickup: 20, particle: 220, popup: 12, prop: 40 };
