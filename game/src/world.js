// The game's rules and state, with no drawing and no browser in it: the keeper satellite on its
// orbit around the star, the star shards it gathers, the void comets it dodges, the flare that
// shatters comets, score, lives, combo and waves. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing about screens or
// sound. Nothing here allocates after createWorld returns.
import { COMET, FIELD, FLARE, KEEPER, LIVES, SHARD, STAR, WAVE } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_SHARD = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_FLARE = 16;

/** Shards and comets live in fixed pools, allocated once, at boot. */
const SHARD_POOL = 12;
const COMET_POOL = 16;
const TRAIL_LENGTH = 26;

function distanceSquared(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

/** Shortest signed turn from `from` to `to`, in (-PI, PI]. */
function angleDelta(from, to) {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta <= -Math.PI) delta += Math.PI * 2;
  return delta;
}

export function createWorld(random) {
  const keeper = {
    angle: -Math.PI / 2,
    radius: 220,
    omega: KEEPER.startOmega,
    invulnerable: 0,
    x: FIELD.cx,
    y: FIELD.cy - 220,
  };
  const trail = [];
  for (let index = 0; index < TRAIL_LENGTH; index += 1) trail.push({ x: FIELD.cx, y: FIELD.cy - 220 });

  const shards = [];
  for (let index = 0; index < SHARD_POOL; index += 1) {
    shards.push({ active: false, angle: 0, radius: 0, ttl: 0, pulse: 0 });
  }
  const comets = [];
  for (let index = 0; index < COMET_POOL; index += 1) {
    comets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, radius: COMET.radius });
  }

  const state = {
    keeper,
    trail,
    trailHead: 0,
    shards,
    comets,
    score: 0,
    lives: LIVES,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    flareCooldown: 0,
    flareFx: 0,
    shardsSpawned: 0,
    shardsCollected: 0,
    shardsTotal: WAVE.baseShards,
    shardTimer: 0.5,
    cometTimer: 2,
    elapsed: 0,
  };

  function reset() {
    keeper.angle = -Math.PI / 2;
    keeper.radius = 220;
    keeper.omega = KEEPER.startOmega;
    keeper.invulnerable = 0;
    keeper.x = FIELD.cx;
    keeper.y = FIELD.cy - 220;
    for (let index = 0; index < TRAIL_LENGTH; index += 1) {
      trail[index].x = keeper.x;
      trail[index].y = keeper.y;
    }
    state.trailHead = 0;
    for (const shard of shards) shard.active = false;
    for (const comet of comets) comet.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.flareCooldown = 0;
    state.flareFx = 0;
    state.shardsSpawned = 0;
    state.shardsCollected = 0;
    state.shardsTotal = WAVE.baseShards;
    state.shardTimer = 0.5;
    state.cometTimer = 2;
    state.elapsed = 0;
  }

  function freeShard() {
    for (let index = 0; index < shards.length; index += 1) if (!shards[index].active) return shards[index];
    return null;
  }

  function freeComet() {
    for (let index = 0; index < comets.length; index += 1) if (!comets[index].active) return comets[index];
    return null;
  }

  function activeShards() {
    let count = 0;
    for (const shard of shards) if (shard.active) count += 1;
    return count;
  }

  function spawnShard() {
    const shard = freeShard();
    if (shard === null) return;
    shard.active = true;
    // Shards sit on orbit rings between the burn radius and the field's edge.
    shard.radius = random.range(KEEPER.minRadius + 20, KEEPER.maxRadius - 10);
    shard.angle = random.range(0, Math.PI * 2);
    shard.ttl = SHARD.ttl;
    shard.pulse = random.range(0, Math.PI * 2);
    state.shardsSpawned += 1;
  }

  function spawnComet() {
    const comet = freeComet();
    if (comet === null) return;
    // Pick an edge point and aim at a spot near the star, so every comet crosses the orbits.
    const edge = random.int(0, 3);
    if (edge === 0) { comet.x = -20; comet.y = random.range(0, FIELD.height); }
    else if (edge === 1) { comet.x = FIELD.width + 20; comet.y = random.range(0, FIELD.height); }
    else if (edge === 2) { comet.x = random.range(0, FIELD.width); comet.y = -20; }
    else { comet.x = random.range(0, FIELD.width); comet.y = FIELD.height + 20; }
    const targetX = FIELD.cx + random.range(-220, 220);
    const targetY = FIELD.cy + random.range(-220, 220);
    const dx = targetX - comet.x;
    const dy = targetY - comet.y;
    const length = Math.sqrt(dx * dx + dy * dy) || 1;
    const speed = COMET.speed + COMET.speedPerWave * (state.wave - 1) + random.range(0, COMET.speedJitter);
    comet.vx = (dx / length) * speed;
    comet.vy = (dy / length) * speed;
    comet.radius = COMET.radius + random.range(-3, 5);
    comet.active = true;
  }

  function cometInterval() {
    return Math.max(COMET.minInterval, COMET.interval * COMET.intervalScale ** (state.wave - 1));
  }

  /**
   * Fire the flare: a shockwave that shatters every comet near the keeper. Returns the events
   * it caused (EVENT_FLARE, plus points already added to the score), or 0 while on cooldown.
   */
  function fireFlare() {
    if (state.flareCooldown > 0) return 0;
    state.flareCooldown = FLARE.cooldown;
    state.flareFx = 0.45;
    let shattered = 0;
    for (const comet of comets) {
      if (!comet.active) continue;
      if (distanceSquared(keeper.x, keeper.y, comet.x, comet.y) < FLARE.radius * FLARE.radius) {
        comet.active = false;
        shattered += 1;
      }
    }
    state.score += shattered * FLARE.pointsPerComet;
    return EVENT_FLARE;
  }

  /**
   * One fixed step. `steer` is { dOmega, dRadius, mouseAngle, mouseRadius, mouseActive }: the
   * keyboard nudges the orbit speed and radius, the mouse (when it moved recently) sets the orbit
   * the keeper eases toward. With `harmless` set (the title screen's backdrop) things drift but
   * nothing touches the keeper and nothing scores.
   */
  function step(dt, steer, harmless) {
    let events = 0;
    state.elapsed += dt;

    if (steer.mouseActive) {
      const turn = angleDelta(keeper.angle, steer.mouseAngle);
      const maxTurn = KEEPER.mouseEase * dt;
      keeper.angle += Math.max(-maxTurn, Math.min(maxTurn, turn));
      const radiusDelta = steer.mouseRadius - keeper.radius;
      const maxRadius = KEEPER.radiusSpeed * 1.6 * dt;
      keeper.radius += Math.max(-maxRadius, Math.min(maxRadius, radiusDelta));
      // The orbit speed settles toward its cruising speed while the mouse steers.
      keeper.omega += (KEEPER.startOmega - keeper.omega) * Math.min(1, dt * 2);
    } else {
      keeper.omega = Math.max(
        KEEPER.minOmega,
        Math.min(KEEPER.maxOmega, keeper.omega + steer.dOmega * KEEPER.omegaAccel * dt),
      );
      keeper.radius = Math.max(
        KEEPER.minRadius,
        Math.min(KEEPER.maxRadius, keeper.radius + steer.dRadius * KEEPER.radiusSpeed * dt),
      );
      keeper.angle += keeper.omega * dt;
    }
    if (keeper.angle > Math.PI * 2) keeper.angle -= Math.PI * 2;
    if (keeper.angle < 0) keeper.angle += Math.PI * 2;
    keeper.x = FIELD.cx + keeper.radius * Math.cos(keeper.angle);
    keeper.y = FIELD.cy + keeper.radius * Math.sin(keeper.angle);

    // The glowing trail follows the keeper's last positions.
    state.trailHead = (state.trailHead + 1) % TRAIL_LENGTH;
    trail[state.trailHead].x = keeper.x;
    trail[state.trailHead].y = keeper.y;

    if (keeper.invulnerable > 0) keeper.invulnerable = Math.max(0, keeper.invulnerable - dt);
    if (state.flareCooldown > 0) state.flareCooldown = Math.max(0, state.flareCooldown - dt);
    if (state.flareFx > 0) state.flareFx = Math.max(0, state.flareFx - dt);
    if (state.comboTimer > 0) {
      state.comboTimer = Math.max(0, state.comboTimer - dt);
      if (state.comboTimer === 0) state.combo = 0;
    }

    // Shards: spawn until the wave's quota is out, then wait for the last pickup.
    state.shardTimer -= dt;
    if (state.shardTimer <= 0 && state.shardsSpawned < state.shardsTotal && activeShards() < SHARD.maxConcurrent) {
      spawnShard();
      state.shardTimer += SHARD.spawnInterval;
    }

    state.cometTimer -= dt;
    if (state.cometTimer <= 0) {
      spawnComet();
      state.cometTimer += cometInterval();
    }

    const collectSq = SHARD.collectRadius * SHARD.collectRadius;
    for (const shard of shards) {
      if (!shard.active) continue;
      shard.ttl -= dt;
      shard.pulse += dt * 4;
      if (shard.ttl <= 0) {
        shard.active = false;
        if (!harmless) state.combo = 0;
        continue;
      }
      if (harmless) continue;
      const sx = FIELD.cx + shard.radius * Math.cos(shard.angle);
      const sy = FIELD.cy + shard.radius * Math.sin(shard.angle);
      if (distanceSquared(keeper.x, keeper.y, sx, sy) < collectSq) {
        shard.active = false;
        state.combo += 1;
        state.comboTimer = SHARD.comboWindow;
        const multiplier = Math.min(state.combo, SHARD.maxCombo);
        state.score += SHARD.points * multiplier;
        state.shardsCollected += 1;
        events |= EVENT_SHARD;
        if (state.shardsCollected >= state.shardsTotal) {
          state.score += WAVE.clearBonus * state.wave;
          state.wave = Math.min(WAVE.max, state.wave + 1);
          state.shardsSpawned = 0;
          state.shardsCollected = 0;
          state.shardsTotal = WAVE.baseShards + WAVE.shardsPerWave * (state.wave - 1);
          state.shardTimer = 0.8;
          events |= EVENT_WAVE;
        }
      }
    }

    const burnSq = STAR.burnRadius * STAR.burnRadius;
    for (const comet of comets) {
      if (!comet.active) continue;
      comet.x += comet.vx * dt;
      comet.y += comet.vy * dt;
      // Comets burn up in the star's glow, and leave the field behind them.
      if (distanceSquared(comet.x, comet.y, FIELD.cx, FIELD.cy) < burnSq
        || comet.x < -80 || comet.x > FIELD.width + 80 || comet.y < -80 || comet.y > FIELD.height + 80) {
        comet.active = false;
        continue;
      }
      if (harmless || keeper.invulnerable > 0) continue;
      const hitSq = (comet.radius + KEEPER.radius) * (comet.radius + KEEPER.radius);
      if (distanceSquared(keeper.x, keeper.y, comet.x, comet.y) < hitSq) {
        comet.active = false;
        state.lives -= 1;
        state.combo = 0;
        keeper.invulnerable = KEEPER.invulnerable;
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, fireFlare };
}
