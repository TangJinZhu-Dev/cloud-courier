// The archipelago: where the islands, the runway, the rings and the storm clouds are.
// Pure data and queries, no drawing and no browser in it. The layout is built once from a
// seeded random generator, so the same seed always builds the same world.

import { WORLD } from './config.js';
import { range } from './random.js';

/** How many islands the archipelago holds (the first is always the home runway island). */
const ISLAND_COUNT = 9;
/** Rings sit this far above the sea or terrain they hang over. */
const RING_HEIGHT = 42;
/** A storm cloud's damaging radius, in metres. */
export const STORM_RADIUS = 55;
/** A storm cloud's vertical band, in metres above the sea. */
export const STORM_BAND = { min: 30, max: 110 };

/**
 * A ring the pilot flies through: a point in the sky, a radius, and whether it has been
 * collected. Rings are ordered: only the first uncollected ring is the active target.
 */
function makeRing(x, y, z) {
  return { x, y, z, radius: 16, collected: false };
}

export function createWorld(random) {
  const islands = [];
  // Home island first, at the origin: a wide flat top carrying the runway.
  islands.push({
    x: 0, z: 0, radius: 190, height: 26, runway: true,
    trees: 0, name: 'Home',
  });
  // The rest are scattered around it, far enough apart to fly between.
  const placed = [{ x: 0, z: 0, radius: 190 }];
  let guard = 0;
  while (islands.length < ISLAND_COUNT && guard < 400) {
    guard += 1;
    const angle = random() * Math.PI * 2;
    const dist = range(random, 380, 1050);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const radius = range(random, 90, 170);
    if (Math.abs(x) > WORLD.half || Math.abs(z) > WORLD.half) continue;
    let clear = true;
    for (const other of placed) {
      const dx = x - other.x;
      const dz = z - other.z;
      if (dx * dx + dz * dz < (radius + other.radius + 220) ** 2) { clear = false; break; }
    }
    if (!clear) continue;
    placed.push({ x, z, radius });
    islands.push({
      x, z, radius, height: range(random, 30, 85),
      runway: false, trees: Math.floor(range(random, 2, 6)),
      name: `Island ${islands.length}`,
    });
  }

  // Delivery rings: each mission strings its rings between the islands.
  const rings = [];
  function ringPath(points) {
    const path = [];
    for (const [x, z] of points) {
      const y = Math.max(RING_HEIGHT, terrainHeight(x, z) + 30);
      path.push(makeRing(x, y, z));
    }
    return path;
  }
  const i1 = islands[1] ?? islands[0];
  const i2 = islands[2] ?? islands[0];
  const i3 = islands[3] ?? islands[0];
  const i4 = islands[4] ?? islands[0];
  const i5 = islands[5] ?? islands[0];
  const missions = [
    {
      name: 'Mission 1 — Sunny Run',
      brief: 'Fly the rings, then land back on the runway.',
      rings: ringPath([[300, 120], [i1.x, i1.z], [i2.x, i2.z]]),
      storms: 0,
      fuelStart: 1,
    },
    {
      name: 'Mission 2 — Storm Front',
      brief: 'Storms on the route. Mind the dark clouds.',
      rings: ringPath([[i2.x, i2.z], [i3.x, i3.z], [i4.x, i4.z], [-420, -260]]),
      storms: 2,
      fuelStart: 0.9,
    },
    {
      name: 'Mission 3 — Night Shift',
      brief: 'Five rings, three storms, tight fuel. Fly clean.',
      rings: ringPath([[i4.x, i4.z], [i5.x, i5.z], [520, 480], [-640, 420], [300, -150]]),
      storms: 3,
      fuelStart: 0.75,
    },
    {
      name: 'Mission 4 — Golden Hour',
      brief: 'Five rings at golden hour, storms on the route. Fly clean.',
      rings: ringPath([[i5.x, i5.z], [640, -480], [-700, -520], [-100, 500], [250, 150]]),
      storms: 3,
      fuelStart: 0.8,
    },
  ];
  for (const mission of missions) rings.push(...mission.rings);

  // Storm clouds sit near the later missions' routes.
  const storms = [];
  const stormSpots = [[-300, 300], [420, -380], [120, 620], [-620, -120]];
  for (let i = 0; i < 3; i += 1) {
    const [x, z] = stormSpots[i];
    storms.push({ x, y: 70, z, radius: STORM_RADIUS, drift: range(random, -3, 3) });
  }

  // Decorative fair-weather clouds, drifting slowly across the sky.
  const clouds = [];
  for (let i = 0; i < 26; i += 1) {
    clouds.push({
      x: range(random, -WORLD.half, WORLD.half),
      y: range(random, 90, 170),
      z: range(random, -WORLD.half, WORLD.half),
      scale: range(random, 0.7, 1.8),
      drift: range(random, 1, 4),
    });
  }

  /** Terrain height at (x, z): the tallest island bump under the point, else the sea. */
  function terrainHeight(x, z) {
    let height = 0;
    for (const island of islands) {
      const dx = x - island.x;
      const dz = z - island.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d >= island.radius) continue;
      // A smooth dome: full height at the centre, sea level at the shore.
      const t = 1 - d / island.radius;
      let h = island.height * (t * t * (3 - 2 * t));
      if (island.runway) {
        // The home island is a flat-topped plateau, so the runway and its
        // approaches sit on level ground instead of a dome.
        const flat = Math.min(1, t / 0.5);
        h = island.height * (flat * flat * (3 - 2 * flat));
        if (t > 0.5) h = island.height;
      }
      if (h > height) height = h;
    }
    return height;
  }

  /** The runway island's flat top and strip, for landing checks. */
  const runway = {
    x: 0, z: 0, topY: 26, length: 170, width: 26, heading: 0,
  };

  /** True when (x, z) is over the runway strip (the strip runs east-west). */
  function onRunway(x, z) {
    return Math.abs(x - runway.x) < runway.length / 2 && Math.abs(z - runway.z) < runway.width / 2;
  }

  return {
    islands, rings, storms, clouds, missions, runway,
    terrainHeight, onRunway,
  };
}
