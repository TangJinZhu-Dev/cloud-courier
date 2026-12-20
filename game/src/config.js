// Cloud Courier — every tuning number and colour in one place.
// The world is a 2400 x 2400 m dusk archipelago; the plane flies in metres and seconds.

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** Sea level; terrain height is measured from here. */
export const SEA_LEVEL = 0;

/** The square the islands, rings and storms live in (centred on the origin). */
export const WORLD = { size: 2400, half: 1200 };

export const PLANE = {
  /** Top speed at full throttle, m/s. */
  maxSpeed: 62,
  /** Speed below which the plane starts to sink (stall). */
  stallSpeed: 20,
  /** How fast speed chases its throttle target. */
  accel: 9,
  /** Pitch authority, radians per second at full input. */
  pitchRate: 0.85,
  /** Bank authority, radians per second at full input. */
  bankRate: 1.5,
  /** How fast the wings level themselves with no bank input. */
  levelRate: 1.1,
  /** Turn rate per radian of bank, per m/s of speed. */
  turnFactor: 0.05,
  maxPitch: 0.6,
  maxBank: 1.0,
  /** Fuel in seconds of full-throttle flight. 210 gives the long late missions
   *  room to finish while fuel still forces real decisions. */
  fuelMax: 210,
  /** Hull hit points. */
  hullMax: 100,
  /** Damage taken from a terrain strike. */
  terrainHit: 25,
  /** Damage per second spent inside a storm cloud. */
  stormDamage: 9,
};

export const SCORE = {
  ring: 100,
  landing: 250,
  mission: 500,
  /** Fuel bonus per percent of fuel left when a mission is finished. */
  fuelBonusPerPercent: 2,
};

export const PALETTE = {
  skyTop: '#0d1b3e',
  skyHorizon: '#4a6ea8',
  duskGlow: '#ff9e5e',
  sea: '#17456f',
  seaDeep: '#081c33',
  islandRock: '#55648c',
  islandGrass: '#4f9a6c',
  islandSand: '#e8d9a8',
  cloud: '#f4f8ff',
  storm: '#4a4a6b',
  stormCore: '#2c2c44',
  ring: '#ffd66b',
  ringNext: '#ffe9a8',
  cyan: '#3ed6e8',
  deepBlue: '#1b2e5a',
  white: '#f4f8ff',
  warmYellow: '#ffd66b',
  danger: '#ff5a5a',
  runway: '#2a3040',
  runwayMark: '#f4f8ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'cloud-courier.best';
