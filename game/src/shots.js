// The screenshot scenes behind ?shot=start|play|land|hud. Each one plays the real rules
// forward from a fresh plane for a fixed number of steps, steered by a simple autopilot
// (bank toward the target's bearing, pitch toward its altitude, throttle to hold speed),
// so the frame is what a short game really looks like and the same seed always gives the
// same frame.

import { STEP } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY } from './render.js';

/** Seconds each scene plays forward before the frame is taken. */
const START_SECONDS = 2;
const PLAY_SECONDS = 24;
const LAND_SECONDS = 30;
const HUD_SECONDS = 14;

/** Steer the plane toward a point: bank to its bearing, pitch to its altitude. */
function autopilot(plane, target, dt, cruise) {
  const s = plane.state;
  // A parked plane stays parked: cut the throttle so the land shot ends on
  // the runway instead of taking off again.
  if (s.landed) return { throttle: -1, pitch: 0, bank: 0 };
  const dx = target.x - s.x;
  const dz = target.z - s.z;
  const wantHeading = Math.atan2(-dx, -dz);
  let error = wantHeading - s.heading;
  while (error > Math.PI) error -= Math.PI * 2;
  while (error < -Math.PI) error += Math.PI * 2;
  const bank = Math.max(-1, Math.min(1, -error * 1.4));
  const altError = target.y - s.y;
  const pitch = Math.max(-1, Math.min(1, altError * 0.03 + 0.1));
  // Slow down near the target: a gentler turn lines the ring up instead of orbiting it.
  const near = Math.sqrt(dx * dx + dz * dz) < 250;
  const lo = cruise ? cruise.lo : near ? 34 : 42;
  const hi = cruise ? cruise.hi : near ? 38 : 52;
  const throttle = s.speed < lo ? 1 : s.speed > hi ? -1 : 0;
  return { throttle, pitch, bank };
}

/** Take off from the runway and head for the first ring. */
function takeOff(plane) {
  plane.state.throttle = 1;
  plane.state.landed = false;
  plane.state.y = 30;
  plane.state.speed = 30;
}

/**
 * Set `plane` to the named scene (start, play, land or hud; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, world, plane) {
  plane.reset();
  if (name !== 'play' && name !== 'land' && name !== 'hud') {
    // Title screen: the plane parked on the runway at dusk, engines idling.
    return { screen: SCREEN_TITLE };
  }
  if (name === 'land') {
    // Final approach: start 420 m west of the runway, already lined up with
    // it and heading east, so the frame shows a real landing approach.
    const s = plane.state;
    s.x = -420;
    s.y = world.runway.topY + 22;
    s.z = 0;
    s.heading = -Math.PI / 2;
    s.landed = false;
    s.speed = 34;
    s.throttle = 0.6;
  } else {
    takeOff(plane);
  }
  const seconds = name === 'land' ? LAND_SECONDS : name === 'hud' ? HUD_SECONDS : PLAY_SECONDS;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (plane.state.crashed || plane.state.finished) break;
    let target;
    let cruise;
    if (name === 'land') {
      // Fly straight down the runway centreline, slowing to landing speed.
      // Aim past the far end, not at the middle: aiming at the middle makes
      // the plane circle the runway instead of flying down it.
      target = { x: 150, y: world.runway.topY + 3, z: 0 };
      cruise = { lo: 26, hi: 29 };
    } else {
      const ring = plane.activeRing();
      target = ring ? { x: ring.x, y: ring.y, z: ring.z } : { x: 0, y: 60, z: -400 };
    }
    plane.step(STEP, autopilot(plane, target, STEP, cruise));
    // The HUD shot flies level and low over the sea between islands.
    if (name === 'hud' && plane.state.y > 55) plane.state.y = 55;
  }
  return { screen: SCREEN_PLAY };
}
