// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Canvas
// gradients for the star and the nebulae, canvas text for the HUD and the panels. Text that holds
// a number is rebuilt only when the number changes, so a frame allocates nothing.
import { FIELD, FLARE, FONT, KEEPER, LIVES, PALETTE, STAR } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 720, top: 150, line: 34, bottom: 72 };
const ORBIT_RADII = [140, 200, 260, 320];
const STARFIELD_COUNT = 150;
const FLARE_FX_SECONDS = 0.45;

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
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('Final score ');
  const bestLabel = cachedLabel('Best ');
  const comboLabel = cachedLabel('COMBO x');

  // The background sky: one fixed set of stars, so the backdrop never flickers between frames.
  const sky = [];
  const skyRandom = createRandom(20261201);
  for (let index = 0; index < STARFIELD_COUNT; index += 1) {
    sky.push({
      x: skyRandom.range(0, FIELD.width),
      y: skyRandom.range(0, FIELD.height),
      radius: skyRandom.range(0.6, 2.2),
      phase: skyRandom.range(0, Math.PI * 2),
      speed: skyRandom.range(0.5, 2),
    });
  }

  let nebulaA = null;
  let nebulaB = null;
  let starGlow = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;

    nebulaA = context.createRadialGradient(240, 150, 0, 240, 150, 420);
    nebulaA.addColorStop(0, PALETTE.nebulaA);
    nebulaA.addColorStop(1, 'rgba(26, 20, 64, 0)');
    nebulaB = context.createRadialGradient(1060, 580, 0, 1060, 580, 460);
    nebulaB.addColorStop(0, PALETTE.nebulaB);
    nebulaB.addColorStop(1, 'rgba(13, 43, 61, 0)');
    starGlow = context.createRadialGradient(FIELD.cx, FIELD.cy, 0, FIELD.cx, FIELD.cy, 190);
    starGlow.addColorStop(0, 'rgba(255, 215, 106, 0.55)');
    starGlow.addColorStop(0.45, 'rgba(255, 157, 60, 0.18)');
    starGlow.addColorStop(1, 'rgba(255, 157, 60, 0)');
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawSky(now) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = nebulaA;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = nebulaB;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of sky) {
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(now * 0.001 * star.speed + star.phase));
      context.globalAlpha = alpha;
      context.fillStyle = '#dfe8ff';
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawStar() {
    context.fillStyle = starGlow;
    context.beginPath();
    context.arc(FIELD.cx, FIELD.cy, 190, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.starEdge;
    context.beginPath();
    context.arc(FIELD.cx, FIELD.cy, STAR.radius + 8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.starMid;
    context.beginPath();
    context.arc(FIELD.cx, FIELD.cy, STAR.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.starCore;
    context.beginPath();
    context.arc(FIELD.cx, FIELD.cy, STAR.radius - 14, 0, Math.PI * 2);
    context.fill();
  }

  function drawOrbits() {
    context.strokeStyle = PALETTE.orbitRing;
    context.lineWidth = 1;
    for (const radius of ORBIT_RADII) {
      context.beginPath();
      context.arc(FIELD.cx, FIELD.cy, radius, 0, Math.PI * 2);
      context.stroke();
    }
  }

  /** A four-point sparkle, the shard's shape, centred at (x, y) with the given size. */
  function sparkle(x, y, size, rotation) {
    context.beginPath();
    for (let point = 0; point < 4; point += 1) {
      const angle = rotation + (point * Math.PI) / 2;
      const outerX = x + Math.cos(angle) * size;
      const outerY = y + Math.sin(angle) * size;
      const innerAngle = angle + Math.PI / 4;
      const innerX = x + Math.cos(innerAngle) * size * 0.28;
      const innerY = y + Math.sin(innerAngle) * size * 0.28;
      if (point === 0) context.moveTo(outerX, outerY);
      else context.lineTo(outerX, outerY);
      context.lineTo(innerX, innerY);
    }
    context.closePath();
  }

  function drawShards(state) {
    for (const shard of state.shards) {
      if (!shard.active) continue;
      const x = FIELD.cx + shard.radius * Math.cos(shard.angle);
      const y = FIELD.cy + shard.radius * Math.sin(shard.angle);
      const size = 13 + 3 * Math.sin(shard.pulse);
      // A shard near the end of its life blinks out.
      if (shard.ttl < 2 && Math.floor(shard.ttl * 6) % 2 === 0) continue;
      context.fillStyle = PALETTE.shardHalo;
      context.beginPath();
      context.arc(x, y, size + 10, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.shard;
      sparkle(x, y, size, shard.pulse * 0.4);
      context.fill();
    }
  }

  function drawComets(state) {
    for (const comet of state.comets) {
      if (!comet.active) continue;
      const speed = Math.sqrt(comet.vx * comet.vx + comet.vy * comet.vy) || 1;
      const tailX = comet.x - (comet.vx / speed) * comet.radius * 3.2;
      const tailY = comet.y - (comet.vy / speed) * comet.radius * 3.2;
      context.strokeStyle = PALETTE.cometTail;
      context.lineWidth = comet.radius * 0.9;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(tailX, tailY);
      context.lineTo(comet.x, comet.y);
      context.stroke();
      context.fillStyle = PALETTE.comet;
      context.beginPath();
      context.arc(comet.x, comet.y, comet.radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffb3ba';
      context.beginPath();
      context.arc(comet.x - comet.radius * 0.25, comet.y - comet.radius * 0.25, comet.radius * 0.45, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawKeeper(state) {
    const keeper = state.keeper;
    // The trail: oldest to newest, fading out. trailHead is the newest point, so the oldest
    // one follows it in the ring.
    const trail = state.trail;
    const trailHead = state.trailHead;
    context.strokeStyle = 'rgba(126, 240, 255, 0.35)';
    context.lineWidth = 3;
    context.lineCap = 'round';
    context.beginPath();
    for (let index = 0; index < trail.length; index += 1) {
      const point = trail[(trailHead + 1 + index) % trail.length];
      if (index === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    }
    context.stroke();

    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (keeper.invulnerable === 0 || Math.floor(keeper.invulnerable * 10) % 2 === 1) {
      context.fillStyle = PALETTE.keeper;
      context.beginPath();
      context.arc(keeper.x, keeper.y, KEEPER.radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.keeperRing;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(keeper.x, keeper.y, KEEPER.radius + 6, 0, Math.PI * 2);
      context.stroke();
      // A little antenna pointing away from the star.
      const away = Math.atan2(keeper.y - FIELD.cy, keeper.x - FIELD.cx);
      context.strokeStyle = PALETTE.keeper;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(keeper.x + Math.cos(away) * KEEPER.radius, keeper.y + Math.sin(away) * KEEPER.radius);
      context.lineTo(keeper.x + Math.cos(away) * (KEEPER.radius + 12), keeper.y + Math.sin(away) * (KEEPER.radius + 12));
      context.stroke();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(keeper.x + Math.cos(away) * (KEEPER.radius + 13), keeper.y + Math.sin(away) * (KEEPER.radius + 13), 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawFlare(state) {
    if (state.flareFx <= 0) return;
    const progress = 1 - state.flareFx / FLARE_FX_SECONDS;
    context.strokeStyle = PALETTE.flare;
    context.lineWidth = 5 * (1 - progress) + 1;
    context.beginPath();
    context.arc(state.keeper.x, state.keeper.y, FLARE.radius * (0.2 + 0.8 * progress), 0, Math.PI * 2);
    context.stroke();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), FIELD.width / 2, 18, 30, PALETTE.text, 'center');
    if (state.combo >= 2) {
      text(comboLabel(state.combo), FIELD.width / 2, 52, 20, PALETTE.shard, 'center');
    }
    text(waveLabel(state.wave), FIELD.width - 24, 20, 26, PALETTE.text, 'right');
    // Lives: little keeper dots in the top-left corner, spent ones dimmed.
    text('LIVES', 24, 22, 22, PALETTE.text, 'left');
    for (let life = 0; life < LIVES; life += 1) {
      context.fillStyle = life < state.lives ? PALETTE.keeper : 'rgba(126, 240, 255, 0.18)';
      context.beginPath();
      context.arc(110 + life * 30, 32, 9, 0, Math.PI * 2);
      context.fill();
    }
    // Flare readiness, bottom-left.
    const flareText = state.flareCooldown > 0 ? `FLARE ${state.flareCooldown.toFixed(0)}s` : 'FLARE READY — click or F';
    text(flareText, 24, FIELD.height - 34, 18, state.flareCooldown > 0 ? PALETTE.muted : PALETTE.keeper, 'left');
    // Shards left in this wave, bottom-right.
    const left = Math.max(0, state.shardsTotal - state.shardsCollected);
    text(`SHARDS LEFT ${left}`, FIELD.width - 24, FIELD.height - 34, 18, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(10, 12, 26, 0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = 'rgba(126, 240, 255, 0.35)';
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 52, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.shard, 'center');
  }

  const TITLE_LINES = [
    'Steer your keeper around the star, gather every shard.',
    'Dodge the void comets — or shatter them with a flare.',
    '← → orbit speed · ↑ ↓ change orbit · mouse steers',
    'Click or F fires the flare · P pauses',
    '',
  ];
  const PAUSED_LINES = ['The comets will wait for you.'];
  const OVER_LINES = ['', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, now) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(now);
    drawOrbits();
    drawStar();
    drawShards(state);
    drawComets(state);
    drawKeeper(state);
    drawFlare(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('STARKEEPER', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      drawPanel('Game over', OVER_LINES, 'Press Space or click to play again');
    }
  }

  /** Convert a canvas CSS-pixel position to field coordinates (for the mouse steering). */
  function canvasToField(x, y) {
    const ratio = window.devicePixelRatio || 1;
    return { x: (x * ratio - view.x) / view.scale, y: (y * ratio - view.y) / view.scale };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, canvasToField };
}
