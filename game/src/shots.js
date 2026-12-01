// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward from
// a fresh world for a fixed number of steps, steered by a simple autopilot (ease toward the
// nearest shard's orbit, flare when a comet closes in), so the frame is what a short game really
// looks like and the same seed always gives the same frame. The play scene's pilot dodges comets
// by changing orbit; the end scene's pilot is careless, so it is caught out once the comets speed
// up, as a hurried player is.
import { FIELD, FLARE, KEEPER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 14;
const END_LIMIT_SECONDS = 600;

/** Shortest signed turn from `from` to `to`, in (-PI, PI]. */
function angleDelta(from, to) {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta <= -Math.PI) delta += Math.PI * 2;
  return delta;
}

/** Steer toward the nearest shard; when `careful`, dodge a closing comet by changing orbit. */
function autopilot(state, careful) {
  const keeper = state.keeper;
  let shard = null;
  let bestDistance = Infinity;
  for (const candidate of state.shards) {
    if (!candidate.active) continue;
    const x = FIELD.cx + candidate.radius * Math.cos(candidate.angle);
    const y = FIELD.cy + candidate.radius * Math.sin(candidate.angle);
    const dx = x - keeper.x;
    const dy = y - keeper.y;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      shard = candidate;
    }
  }
  let mouseAngle = shard === null ? keeper.angle + 0.4 : shard.angle;
  let mouseRadius = shard === null ? 220 : shard.radius;

  // The nearest comet, judged by where it will be in 0.4 s.
  let threat = null;
  let threatDistance = Infinity;
  for (const comet of state.comets) {
    if (!comet.active) continue;
    const px = comet.x + comet.vx * 0.4;
    const py = comet.y + comet.vy * 0.4;
    const dx = px - keeper.x;
    const dy = py - keeper.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < threatDistance) {
      threatDistance = distance;
      threat = comet;
    }
  }

  let flare = false;
  if (threat !== null) {
    if (threatDistance < FLARE.radius * 0.9) flare = true;
    if (careful && threatDistance < 180) {
      // Slip to another orbit, away from the comet's distance from the star, and swing the
      // angle away from it.
      const cometRadius = Math.sqrt((threat.x - FIELD.cx) ** 2 + (threat.y - FIELD.cy) ** 2);
      mouseRadius = cometRadius < keeper.radius
        ? Math.min(KEEPER.maxRadius, keeper.radius + 110)
        : Math.max(KEEPER.minRadius, keeper.radius - 110);
      const cometAngle = Math.atan2(threat.y - FIELD.cy, threat.x - FIELD.cx);
      mouseAngle = keeper.angle + (angleDelta(keeper.angle, cometAngle) > 0 ? -0.9 : 0.9);
    }
  }
  return { dOmega: 0, dRadius: 0, mouseAngle, mouseRadius, mouseActive: true, flare };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { dOmega: 0, dRadius: 0, mouseAngle: 0, mouseRadius: 220, mouseActive: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const careful = name === 'play';
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const steer = autopilot(world.state, careful);
    if (steer.flare) world.fireFlare();
    if (world.step(STEP, steer, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
