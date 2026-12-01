// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, cx: 640, cy: 360 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The star at the centre: its glow radius and the no-fly burn radius around it. */
export const STAR = { radius: 46, burnRadius: 78 };

export const KEEPER = {
  /** Orbit radius limits: inside the burn radius is fatal, outside the field is not allowed. */
  minRadius: 110,
  maxRadius: 330,
  /** Angular speed limits, radians per second. */
  minOmega: 0.35,
  maxOmega: 3.4,
  startOmega: 1.1,
  /** Keyboard steering rates. */
  omegaAccel: 2.6,
  radiusSpeed: 260,
  /** How fast the keeper eases toward the mouse's orbit position. */
  mouseEase: 7,
  /** Seconds of mercy after a comet hit. */
  invulnerable: 2,
  /** Collision radius of the keeper itself. */
  radius: 14,
};

export const LIVES = 3;

export const SHARD = {
  /** Points for one shard, before the combo multiplier. */
  points: 10,
  /** Pickup distance from the keeper's centre. */
  collectRadius: 30,
  /** A shard fades away uncollected after this many seconds (combo resets). */
  ttl: 14,
  /** Seconds the combo survives between two pickups. */
  comboWindow: 3,
  /** Largest combo multiplier. */
  maxCombo: 5,
  /** How many shards may sit on the field at once. */
  maxConcurrent: 5,
  /** Seconds between shard spawns. */
  spawnInterval: 0.7,
};

export const COMET = {
  radius: 13,
  speed: 150,
  speedPerWave: 22,
  speedJitter: 60,
  /** Seconds between comet spawns; shrinks each wave. */
  interval: 2.6,
  intervalScale: 0.9,
  minInterval: 0.9,
};

/** The flare (mouse click / F): a shockwave that shatters nearby comets. */
export const FLARE = {
  radius: 130,
  cooldown: 6,
  pointsPerComet: 25,
};

/** Shards per wave and the wave-clear bonus. */
export const WAVE = {
  baseShards: 6,
  shardsPerWave: 2,
  clearBonus: 100,
  max: 99,
};

export const PALETTE = {
  backdrop: '#070812',
  nebulaA: '#1a1440',
  nebulaB: '#0d2b3d',
  starCore: '#fff7d6',
  starMid: '#ffd76a',
  starEdge: '#ff9d3c',
  orbitRing: 'rgba(148, 163, 255, 0.16)',
  keeper: '#7ef0ff',
  keeperRing: '#3fa9c9',
  shard: '#ffe066',
  shardHalo: 'rgba(255, 224, 102, 0.35)',
  comet: '#ff5d6c',
  cometTail: 'rgba(255, 93, 108, 0.45)',
  flare: 'rgba(126, 240, 255, 0.55)',
  panel: '#141a2e',
  text: '#eef1f5',
  muted: '#8b93a3',
  danger: '#ff5d6c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starkeeper.best';
