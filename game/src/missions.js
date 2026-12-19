// Missions: the delivery jobs that give the flying its shape. Each mission is a chain of
// golden rings ending back at the runway; later missions add storms and tighter fuel.
// This module owns the mission text the HUD shows and the progress the game scores on.

export function createMissions(world) {
  /** The mission the pilot is flying now. */
  function current(index) {
    return world.missions[Math.min(index, world.missions.length - 1)];
  }

  /** "Ring 2 of 4" style progress for the current mission. */
  function progress(index) {
    const mission = current(index);
    const done = mission.rings.filter((ring) => ring.collected).length;
    return { done, total: mission.rings.length, all: done === mission.rings.length };
  }

  /** Where the next ring is, as a compass bearing in degrees from the plane. */
  function bearingToRing(plane) {
    const mission = current(plane.state.missionsDone);
    const ring = mission.rings.find((g) => !g.collected) ?? null;
    if (!ring) return null;
    const dx = ring.x - plane.state.x;
    const dz = ring.z - plane.state.z;
    // Heading 0 is north (-z); bearing is clockwise from north.
    const bearing = (Math.atan2(dx, -dz) * 180) / Math.PI;
    const dist = Math.sqrt(dx * dx + dz * dz);
    return { bearing: (bearing + 360) % 360, dist, ring };
  }

  /** A short line for the HUD's mission banner. */
  function banner(index) {
    const mission = current(index);
    const { done, total } = progress(index);
    if (index >= world.missions.length) return 'All deliveries complete — free flight!';
    return `${mission.name} · Rings ${done}/${total}`;
  }

  return { current, progress, bearingToRing, banner };
}
