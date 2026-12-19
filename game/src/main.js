// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over and
// all-deliveries-complete.
//
// ?seed=N fixes the archipelago. ?shot=start|play|land|hud (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createPlane, EVENT_RING, EVENT_HIT, EVENT_CRASH, EVENT_LANDED, EVENT_MISSION, EVENT_FUEL_LOW } from './plane.js';
import { createMissions } from './missions.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createHud } from './hud.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_DONE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const plane = createPlane(world);
const missions = createMissions(world);
const audio = createAudio();
const hud = createHud(document);
const renderer = createRenderer(canvas, world, plane);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, plane);
  // The title shot keeps its panel; the flying shots hide every panel and
  // paint the HUD from the staged plane state, so the frame reads as gameplay.
  // The other panels start hidden in the HTML and stay hidden here.
  document.getElementById('panel-title').classList.toggle('hidden', scene.screen !== SCREEN_TITLE);
  hud.draw(plane, missions, readBest());
  let painted = 0;
  function paint() {
    renderer.draw(plane.state, scene.screen, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;
  let toastShown = false;
  let lastScreen = null;

  const panels = {
    [SCREEN_TITLE]: document.getElementById('panel-title'),
    [SCREEN_PAUSED]: document.getElementById('panel-paused'),
    [SCREEN_OVER]: document.getElementById('panel-over'),
    [SCREEN_DONE]: document.getElementById('panel-done'),
  };

  /** Show the panel for the current screen (the play screen has no panel). */
  function syncPanels() {
    if (screen === lastScreen) return;
    lastScreen = screen;
    for (const [name, panel] of Object.entries(panels)) {
      panel.classList.toggle('hidden', name !== screen);
    }
    if (screen === SCREEN_OVER) {
      document.getElementById('over-score').textContent = String(plane.state.score);
      document.getElementById('over-best').textContent = String(best);
    }
    if (screen === SCREEN_DONE) {
      document.getElementById('done-score').textContent = String(plane.state.score);
      document.getElementById('done-best').textContent = String(best);
    }
  }

  // Screen readers (and anyone watching the page's text) hear the screen changes and events.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    plane.reset();
    // Mission 1 starts with the fuel its brief allows.
    plane.state.fuel = plane.state.fuel * world.missions[0].fuelStart;
    accumulator = 0;
    screen = SCREEN_PLAY;
    hud.showBanner(world.missions[0].name, 3);
    hud.showToast('W to throttle up · Arrows to pitch and bank · Fly the golden rings!', 6);
    announce('Playing. Fly through the golden rings, then land on the runway to refuel.');
  }

  function endGame(reason) {
    screen = SCREEN_OVER;
    if (plane.state.score > best) {
      best = plane.state.score;
      saveBest(best);
    }
    announce(`Game over: ${reason} Score ${plane.state.score}. Best ${best}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_RING) {
      audio.ring();
      hud.showToast(`Ring! +100 · ${missions.progress(plane.state.missionsDone).done} of ${missions.progress(plane.state.missionsDone).total} rings`, 2.5);
      announce(`Ring collected. Score ${plane.state.score}.`);
    }
    if (events & EVENT_HIT) {
      audio.thud();
      hud.showToast('Ouch — that hurt the hull!', 2);
    }
    if (events & EVENT_FUEL_LOW) {
      audio.warn();
      announce('Low fuel. Land on the runway to refuel.');
    }
    if (events & EVENT_LANDED) {
      audio.jingle();
      hud.showToast('Landed! Refuelled. +250', 3);
      announce('Landed and refuelled.');
    }
    if (events & EVENT_MISSION) {
      const next = plane.state.missionsDone;
      if (next < world.missions.length) {
        hud.showBanner(`${world.missions[next].name} — ${world.missions[next].brief}`, 4);
        announce(`Mission complete. ${world.missions[next].name}.`);
      }
    }
    if (events & EVENT_CRASH) {
      audio.thud();
      endGame(plane.state.hull <= 0 ? 'the hull gave out' : 'crashed');
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      audio.ensure();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_DONE) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const steer = input.steering(STEP);
    const events = plane.step(STEP, steer);
    audio.setFlight(plane.state.throttle, plane.state.speed, !plane.state.landed);
    handleEvents(events);
    if (plane.state.finished) {
      screen = SCREEN_DONE;
      if (plane.state.score > best) {
        best = plane.state.score;
        saveBest(best);
      }
      audio.jingle();
      announce(`All deliveries complete! Score ${plane.state.score}. Best ${best}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += dt;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    hud.tick(dt);
    hud.draw(plane, missions, best);
    syncPanels();
    renderer.draw(plane.state, screen, time);
    if (!toastShown && screen === SCREEN_TITLE) {
      toastShown = true;
      hud.showToast('Cloud Courier — deliver the chips, find the GPU', 5);
    }
  }

  // Leaving the tab pauses a running game rather than letting fuel burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Cloud Courier. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
