// The courier plane: its flight model and its mesh, including the little white robot
// pilot in the cockpit. The physics are arcade-simple on purpose — throttle sets speed,
// pitch sets climb, bank turns the plane — but speed, lift and fuel make it a game of
// discipline rather than a joyride.

import * as THREE from 'three';
import { PLANE, SCORE } from './config.js';
import { STORM_RADIUS, STORM_BAND } from './world.js';

/** The plane starts parked on the runway, nose east, engines idling. */
const START = { x: -60, y: 28.5, z: 0, heading: -Math.PI / 2 };

/** Events the step returns as bit flags, so the caller can react (sound, score, HUD). */
export const EVENT_RING = 1;
export const EVENT_HIT = 2;
export const EVENT_CRASH = 4;
export const EVENT_LANDED = 8;
export const EVENT_MISSION = 16;
export const EVENT_FUEL_LOW = 32;

export function createPlane(world) {
  const state = {
    x: START.x, y: START.y, z: START.z,
    heading: START.heading, pitch: 0, bank: 0,
    speed: 0, throttle: 0,
    fuel: PLANE.fuelMax, hull: PLANE.hullMax,
    score: 0, ringsCollected: 0, missionsDone: 0,
    landed: true, crashed: false, finished: false,
    turbulence: 0, propAngle: 0, warnTimer: 0, hitCooldown: 0,
    // True while the ground 100 m ahead is close to the plane's altitude.
    terrainWarn: false,
    // A landing only counts after the plane has properly left the runway
    // (flown away or climbed above it) — bouncing on the strip is not a landing.
    canLand: false,
  };

  // ---- the mesh: a small courier plane built from primitives, white with cyan trim,
  // ---- and our robot mascot (white round head, dark visor, sprout antenna) in the cockpit.
  const group = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.5, metalness: 0.15 });
  const cyan = new THREE.MeshStandardMaterial({ color: 0x3ed6e8, roughness: 0.35, metalness: 0.3, emissive: 0x0a3a44 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b2e5a, roughness: 0.25, metalness: 0.4 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffd66b, roughness: 0.4, metalness: 0.2, emissive: 0x554400 });

  const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 3.4, 6, 12), white);
  fuselage.rotation.x = Math.PI / 2;
  group.add(fuselage);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.2, 12), cyan);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 2.6;
  group.add(nose);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.18, 1.7), white);
  wing.position.set(0, -0.15, 0.4);
  group.add(wing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 1.7), cyan);
    tip.position.set(side * 3.9, -0.15, 0.4);
    group.add(tip);
    const tailWing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.9), white);
    tailWing.position.set(0, 0.25, -2.1);
    group.add(tailWing);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 1.0), cyan);
    fin.position.set(0, 0.7, -2.2);
    group.add(fin);
  }
  // Canopy: a dark bubble, and the robot pilot's head poking up inside it.
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1b2e5a, roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.75 }),
  );
  canopy.position.set(0, 0.55, 0.7);
  canopy.scale.set(1, 0.8, 1.4);
  group.add(canopy);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), white);
  head.position.set(0, 0.95, 0.7);
  group.add(head);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.1), dark);
  visor.position.set(0, 0.98, 1.08);
  group.add(visor);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35), dark);
  antenna.position.set(0, 1.5, 0.7);
  group.add(antenna);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xd8f7a0, emissive: 0x9fe870, emissiveIntensity: 1.2 }));
  orb.position.set(0, 1.72, 0.7);
  group.add(orb);
  // Propeller at the nose, spinning with throttle.
  const prop = new THREE.Group();
  for (const angle of [0, Math.PI / 2]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.08), dark);
    blade.rotation.z = angle;
    prop.add(blade);
  }
  prop.position.z = 3.35;
  group.add(prop);
  // Propeller blur disc: a faint disc that appears once the engine is working.
  const propDisc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24),
    new THREE.MeshBasicMaterial({ color: 0x1b2e5a, transparent: true, opacity: 0.14, side: THREE.DoubleSide }));
  propDisc.position.z = 3.4;
  propDisc.visible = false;
  group.add(propDisc);
  // Tail strobe: a white light that blinks once a second.
  const strobeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.2 });
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), strobeMat);
  strobe.position.set(0, 0.3, -2.6);
  group.add(strobe);
  // Landing gear: two wheels that tuck away once airborne.
  const gear = new THREE.Group();
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8), dark);
    strut.position.set(side * 0.7, -0.9, 0.6);
    gear.add(strut);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.12, 8, 16), dark);
    wheel.position.set(side * 0.7, -1.3, 0.6);
    gear.add(wheel);
  }
  group.add(gear);
  // Wingtip navigation lights: red left, green right.
  const navLeft = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xff4040, emissive: 0xff2020, emissiveIntensity: 2 }));
  navLeft.position.set(-4.1, -0.15, 0.4);
  group.add(navLeft);
  const navRight = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0x40ff80, emissive: 0x20ff60, emissiveIntensity: 2 }));
  navRight.position.set(4.1, -0.15, 0.4);
  group.add(navRight);

  const forward = new THREE.Vector3();
  function updateForward() {
    forward.set(-Math.sin(state.heading), 0, -Math.cos(state.heading));
  }
  updateForward();

  function reset() {
    state.x = START.x;
    state.y = START.y;
    state.z = START.z;
    state.heading = START.heading;
    state.pitch = 0;
    state.bank = 0;
    state.speed = 0;
    state.throttle = 0;
    state.fuel = PLANE.fuelMax;
    state.hull = PLANE.hullMax;
    state.score = 0;
    state.ringsCollected = 0;
    state.missionsDone = 0;
    state.landed = true;
    state.crashed = false;
    state.finished = false;
    state.canLand = false;
    state.turbulence = 0;
    state.warnTimer = 0;
    state.hitCooldown = 0;
    state.terrainWarn = false;
    updateForward();
  }

  function currentMission() {
    return world.missions[Math.min(state.missionsDone, world.missions.length - 1)];
  }

  function activeRing() {
    const mission = currentMission();
    for (const ring of mission.rings) if (!ring.collected) return ring;
    return null;
  }

  /** One fixed step of flight. `steer` is {throttle, pitch, bank}, each -1..1. */
  function step(dt, steer) {
    if (state.crashed || state.finished) return 0;
    let events = 0;
    const wasLanded = state.landed;

    // Throttle: W/S move it, and it drains fuel only while the engine works.
    state.throttle = Math.max(0, Math.min(1, state.throttle + steer.throttle * dt * 0.55));
    if (state.throttle > 0 && state.fuel > 0) {
      state.fuel = Math.max(0, state.fuel - state.throttle * dt);
    }
    if (state.fuel <= 0) state.throttle = 0;

    // Speed chases the throttle's target; drag grows with the square of speed.
    const targetSpeed = state.throttle * PLANE.maxSpeed;
    const drag = 0.006 * state.speed * state.speed;
    state.speed += (targetSpeed - state.speed) * Math.min(1, PLANE.accel * dt / 10) - drag * dt;
    state.speed = Math.max(0, state.speed);

    // Pitch and bank answer the stick; the wings level themselves when left alone.
    if (!state.landed) {
      state.pitch += steer.pitch * PLANE.pitchRate * dt;
      state.bank += steer.bank * PLANE.bankRate * dt;
    }
    state.pitch = Math.max(-PLANE.maxPitch, Math.min(PLANE.maxPitch, state.pitch));
    state.bank = Math.max(-PLANE.maxBank, Math.min(PLANE.maxBank, state.bank));
    if (steer.bank === 0) {
      const level = PLANE.levelRate * dt;
      state.bank = Math.abs(state.bank) <= level ? 0 : state.bank - Math.sign(state.bank) * level;
    }
    if (steer.pitch === 0 && !state.landed) {
      const level = 0.35 * dt;
      state.pitch = Math.abs(state.pitch) <= level ? 0 : state.pitch - Math.sign(state.pitch) * level;
    }

    // Turning follows the bank; a stalled wing stops lifting and the nose drops.
    const stalled = state.speed < PLANE.stallSpeed && !state.landed;
    if (stalled) state.pitch = Math.max(state.pitch - 0.5 * dt, -0.35);
    state.heading += -state.bank * state.speed * PLANE.turnFactor * dt;
    updateForward();

    // Climb from pitch and speed; a slow plane sinks; on the ground, stay on the ground.
    let climb = state.speed * Math.sin(state.pitch);
    if (stalled) climb -= (PLANE.stallSpeed - state.speed) * 0.45;
    state.y += climb * dt;
    state.x += forward.x * state.speed * dt;
    state.z += forward.z * state.speed * dt;
    if (state.landed) {
      state.y = world.runway.topY + 2.5;
      // Parked with the engine idling: come to a stop. With throttle, the plane
      // rolls and accelerates down the strip instead.
      if (state.throttle < 0.05 && state.speed < 2) state.speed = 0;
      // Rolling off the strip's edge at low speed leaves the ground behind.
      const r0 = world.runway;
      if (Math.abs(state.x - r0.x) > r0.length / 2 + 20 || Math.abs(state.z - r0.z) > r0.width / 2 + 20) {
        state.landed = false;
      }
    }

    // Terrain warning: the ground 100 m ahead is close to our altitude.
    const aheadX = state.x + forward.x * 100;
    const aheadZ = state.z + forward.z * 100;
    state.terrainWarn = !state.landed && world.terrainHeight(aheadX, aheadZ) > state.y - 12;

    // Storms: damage and shake while inside one.
    state.turbulence = 0;
    for (const storm of world.storms) {
      if (state.y < STORM_BAND.min || state.y > STORM_BAND.max) continue;
      const dx = state.x - storm.x;
      const dz = state.z - storm.z;
      if (dx * dx + dz * dz < STORM_RADIUS * STORM_RADIUS) {
        state.hull -= PLANE.stormDamage * dt;
        state.turbulence = 1;
        state.y += (Math.random() - 0.5) * 6 * dt;
        state.bank += (Math.random() - 0.5) * 0.6 * dt;
        if (state.hull <= 0) {
          state.hull = 0;
          state.crashed = true;
          return events | EVENT_CRASH;
        }
      }
    }

    // Terrain: the sea is forgiving, the islands are not. After a strike the
    // plane bounces clear and gets a second of grace — without it, a low
    // scrape over a ridge would drain the whole hull in a few frames.
    state.hitCooldown -= dt;
    const ground = world.terrainHeight(state.x, state.z);
    if (state.hitCooldown <= 0 && state.y <= ground + 1.5) {
      state.hitCooldown = 1.0;
      if (ground <= 0.5) {
        // Ditching in the sea: a hard splash, not a crash — unless the hull is gone.
        state.hull -= 12;
        state.y = 2.5;
        state.speed *= 0.5;
        state.pitch = 0.2;
        events |= EVENT_HIT;
        if (state.hull <= 0) {
          state.hull = 0;
          state.crashed = true;
          return events | EVENT_CRASH;
        }
      } else {
        state.hull -= PLANE.terrainHit;
        state.y = ground + 3;
        state.speed *= 0.5;
        state.pitch = 0.35;
        events |= EVENT_HIT;
        if (state.hull <= 0) {
          state.hull = 0;
          state.crashed = true;
          return events | EVENT_CRASH;
        }
      }
    }

    // Rings: fly through the active one to collect it.
    const ring = activeRing();
    if (ring) {
      const dx = state.x - ring.x;
      const dy = state.y - ring.y;
      const dz = state.z - ring.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist < ring.radius + 8) {
        ring.collected = true;
        state.ringsCollected += 1;
        state.score += SCORE.ring;
        events |= EVENT_RING;
      }
    }

    // Landing: slow, low, over the strip (a little grass beside it counts —
    // a courier pilot is allowed a wobbly touchdown), roughly level — then
    // refuel and score. The plane must have properly left the runway first.
    const r = world.runway;
    const onLandable = Math.abs(state.x - r.x) <= r.length / 2 + 15 && Math.abs(state.z - r.z) <= r.width / 2 + 7;
    if (!wasLanded && state.canLand && onLandable && state.y <= r.topY + 8 && state.speed < 32 && Math.abs(state.pitch) < 0.45) {
      state.landed = true;
      state.canLand = false;
      state.y = r.topY + 2.5;
      state.pitch = 0;
      state.bank = 0;
      // A touchdown is a stop, not a bounce: the plane rolls to a halt and the
      // pilot throttles up deliberately to take off again.
      state.speed = 0;
      // Landing bonus, plus a fuel bonus for what was left in the tank.
      state.score += SCORE.landing + Math.round((state.fuel / PLANE.fuelMax) * 100 * SCORE.fuelBonusPerPercent);
      state.fuel = PLANE.fuelMax;
      // The hangar crew patches the plane up while it refuels.
      state.hull = Math.min(PLANE.hullMax, state.hull + 40);
      events |= EVENT_LANDED;
      const mission = currentMission();
      if (mission.rings.every((g) => g.collected)) {
        state.score += SCORE.mission;
        state.missionsDone += 1;
        events |= EVENT_MISSION;
        if (state.missionsDone >= world.missions.length) {
          state.finished = true;
          state.score += 500;
        }
      }
    }

    // Taking off again: throttle up and the wheels leave the strip.
    if (state.landed && state.throttle > 0.55 && state.speed > 26) {
      state.landed = false;
      state.canLand = false;
    }

    // Once airborne, flying clear of the runway area arms the next landing.
    // Altitude alone never arms it: a plane that climbs straight up over the
    // strip and comes back down has not flown away, so it cannot land again.
    if (!state.landed) {
      const away = Math.abs(state.x - r.x) > r.length / 2 + 60 || Math.abs(state.z - r.z) > r.width / 2 + 60;
      if (away) state.canLand = true;
    }

    // Fuel warning, at most once every 4 seconds.
    state.warnTimer -= dt;
    if (state.fuel < PLANE.fuelMax * 0.2 && state.warnTimer <= 0) {
      state.warnTimer = 4;
      events |= EVENT_FUEL_LOW;
    }
    return events;
  }

  /** Sync the mesh to the state: position, attitude, propeller spin, gear tuck. */
  function syncMesh(time) {
    group.position.set(state.x, state.y, state.z);
    group.rotation.order = 'YXZ';
    const shake = state.turbulence * 0.02;
    group.rotation.y = -state.heading + (Math.random() - 0.5) * shake;
    group.rotation.x = -state.pitch + (Math.random() - 0.5) * shake;
    group.rotation.z = state.bank + (Math.random() - 0.5) * shake;
    state.propAngle += (2 + state.throttle * 40) * 0.016;
    prop.rotation.z = state.propAngle;
    propDisc.visible = state.speed > 15 && !state.landed;
    strobeMat.emissiveIntensity = (time % 1 < 0.12) ? 4 : 0.2;
    gear.visible = state.landed || state.speed < 20;
  }

  reset();
  return { state, group, reset, step, syncMesh, currentMission, activeRing };
}
