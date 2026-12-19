// The HUD: DOM elements over the canvas, updated only when a value changes.
// Altitude, speed and heading are always visible; fuel and hull are bars; the mission
// banner and the toast line tell the pilot what to do next.

import { PLANE } from './config.js';

const HEADINGS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function createHud(document) {
  const el = (id) => document.getElementById(id);
  const alt = el('hud-alt');
  const speed = el('hud-speed');
  const heading = el('hud-heading');
  const compass = el('hud-compass');
  const fuelBar = el('hud-fuel-bar');
  const fuelText = el('hud-fuel-text');
  const hullBar = el('hud-hull-bar');
  const score = el('hud-score');
  const best = el('hud-best');
  const mission = el('hud-mission');
  const toast = el('hud-toast');
  const banner = el('hud-banner');
  const warn = el('hud-warn');
  let last = {};
  let toastTimer = 0;

  function set(node, key, value) {
    if (last[key] !== value) {
      last[key] = value;
      node.textContent = value;
    }
  }

  function showToast(text, seconds) {
    toast.textContent = text;
    toast.style.opacity = '1';
    toastTimer = seconds;
  }

  function showBanner(text, seconds) {
    banner.textContent = text;
    banner.style.opacity = '1';
    setTimeout(() => {
      banner.style.opacity = '0';
    }, seconds * 1000);
  }

  /** Advance toast timers; call once a frame with dt. */
  function tick(dt) {
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toast.style.opacity = '0';
    }
  }

  /** Paint the instruments from the plane state. */
  function draw(plane, missions, bestScore) {
    const s = plane.state;
    const kmh = Math.round(s.speed * 3.6);
    const headingDeg = Math.round((( (-s.heading * 180) / Math.PI) % 360 + 360) % 360);
    const point = HEADINGS[Math.round(headingDeg / 45) % 8];
    set(alt, 'alt', `${Math.max(0, Math.round(s.y))} m`);
    set(speed, 'speed', `${kmh} km/h`);
    set(heading, 'heading', `${String(headingDeg).padStart(3, '0')}° ${point}`);
    set(score, 'score', String(s.score));
    set(best, 'best', String(Math.max(bestScore, s.score)));
    set(mission, 'mission', missions.banner(s.missionsDone));

    const fuelPct = Math.round((s.fuel / PLANE.fuelMax) * 100);
    const hullPct = Math.round((s.hull / PLANE.hullMax) * 100);
    if (last.fuel !== fuelPct) {
      last.fuel = fuelPct;
      fuelBar.style.width = `${fuelPct}%`;
      fuelBar.className = fuelPct < 20 ? 'bar-fill low' : 'bar-fill';
      fuelText.textContent = `${fuelPct}%`;
    }
    if (last.hull !== hullPct) {
      last.hull = hullPct;
      hullBar.style.width = `${hullPct}%`;
      hullBar.className = hullPct < 30 ? 'bar-fill low' : 'bar-fill';
    }

    // Compass strip: a moving row of ticks centred on the current heading.
    const strip = [];
    for (let d = -60; d <= 60; d += 15) {
      const h = (headingDeg + d + 360) % 360;
      const label = h % 45 === 0 ? HEADINGS[Math.round(h / 45) % 8] : String(h);
      strip.push(d === 0 ? `[${label}]` : label);
    }
    set(compass, 'compass', strip.join('  '));

    // Warnings flash in the middle of the screen: terrain first, then fuel, then hull.
    const warnText = s.terrainWarn
      ? 'TERRAIN — PULL UP'
      : fuelPct < 20
        ? 'LOW FUEL — LAND ON THE RUNWAY'
        : hullPct < 30
          ? 'HULL CRITICAL'
          : '';
    if (last.warn !== warnText) {
      last.warn = warnText;
      warn.style.opacity = warnText ? '1' : '0';
      warn.textContent = warnText;
    }

    // A diamond marker points at the next ring, in screen space, via a CSS transform
    // the renderer writes each frame (see render.js: it sets --marker-x/--marker-y).
  }

  return { draw, tick, showToast, showBanner };
}
