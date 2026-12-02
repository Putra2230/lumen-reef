// Lumen Reef — tuning and palette in one place. Every number here is the
// design spec; the world module reads them and nothing else invents values.
export const ARENA_W = 1280;
export const ARENA_H = 720;
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 360,
  invulnerableSeconds: 2,
  comboWindow: 2.5,
  startLives: 3,
  maxLives: 3,
};

export const BULLET = {
  speed: 780,
  radius: 5,
  fireInterval: 0.16,
  rapidInterval: 0.09,
  life: 0.9,
};

// kind ids: 0 drifter, 1 darter, 2 splitter, 3 brute.
export const ENEMY = {
  0: { radius: 16, hp: 1, speed: 72, value: 50, name: 'drifter' },
  1: { radius: 13, hp: 1, speed: 178, value: 100, name: 'darter' },
  2: { radius: 22, hp: 2, speed: 56, value: 150, name: 'splitter' },
  3: { radius: 30, hp: 5, speed: 42, value: 300, name: 'brute' },
};
export const BRUTE_SHOT_INTERVAL = 2.8;
export const BRUTE_SHOT_RANGE = 520;
export const BRUTE_CLOSE = 180;
export const BRUTE_FAR = 260;
export const ORB = { speed: 155, radius: 8 };

export const WAVE = {
  baseCount: 8,
  perWave: 4,
  spawnIntervalStart: 0.9,
  spawnIntervalStep: 0.05,
  spawnIntervalMin: 0.35,
  bannerSeconds: 2.5,
  clearBonus: 100,
  speedGrowth: 0.06,
  clearPause: 2.0,
};

export const COMBO_MAX = 8;
export const GRAZE_BONUS = 25;
export const GRAZE_EXTRA = 30;
export const DROP_CHANCE = 0.14;
export const EXTRA_WEIGHT = 0.05;

export const POWERUP = {
  radius: 15,
  fallSpeed: 70,
  life: 9,
  tripleSeconds: 12,
  rapidSeconds: 10,
  shieldSeconds: 20,
};

export const POOL = {
  particles: 256,
  popups: 24,
  bullets: 96,
  enemies: 96,
  orbs: 64,
  powerups: 12,
};

export const BACKDROP = { stars: 130, corals: 9, plankton: 46 };

export const COLOR = {
  bg: '#04081a',
  deep: '#071230',
  coralA: '#0a2e3d',
  coralB: '#06222e',
  drone: '#5ff2e0',
  droneCore: '#eafffb',
  bullet: '#ffe066',
  drifter: '#ff5d8f',
  darter: '#c77dff',
  splitter: '#ff9e5e',
  brute: '#ff3d5e',
  orb: '#b5179e',
  triple: '#4cc9f0',
  rapid: '#f72585',
  shield: '#80ed99',
  life: '#ff6b9d',
  text: '#f2f7ff',
  dim: '#93a7c9',
  gold: '#ffd166',
  danger: '#ff4d6d',
};

export const POWERUP_STYLE = {
  triple: { color: COLOR.triple, label: 'T' },
  rapid: { color: COLOR.rapid, label: 'R' },
  shield: { color: COLOR.shield, label: 'S' },
  extra: { color: COLOR.life, label: '+1' },
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'lumen-reef.best';
