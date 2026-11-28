// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. Three parallax
// layers (far hills, mid trees/buildings, near ground) scroll at different
// rates; each stage has its own sky, light and props; particles, popups, the
// HUD and the screens are painted on top. Flat shapes, canvas text, no images.
import { FIELD, FONT, OBSTACLES, PALETTE, PICKUPS, STAGES, STAGE_LOOK, TURKEY } from './config.js';
import { STATE_CHASE, STATE_LUNGE, STATE_SEARCH, STATE_STUN, STATE_TELEGRAPH } from './farmer.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

const LIFE_SIZE = 22;
const LIFE_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const comboLabel = cachedLabel('COMBO x');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  function ellipse(x, y, rx, ry, color, rotation) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, rotation || 0, 0, Math.PI * 2);
    context.fill();
  }

  /** A triangle. */
  function tri(x1, y1, x2, y2, x3, y3, color) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.lineTo(x3, y3);
    context.closePath();
    context.fill();
  }

  // ---- background ---------------------------------------------------------
  function drawSky(look, scrollX, elapsed) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, look.skyTop);
    grad.addColorStop(0.55, look.skyMid);
    grad.addColorStop(1, look.skyBot);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun / moon with a soft halo.
    circle(look.sunX, look.sunY, 54, look.sun + '33');
    circle(look.sunX, look.sunY, 38, look.sun);
    // Drifting clouds.
    context.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 397 + 120 - scrollX * 0.05) % 1500 + 1500) % 1500 - 110;
      const cy = 60 + i * 46;
      ellipse(cx, cy, 70, 18, 'rgba(255,255,255,0.16)');
      ellipse(cx + 44, cy + 6, 52, 14, 'rgba(255,255,255,0.16)');
    }
  }

  function drawParallax(look, scrollX) {
    // Far hills.
    context.fillStyle = look.far;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) {
      const wx = x + scrollX * 0.12;
      context.lineTo(x, FIELD.groundY - 120 - Math.sin(wx * 0.004) * 46 - Math.sin(wx * 0.0013) * 30);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    // Mid trees / buildings.
    context.fillStyle = look.mid;
    for (let i = 0; i < 10; i += 1) {
      const wx = i * 260;
      const sx = ((wx - scrollX * 0.3) % 1560 + 1560) % 1560 - 140;
      tri(sx, FIELD.groundY, sx + 34, FIELD.groundY, sx + 17, FIELD.groundY - 110, look.mid);
      rect(sx + 8, FIELD.groundY - 46, 18, 46, look.mid);
    }
    // Near fence line.
    context.fillStyle = look.near;
    for (let x = 0; x < FIELD.width; x += 64) {
      const sx = x - ((scrollX * 0.6) % 64);
      rect(sx, FIELD.groundY - 26, 6, 26, look.near);
    }
    rect(0, FIELD.groundY - 12, FIELD.width, 6, look.near);
    // Ground.
    context.fillStyle = look.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = look.groundDark;
    context.fillRect(0, FIELD.groundY, FIELD.width, 8);
    // Ground speckles.
    context.fillStyle = look.groundDark;
    for (let i = 0; i < 24; i += 1) {
      const sx = ((i * 173 - scrollX) % 1400 + 1400) % 1400 - 60;
      rect(sx, FIELD.groundY + 24 + (i % 4) * 16, 14, 3, look.groundDark);
    }
  }

  // ---- props --------------------------------------------------------------
  function drawProp(prop, look) {
    const x = prop.x;
    const y = prop.y;
    const s = prop.scale;
    switch (prop.kind) {
      case 'sunflower':
        rect(x, y - 90 * s, 5, 90 * s, '#5a7a3a');
        circle(x + 2, y - 98 * s, 16 * s, '#f2c94c');
        circle(x + 2, y - 98 * s, 8 * s, '#8a5a2a');
        break;
      case 'fencepost':
        rect(x, y - 60 * s, 10, 60 * s, '#8a6a42');
        rect(x - 4, y - 64 * s, 18, 8, '#8a6a42');
        break;
      case 'haystack':
        tri(x - 40 * s, y, x + 40 * s, y, x, y - 70 * s, '#d9a441');
        tri(x - 26 * s, y, x + 26 * s, y, x, y - 48 * s, '#c08a2e');
        break;
      case 'chicken-coop':
        rect(x - 44 * s, y - 54 * s, 88 * s, 54 * s, '#a86438');
        tri(x - 50 * s, y - 54 * s, x + 50 * s, y - 54 * s, x, y - 84 * s, '#7a4a26');
        circle(x - 14 * s, y - 20 * s, 5, '#1d1d1d');
        break;
      case 'barn-wall':
        rect(x - 70 * s, y - 150 * s, 140 * s, 150 * s, '#8a3b2e');
        rect(x - 70 * s, y - 150 * s, 140 * s, 12, '#6d2c22');
        rect(x - 8, y - 90 * s, 16, 90 * s, '#4a241a');
        break;
      case 'lantern-post':
        rect(x, y - 110 * s, 6, 110 * s, '#3a2e2a');
        rect(x - 26, y - 110 * s, 58, 6, '#3a2e2a');
        circle(x + 28, y - 96 * s, 10, '#ffb703');
        circle(x + 28, y - 96 * s, 16, 'rgba(255,183,3,0.25)');
        break;
      case 'barrel-stack':
        ellipse(x, y - 22 * s, 26 * s, 30 * s, '#7a4a26');
        ellipse(x + 34, y - 16 * s, 22 * s, 24 * s, '#8a5a2e');
        break;
      case 'hayloft':
        rect(x - 60 * s, y - 120 * s, 120 * s, 14, '#6d4c2e');
        tri(x - 40 * s, y - 120 * s, x + 40 * s, y - 120 * s, x, y - 160 * s, '#d9a441');
        break;
      case 'window':
        rect(x - 30, y - 150 * s, 60, 80, '#2c3e6b');
        rect(x - 30, y - 150 * s, 60, 6, '#4a3a28');
        rect(x - 2, y - 150 * s, 4, 80, '#4a3a28');
        circle(x + 12, y - 130 * s, 10, '#ffe9a8');
        break;
      case 'hanging-garlic':
        rect(x, y - 130 * s, 4, 40, '#c9b896');
        circle(x + 2, y - 82 * s, 9, '#f4ead5');
        circle(x + 2, y - 66 * s, 9, '#efe3c8');
        break;
      case 'pot-rack':
        rect(x - 50, y - 140 * s, 100, 6, '#2b211e');
        ellipse(x - 24, y - 116 * s, 16, 12, '#5a5a5a');
        ellipse(x + 24, y - 116 * s, 16, 12, '#3d3d3d');
        break;
      case 'table':
        rect(x - 60 * s, y - 46 * s, 120 * s, 10, '#7a4a26');
        rect(x - 52 * s, y - 36 * s, 8, 36 * s, '#5f3a1e');
        rect(x + 44 * s, y - 36 * s, 8, 36 * s, '#5f3a1e');
        ellipse(x, y - 56 * s, 14, 8, '#e8e0d0');
        break;
      case 'pine':
        tri(x - 34 * s, y - 40 * s, x + 34 * s, y - 40 * s, x, y - 150 * s, '#1a3a2e');
        tri(x - 26 * s, y - 80 * s, x + 26 * s, y - 80 * s, x, y - 170 * s, '#14301f');
        rect(x - 4, y - 40 * s, 8, 40 * s, '#3a2a1a');
        break;
      case 'mushroom':
        rect(x - 3, y - 22 * s, 6, 22 * s, '#f4ead5');
        ellipse(x, y - 24 * s, 16 * s, 10 * s, '#e5534b');
        break;
      case 'firefly-bush':
        ellipse(x, y - 16 * s, 34 * s, 18 * s, '#0e2415');
        break;
      case 'gate':
        rect(x - 70, y - 190, 14, 190, '#5f4526');
        rect(x + 56, y - 190, 14, 190, '#5f4526');
        tri(x - 84, y - 190, x + 84, y - 190, x, y - 240, '#3a2a1a');
        circle(x, y - 200, 12, '#ffd60a');
        circle(x, y - 200, 22, 'rgba(255,214,10,0.3)');
        break;
      default:
        break;
    }
  }

  // ---- obstacles ----------------------------------------------------------
  function drawObstacle(o, elapsed) {
    const def = OBSTACLES[o.type];
    const x = o.x;
    const y = o.y;
    const w = o.width;
    const h = o.height;
    switch (o.type) {
      case 'fence':
        rect(x, y + 8, w, 10, '#8a6a42');
        rect(x, y + 34, w, 10, '#8a6a42');
        rect(x + 4, y, 8, h, '#7a5a34');
        rect(x + w - 12, y, 8, h, '#7a5a34');
        break;
      case 'haybale':
        ellipse(x + w / 2, y + h / 2, w / 2, h / 2 - 6, '#d9a441');
        ellipse(x + w / 2, y + h / 2, w / 2 - 10, h / 2 - 14, '#c08a2e');
        break;
      case 'mud':
        ellipse(x + w / 2, y + h / 2, w / 2, h, '#4a3226');
        ellipse(x + w / 2 - 18, y + h / 2, w / 5, h * 0.7, '#5f4526');
        break;
      case 'chicken':
        ellipse(x + w / 2, y + h - 12, 20, 14, '#f4ead5');
        circle(x + w / 2 + 12, y + 12, 10, '#f4ead5');
        tri(x + w / 2 + 20, y + 10, x + w / 2 + 30, y + 13, x + w / 2 + 20, y + 16, '#e5534b');
        circle(x + w / 2 + 8, y - 2, 6, '#e5534b');
        break;
      case 'rake':
        rect(x, y + h - 8, w, 8, '#8a5a2a');
        for (let i = 0; i < 4; i += 1) rect(x + 4 + i * 9, y + 4, 4, 12, '#c9ced6');
        break;
      case 'barrel':
        ellipse(x + w / 2, y + h / 2, w / 2, h / 2, '#7a4a26');
        rect(x, y + h * 0.3, w, 6, '#3a2a1a');
        rect(x, y + h * 0.65, w, 6, '#3a2a1a');
        break;
      case 'lantern': {
        const swing = Math.sin(o.swing) * 26;
        rect(x + w / 2 - 2, y - 60, 4, 60, '#3a2e2a');
        circle(x + w / 2 + swing, y + 16, 14, '#ffb703');
        circle(x + w / 2 + swing, y + 16, 22, 'rgba(255,183,3,0.25)');
        break;
      }
      case 'pitchfork':
        rect(x + w / 2 - 3, y + 20, 6, h - 20, '#8a5a2a');
        for (let i = 0; i < 3; i += 1) tri(x + 2 + i * 12, y + 20, x + 8 + i * 12, y + 20, x + 5 + i * 12, y, '#c9ced6');
        break;
      case 'cart':
        rect(x, y + 30, w, h - 30, '#8a5a2a');
        rect(x + 6, y + 10, w - 12, 24, '#d9a441');
        circle(x + 22, y + h - 8, 14, '#3a2a1a');
        circle(x + w - 22, y + h - 8, 14, '#3a2a1a');
        break;
      case 'beam':
        rect(x, y, w, 14, '#6d4c2e');
        rect(x, y + 14, w, 8, '#5a3d24');
        text('!', x + w / 2, y + h - 4, 16, '#ffd60a', 'center');
        break;
      case 'pot':
        ellipse(x + w / 2, y + h / 2, w / 2, h / 2, '#3d3d3d');
        ellipse(x + w / 2, y + 8, w / 2 - 8, 8, '#1d1d1d');
        rect(x - 6, y + 14, 10, 8, '#3d3d3d');
        rect(x + w - 4, y + 14, 10, 8, '#3d3d3d');
        break;
      case 'panstack':
        for (let i = 0; i < 3; i += 1) {
          ellipse(x + w / 2, y + h - 14 - i * 26, w / 2 - i * 4, 12, i % 2 ? '#5a5a5a' : '#3d3d3d');
        }
        rect(x + w / 2 - 4, y - 16, 8, 20, '#8a5a2a');
        break;
      case 'oven': {
        rect(x, y, w, h, '#2b2b2b');
        rect(x + 10, y + 12, w - 20, h - 24, '#1d1d1d');
        const flick = 0.7 + Math.sin(elapsed * 9 + x) * 0.3;
        context.fillStyle = `rgba(255,${Math.floor(120 + 80 * flick)},40,${0.75 * flick + 0.2})`;
        context.beginPath();
        context.ellipse(x + w / 2, y + h - 16, 22, 18 + 8 * flick, 0, 0, Math.PI * 2);
        context.fill();
        break;
      }
      case 'kniferack':
        rect(x, y, w, 12, '#6d4c2e');
        for (let i = 0; i < 3; i += 1) {
          tri(x + 6 + i * 16, y + 12, x + 16 + i * 16, y + 12, x + 11 + i * 16, y + 40, '#c9ced6');
        }
        break;
      case 'rollingpin':
        ellipse(x + w / 2, y + h / 2, w / 2, h / 2, '#d9a441');
        rect(x - 8, y + h / 2 - 3, 10, 6, '#8a5a2a');
        rect(x + w - 2, y + h / 2 - 3, 10, 6, '#8a5a2a');
        break;
      default:
        rect(x, y, w, h, '#e63946');
        break;
    }
    void def;
  }

  // ---- pickups ------------------------------------------------------------
  function drawPickup(p) {
    const bobY = p.y + Math.sin(p.bob) * 5;
    const x = p.x + 15;
    const y = bobY + 15;
    switch (p.type) {
      case 'corn':
        ellipse(x, y, 10, 15, '#f2c94c');
        for (let i = -1; i <= 1; i += 1) circle(x + i * 6, y - 6, 2, '#d9a441');
        break;
      case 'goldcorn':
        circle(x, y, 20, 'rgba(255,214,10,0.25)');
        ellipse(x, y, 11, 16, '#ffd60a');
        for (let i = -1; i <= 1; i += 1) circle(x + i * 6, y - 6, 2, '#b8860b');
        break;
      case 'feather':
        context.fillStyle = '#f4ead5';
        context.beginPath();
        context.ellipse(x, y, 6, 15, 0.5, 0, Math.PI * 2);
        context.fill();
        break;
      case 'chili':
        ellipse(x, y, 8, 14, '#e63946', 0.4);
        tri(x + 4, y - 12, x + 10, y - 18, x + 8, y - 8, '#5a7a3a');
        break;
      case 'heart':
        circle(x - 6, y - 3, 7, '#ef476f');
        circle(x + 6, y - 3, 7, '#ef476f');
        tri(x - 12, y, x + 12, y, x, y + 14, '#ef476f');
        break;
      case 'pie':
        tri(x - 12, y + 8, x + 12, y + 8, x, y - 12, '#d9a441');
        circle(x, y - 2, 4, '#8a5a2a');
        break;
      default:
        break;
    }
    void PICKUPS;
  }

  // ---- turkey ---------------------------------------------------------------
  function drawTurkey(t, elapsed) {
    if (t.hiding) return; // hidden behind a hay bale / barrel / pot
    const cx = t.x + t.width / 2;
    const feet = t.y + t.height;
    const runPhase = elapsed * 14;
    const legSwing = t.grounded && !t.hiding ? Math.sin(runPhase) * 8 : 0;
    const blink = t.invulnerable > 0 && Math.floor(t.invulnerable * 10) % 2 === 0;
    if (blink) return;
    context.save();
    context.translate(cx, feet);
    context.scale(1 / t.stretch, t.squash * t.stretch);
    // Tail fan.
    for (let i = 0; i < 3; i += 1) {
      context.fillStyle = PALETTE.turkeyTail[i];
      context.beginPath();
      context.arc(0, -18, t.width * (0.62 - i * 0.12), Math.PI, 0);
      context.fill();
    }
    // Body.
    ellipse(0, -26, t.width * 0.36, t.height * 0.42, PALETTE.turkeyBody);
    ellipse(-6, -20, t.width * 0.2, t.height * 0.26, PALETTE.turkeyDark);
    // Legs.
    context.fillStyle = '#e8a33c';
    context.fillRect(-10 + legSwing, -12, 4, 12);
    context.fillRect(6 - legSwing, -12, 4, 12);
    // Wing.
    ellipse(-4, -26, 12, 16, PALETTE.turkeyDark, -0.4);
    // Head + beak + wattle.
    context.fillStyle = PALETTE.turkeyHead;
    context.fillRect(8, -62, 16, 20);
    tri(24, -56, 36, -52, 24, -48, '#e8a33c');
    context.fillStyle = PALETTE.wattle;
    context.fillRect(14, -46, 6, 12);
    circle(14, -58, 2, '#1d1d1d');
    context.restore();
  }

  // ---- farmer ---------------------------------------------------------------
  function drawFarmer(f, turkeyX, elapsed) {
    const fx = turkeyX - f.gap;
    if (fx < -140 || fx > FIELD.width + 140) return;
    const feet = FIELD.groundY;
    const phase = f.walkPhase;
    const legSwing = Math.sin(phase * 6) * 10;
    const crouch = f.mode === STATE_TELEGRAPH ? 14 : 0;
    const dizzy = f.mode === STATE_STUN;
    context.save();
    context.translate(fx + 32, feet - crouch);
    // Legs.
    context.fillStyle = PALETTE.farmerPants;
    context.fillRect(-12 + legSwing, -34, 9, 34);
    context.fillRect(3 - legSwing, -34, 9, 34);
    // Body (overalls).
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(-16, -72, 32, 40);
    context.fillStyle = PALETTE.farmerPants;
    context.fillRect(-14, -52, 28, 22);
    // Arms: reaching forward when chasing or lunging.
    context.fillStyle = PALETTE.farmerShirt;
    const reach = f.mode === STATE_CHASE || f.mode === STATE_LUNGE ? 14 : 0;
    context.fillRect(10 + reach, -66, 16, 8);
    context.fillRect(-26, -66, 14, 8);
    // Head + hat.
    circle(0, -84, 13, PALETTE.farmerSkin);
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(-16, -96, 32, 6);
    context.fillRect(-11, -108, 22, 14);
    // Eyes (angry when chasing).
    context.fillStyle = '#1d1d1d';
    if (f.mode === STATE_CHASE || f.mode === STATE_LUNGE) {
      context.fillRect(2, -88, 4, 3);
      context.fillRect(9, -88, 4, 3);
    } else {
      circle(4, -86, 1.6, '#1d1d1d');
      circle(10, -86, 1.6, '#1d1d1d');
    }
    context.restore();
    // Telegraph "!" and wind-up flash.
    if (f.mode === STATE_TELEGRAPH) {
      text('!', fx + 32, feet - 130, 44, '#e63946', 'center');
      circle(fx + 32, feet - 132, 26, 'rgba(230,57,70,0.18)');
    }
    if (dizzy) {
      for (let i = 0; i < 3; i += 1) {
        const a = elapsed * 5 + (i * Math.PI * 2) / 3;
        text('*', fx + 32 + Math.cos(a) * 24, feet - 116 + Math.sin(a) * 8, 22, '#ffd60a', 'center');
      }
    }
    if (f.mode === STATE_SEARCH) {
      text('?', fx + 32, feet - 130, 34, '#ffd60a', 'center');
    }
  }

  // ---- particles / popups ---------------------------------------------------
  function drawParticles(particles) {
    for (const p of particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      context.globalAlpha = alpha;
      if (p.kind === 'firefly') {
        circle(p.x, p.y, p.size + 3, 'rgba(233,245,161,0.25)');
        circle(p.x, p.y, p.size, '#e9f5a1');
      } else if (p.kind === 'ember') {
        circle(p.x, p.y, p.size, '#ff9f1c');
      } else if (p.kind === 'leaf') {
        ellipse(p.x, p.y, p.size, p.size * 0.6, '#7fb069', p.life);
      } else if (p.kind === 'feather') {
        ellipse(p.x, p.y, p.size * 0.5, p.size, '#f4ead5', 0.6);
      } else if (p.kind === 'sparkle') {
        text('*', p.x, p.y, p.size * 4, '#ffd60a', 'center');
      } else {
        circle(p.x, p.y, p.size, p.color);
      }
    }
    context.globalAlpha = 1;
  }

  function drawPopups(popups) {
    for (const p of popups) {
      if (!p.active) continue;
      context.globalAlpha = Math.min(1, (p.life / p.maxLife) * 1.4);
      text(p.text, p.x, p.y, p.size, p.color, 'center');
    }
    context.globalAlpha = 1;
  }

  // ---- HUD ------------------------------------------------------------------
  function drawHud(state, screen) {
    // A dark strip behind the top row so the text reads on every sky.
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.fillRect(0, 0, FIELD.width, 84);
    context.textBaseline = 'top';
    text(scoreLabel(Math.floor(state.score)), 24, 18, 28, PALETTE.text, 'left');
    text(`Stage ${state.stageIndex + 1} · ${STAGES[state.stageIndex].name}`, FIELD.width / 2, 18, 22, PALETTE.text, 'center');
    const dist = `${Math.floor(state.distance)} m / ${1400} m`;
    text(dist, FIELD.width / 2, 46, 20, PALETTE.text, 'center');
    // Lives as hearts.
    const firstLife = FIELD.width - 24 - TURKEY.maxLives * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP;
    for (let life = 0; life < TURKEY.maxLives; life += 1) {
      const x = firstLife + life * (LIFE_SIZE + LIFE_GAP);
      if (life < state.lives) {
        circle(x + 6, 28, 7, '#ef476f');
        circle(x + 16, 28, 7, '#ef476f');
        tri(x, 30, x + 22, 30, x + 11, 44, '#ef476f');
      } else {
        circle(x + 6, 28, 7, '#4a3a28');
        circle(x + 16, 28, 7, '#4a3a28');
        tri(x, 30, x + 22, 30, x + 11, 44, '#4a3a28');
      }
    }
    // Combo.
    if (state.combo > 1) {
      text(comboLabel(state.combo), 24, 52, 24, '#ffd60a', 'left');
    }
    // Danger meter: how close the farmer is.
    const danger = state.farmer.mode === 'patrol' ? 0 : 1 - Math.min(1, state.farmer.gap / 420);
    if (danger > 0.05) {
      const w = 180;
      const x = FIELD.width - 24 - w;
      const y = 60;
      rect(x, y, w, 10, '#2b211e');
      rect(x, y, w * danger, 10, danger > 0.66 ? '#e63946' : '#ffb703');
      text('FARMER', x - 8, y - 2, 14, '#e63946', 'right');
    }
    // Effect timers.
    let fxY = 84;
    if (state.featherTimer > 0) {
      text(`Feather shield ${state.featherTimer.toFixed(0)}s`, 24, fxY, 18, '#f4ead5', 'left');
      fxY += 24;
    }
    if (state.chiliTimer > 0) {
      text(`Chili rush ${state.chiliTimer.toFixed(0)}s`, 24, fxY, 18, '#e63946', 'left');
      fxY += 24;
    }
    void screen;
  }

  function drawBanner(state) {
    if (state.stageBanner <= 0) return;
    const alpha = Math.min(1, state.stageBanner);
    context.globalAlpha = alpha;
    const stage = STAGES[state.stageIndex];
    text(stage.name, FIELD.width / 2, 200, 54, PALETTE.text, 'center');
    text(stage.sub, FIELD.width / 2, 250, 24, PALETTE.muted, 'center');
    if (state.finalChase) {
      text('THE FOREST GATE — RUN!', FIELD.width / 2, 300, 30, '#e9f5a1', 'center');
    }
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const lineH = 34;
    const height = 170 + lines.length * lineH;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 74, 46, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * lineH, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 23, '#f2c94c', 'center');
  }

  /** Paint one frame: the world, then the HUD or a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    const look = STAGE_LOOK[state.stageIndex];
    drawSky(look, state.scrollX, state.elapsed);
    drawParallax(look, state.scrollX);
    // The gate stands at the end of the forest: draw it once the finale starts.
    if (state.gateLit) {
      const gateX = FIELD.width - 160 + (1400 - state.distance) * 24 * 0.4;
      drawProp({ kind: 'gate', x: Math.max(200, gateX), y: FIELD.groundY, variant: 0, scale: 1 }, look);
    }
    for (const prop of state.props) if (prop.active) drawProp(prop, look);
    for (const o of state.obstacles) if (o.active) drawObstacle(o, state.elapsed);
    for (const p of state.pickups) if (p.active) drawPickup(p);
    drawTurkey(state.turkey, state.elapsed);
    drawFarmer(state.farmer, state.turkey.x, state.elapsed);
    drawParticles(state.particles);
    drawPopups(state.popups);

    if (screen === SCREEN_TITLE) {
      drawPanel(
        'The Great Turkey Escape',
        ['The farmer wants you for Thanksgiving dinner. Run!', 'Space / click: jump (twice in the air) · S: slide · H: hide', 'Dodge the oven and the carving knife. Reach the Forest Gate.', `Best ${Math.floor(best)} pts`],
        'Press Space or click to start',
      );
      return;
    }
    drawHud(state, screen);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer waits. The oven stays hot.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel(
        'Caught for dinner!',
        [`Score ${Math.floor(state.score)}`, `Distance ${Math.floor(state.distance)} m`, `Best ${Math.floor(best)} pts`],
        'Press Space or click to try again',
      );
    } else if (screen === SCREEN_ESCAPED) {
      drawPanel(
        'ESCAPED!',
        ['Through the Forest Gate — free at last!', `Score ${Math.floor(state.score)}  ·  Distance 1,400 m`, `Best ${Math.floor(best)} pts`],
        'Press Space or click to run again',
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
