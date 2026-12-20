// Drawing only: the three.js scene, the chase camera and the ring marker. The world's
// state and the plane's state in, pixels out. All art is procedural geometry — no image
// files, no network — so the game is one style from sky to sea.

import * as THREE from 'three';
import { PALETTE, WORLD } from './config.js';
import { STORM_RADIUS } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_DONE = 'done';

/** How far behind and above the plane the chase camera sits. Closer than the first
 *  version, so the aircraft fills more of the frame in every screenshot. */
const CAMERA_BACK = 12.5;
const CAMERA_UP = 4.8;

export function createRenderer(canvas, world, plane) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x3a5478, 500, 2800);

  // ---- sky: a gradient dome, deep blue overhead fading to a warm dusk band.
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(3200, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(PALETTE.skyTop) },
        mid: { value: new THREE.Color(PALETTE.skyHorizon) },
        glow: { value: new THREE.Color(PALETTE.duskGlow) },
      },
      vertexShader: 'varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vPos; uniform vec3 top; uniform vec3 mid; uniform vec3 glow;
        void main(){
          float h = normalize(vPos).y;
          vec3 col = h > 0.25 ? mix(mid, top, smoothstep(0.25, 0.9, h)) : mix(glow, mid, smoothstep(-0.05, 0.25, h));
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  scene.add(sky);

  // Stars in the upper sky, and a low pale moon.
  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  for (let i = 0; i < 500; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const e = Math.random() * Math.PI * 0.45 + 0.15;
    const r = 3000;
    starPos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false })));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(90, 32),
    new THREE.MeshBasicMaterial({ color: 0xf7f3d8, fog: false }));
  moon.position.set(-1800, 900, -2400);
  moon.lookAt(0, 0, 0);
  scene.add(moon);

  // ---- light: a low warm sun from the west, cool sky fill from above.
  // Brighter than the first version: the dusk mood stays, but the sea and the
  // islands read clearly instead of falling to black.
  const sun = new THREE.DirectionalLight(0xffc98a, 2.0);
  sun.position.set(-800, 350, 200);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x8fb4e8, 0x1a3a5c, 1.25));
  scene.add(new THREE.AmbientLight(0x404060, 0.65));

  // ---- sea: one wide dark disc.
  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(3200, 48),
    new THREE.MeshStandardMaterial({ color: PALETTE.sea, roughness: 0.35, metalness: 0.25 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0;
  scene.add(sea);

  // ---- islands: rock cone, grassy top, sand rim, a few palm trees.
  const rockMat = new THREE.MeshStandardMaterial({ color: PALETTE.islandRock, roughness: 0.9, flatShading: true });
  const grassMat = new THREE.MeshStandardMaterial({ color: PALETTE.islandGrass, roughness: 0.9, flatShading: true });
  const sandMat = new THREE.MeshStandardMaterial({ color: PALETTE.islandSand, roughness: 1 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f7d4f, roughness: 0.9, flatShading: true });
  for (const island of world.islands) {
    const group = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.CylinderGeometry(island.radius * 0.5, island.radius * 0.12, island.height, 10), rockMat);
    rock.position.y = island.height / 2;
    group.add(rock);
    const top = new THREE.Mesh(new THREE.CircleGeometry(island.radius * 0.52, 24), grassMat);
    top.rotation.x = -Math.PI / 2;
    top.position.y = island.height + 0.2;
    group.add(top);
    const rim = new THREE.Mesh(new THREE.RingGeometry(island.radius * 0.95, island.radius * 1.12, 24), sandMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.8;
    group.add(rim);
    for (let t = 0; t < island.trees; t += 1) {
      const a = (t / Math.max(1, island.trees)) * Math.PI * 2 + island.x * 0.01;
      const r = island.radius * 0.32;
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 7, 6), trunkMat);
      trunk.position.y = 3.5;
      tree.add(trunk);
      const leaves = new THREE.Mesh(new THREE.ConeGeometry(3.4, 7, 7), leafMat);
      leaves.position.y = 9;
      tree.add(leaves);
      tree.position.set(Math.cos(a) * r, island.height, Math.sin(a) * r);
      tree.rotation.z = 0.15;
      group.add(tree);
    }
    group.position.set(island.x, 0, island.z);
    scene.add(group);
  }

  // ---- the runway on the home island: strip, dashes, edge lights, a hangar.
  const runwayGroup = new THREE.Group();
  const strip = new THREE.Mesh(new THREE.BoxGeometry(170, 1, 26),
    new THREE.MeshStandardMaterial({ color: PALETTE.runway, roughness: 0.9 }));
  strip.position.y = world.runway.topY + 0.5;
  runwayGroup.add(strip);
  for (let x = -75; x <= 75; x += 15) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(7, 0.2, 1.6),
      new THREE.MeshStandardMaterial({ color: PALETTE.runwayMark, roughness: 0.6 }));
    dash.position.set(x, world.runway.topY + 1.1, 0);
    runwayGroup.add(dash);
  }
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc94c, emissiveIntensity: 1.6 });
  for (let x = -85; x <= 85; x += 17) {
    for (const z of [-13, 13]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), lightMat);
      lamp.position.set(x, world.runway.topY + 1.4, z);
      runwayGroup.add(lamp);
    }
  }
  const hangar = new THREE.Mesh(new THREE.BoxGeometry(24, 12, 18),
    new THREE.MeshStandardMaterial({ color: 0x5a7aa8, roughness: 0.7 }));
  hangar.position.set(40, world.runway.topY + 6, 40);
  runwayGroup.add(hangar);
  // Hangar roof and a cyan door, so it reads as a building instead of a plain box.
  const hangarRoof = new THREE.Mesh(new THREE.BoxGeometry(26, 2, 20),
    new THREE.MeshStandardMaterial({ color: 0x2e4a72, roughness: 0.7 }));
  hangarRoof.position.set(40, world.runway.topY + 13, 40);
  runwayGroup.add(hangarRoof);
  const hangarDoor = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x3ed6e8, roughness: 0.4, emissive: 0x0a3a44 }));
  hangarDoor.position.set(40, world.runway.topY + 4, 30.6);
  runwayGroup.add(hangarDoor);
  scene.add(runwayGroup);

  // ---- clouds: puffs of white spheres, drifting; storms are dark and glow faintly red.
  const cloudMat = new THREE.MeshStandardMaterial({ color: PALETTE.cloud, roughness: 1, transparent: true, opacity: 0.92 });
  const cloudGroups = [];
  for (const cloud of world.clouds) {
    const group = new THREE.Group();
    const puffs = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < puffs; i += 1) {
      const s = 8 + Math.random() * 10;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), cloudMat);
      puff.position.set((Math.random() - 0.5) * 34, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 16);
      puff.scale.y = 0.55;
      group.add(puff);
    }
    group.position.set(cloud.x, cloud.y, cloud.z);
    group.scale.setScalar(cloud.scale);
    scene.add(group);
    cloudGroups.push({ group, drift: cloud.drift });
  }
  const stormMat = new THREE.MeshStandardMaterial({ color: PALETTE.storm, roughness: 1, flatShading: true });
  const stormCoreMat = new THREE.MeshStandardMaterial({ color: PALETTE.stormCore, emissive: 0x881122, emissiveIntensity: 0.5, roughness: 1 });
  const stormGroups = [];
  for (const storm of world.storms) {
    const group = new THREE.Group();
    for (let i = 0; i < 5; i += 1) {
      const s = 18 + Math.random() * 14;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), i === 0 ? stormCoreMat : stormMat);
      puff.position.set((Math.random() - 0.5) * 60, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 40);
      puff.scale.y = 0.5;
      group.add(puff);
    }
    group.position.set(storm.x, storm.y, storm.z);
    scene.add(group);
    stormGroups.push({ group, storm });
  }

  // ---- rings: golden toruses with a glowing chip in the middle; the next one pulses.
  const ringMat = new THREE.MeshStandardMaterial({ color: PALETTE.ring, emissive: 0xaa7700, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.6 });
  const ringNextMat = new THREE.MeshStandardMaterial({ color: PALETTE.ringNext, emissive: 0xffc94c, emissiveIntensity: 2.0, roughness: 0.3, metalness: 0.6 });
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x2a3040, emissive: 0x3ed6e8, emissiveIntensity: 0.7, roughness: 0.4 });
  const ringMeshes = [];
  for (const ring of world.rings) {
    const group = new THREE.Group();
    const torus = new THREE.Mesh(new THREE.TorusGeometry(ring.radius, 0.7, 10, 32), ringMat);
    group.add(torus);
    const chip = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 3.4), chipMat);
    group.add(chip);
    group.position.set(ring.x, ring.y, ring.z);
    scene.add(group);
    ringMeshes.push({ group, torus, chip, ring });
  }

  // ---- wingtip contrails: a small pool of fading puffs, spawned behind the
  // wingtips while the plane is fast and airborne. Purely visual.
  const TRAIL_MAX = 48;
  const trail = [];
  const trailGeo = new THREE.SphereGeometry(0.35, 8, 6);
  for (let i = 0; i < TRAIL_MAX; i += 1) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0 });
    const puff = new THREE.Mesh(trailGeo, mat);
    puff.visible = false;
    scene.add(puff);
    trail.push({ puff, mat, life: 0 });
  }
  let trailCursor = 0;
  const tipVec = new THREE.Vector3();

  // The plane itself.
  scene.add(plane.group);

  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.5, 7000);
  const cameraPos = new THREE.Vector3(0, 60, 60);
  const lookTarget = new THREE.Vector3();
  const marker = document.getElementById('hud-marker');
  const markerVector = new THREE.Vector3();
  let firstFrame = true;

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  /** Paint one frame for `screen` (title, play, paused, over, done). */
  function draw(state, screen, time) {
    // Clouds drift; storms drift slowly and pulse.
    for (const { group, drift } of cloudGroups) {
      group.position.x += drift * 0.016;
      if (group.position.x > WORLD.half + 100) group.position.x = -WORLD.half - 100;
    }
    for (const { group, storm } of stormGroups) {
      group.position.x += storm.drift * 0.016;
      if (group.position.x > WORLD.half) group.position.x = -WORLD.half;
      if (group.position.x < -WORLD.half) group.position.x = WORLD.half;
      group.children[0].material.emissiveIntensity = 0.4 + 0.35 * Math.sin(time * 2.4 + storm.x);
    }
    // Rings spin gently; the next ring pulses so the pilot can find it.
    for (const { group, torus, chip, ring } of ringMeshes) {
      group.visible = !ring.collected;
      if (!group.visible) continue;
      torus.rotation.z += 0.004;
      chip.rotation.y += 0.01;
      const isNext = plane.activeRing() === ring;
      torus.material = isNext ? ringNextMat : ringMat;
      const pulse = isNext ? 1 + 0.07 * Math.sin(time * 4) : 1;
      group.scale.setScalar(pulse);
    }

    plane.syncMesh(time);

    // Contrails: spawn puffs at the wingtips while fast and airborne, then fade
    // and grow them, reusing the pool.
    plane.group.updateMatrixWorld();
    const ps = plane.state;
    if (!ps.landed && ps.speed > 25) {
      for (const side of [-3.9, 3.9]) {
        const slot = trail[trailCursor];
        trailCursor = (trailCursor + 1) % TRAIL_MAX;
        tipVec.set(side, -0.15, 0.4);
        plane.group.localToWorld(tipVec);
        slot.puff.position.copy(tipVec);
        slot.life = 1;
        slot.puff.visible = true;
      }
    }
    for (const slot of trail) {
      if (slot.life <= 0) continue;
      slot.life -= 0.016 / 0.8;
      if (slot.life <= 0) {
        slot.puff.visible = false;
        slot.mat.opacity = 0;
        continue;
      }
      slot.mat.opacity = 0.28 * slot.life;
      slot.puff.scale.setScalar(1 + (1 - slot.life) * 1.5);
    }

    // Chase camera: behind and above the plane, smoothed, rolling a little with the bank.
    const s = plane.state;
    const fx = -Math.sin(s.heading);
    const fz = -Math.cos(s.heading);
    const wantX = s.x - fx * CAMERA_BACK;
    const wantY = s.y + CAMERA_UP;
    const wantZ = s.z - fz * CAMERA_BACK;
    if (firstFrame) {
      cameraPos.set(wantX, wantY, wantZ);
      firstFrame = false;
    } else {
      const k = 1 - Math.exp(-4 * 0.016);
      cameraPos.x += (wantX - cameraPos.x) * k;
      cameraPos.y += (wantY - cameraPos.y) * k;
      cameraPos.z += (wantZ - cameraPos.z) * k;
    }
    camera.position.copy(cameraPos);
    // On the title screen the plane sits low in the frame, below the title
    // text, instead of hiding behind it.
    const titleLift = screen === SCREEN_TITLE ? 7 : 0;
    lookTarget.set(s.x + fx * 24, s.y + 1 + titleLift, s.z + fz * 24);
    camera.up.set(0, 1, 0);
    camera.lookAt(lookTarget);
    camera.rotateZ(s.bank * 0.22);

    // Ring marker: project the active ring into screen space for the HUD diamond.
    if (marker) {
      const ring = plane.activeRing();
      if (ring && screen === SCREEN_PLAY) {
        markerVector.set(ring.x, ring.y, ring.z).project(camera);
        if (markerVector.z < 1) {
          marker.style.display = 'block';
          marker.style.left = `${(markerVector.x * 0.5 + 0.5) * 100}%`;
          marker.style.top = `${(-markerVector.y * 0.5 + 0.5) * 100}%`;
        } else marker.style.display = 'none';
      } else marker.style.display = 'none';
    }

    renderer.render(scene, camera);
  }

  return { draw, resize };
}
