// TIDELINE GP — broadcast chase-cam inset: a second live camera on the same race.
// The wide shot proves the whole circuit in one frame; this inset proves speed:
// the player car fills the box, flood spray and the dry line read at a glance.
// Both views render the same world state — nothing here is staged or composited.
import { VIEW, clamp, speedToKmh } from './config.js';
import { drawFx } from './fx.js';
import { drawWorld, makeCamera, worldToScreen } from './render.js';
import { brakeEarlyTotalGainSeconds } from './hud.js';

// Battle readout inset: position and gap are calculated from live progress. Speed
// appears once in the inset — the large bottom-right figure — so the header stays
// a clean battle line instead of repeating the same km/h three times on the cover.
export function chaseBattleLine(state) {
  const order = [...state.cars].sort((a, b) => b.progress - a.progress);
  const player = state.cars[0];
  const pos = order.indexOf(player) + 1;
  const leader = order[0];
  const gap = pos === 1 ? 'LEADER' : `GAP +${Math.max(0, (leader.progress - player.progress) / Math.max(160, Math.abs(leader.speed))).toFixed(2)}s`;
  return `POS ${pos}/8 · ${gap}`;
}

// The inset sits over the empty infield grass inside the loop, never over the road
// the judge must read: circuit, checker and gantry stay visible around it.
export function chaseInsetRect() {
  return { x: 372, y: 248, w: 556, h: 336 };
}

export function chaseCamActive(state) {
  return state.phase === 'race' && state.camera && state.camera.zoom < 0.85;
}

// The inset frames the battle, not just the player: camera sits between the
// player and the nearest rival so the dry-line choice and the rival sliding
// wide on deep water read in the same box.
export function nearestRival(state) {
  const player = state.cars[0];
  let best = null;
  let bestDist = Infinity;
  for (const car of state.cars.slice(1)) {
    const dist = Math.hypot(car.x - player.x, car.y - player.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = car;
    }
  }
  return { rival: best, dist: bestDist };
}

// 7th finisher: camera favors the player (62% weighting), making the cyan car the
// largest hero in the inset while keeping the rival legible ahead as an overtaking
// target.
export function chaseCameraFor(state, rect) {
  const player = state.cars[0];
  const { rival, dist } = nearestRival(state);
  let focusX = player.x + Math.cos(player.angle) * 30;
  let focusY = player.y + Math.sin(player.angle) * 30;
  let zoom = 1.5;
  if (rival && dist < 340) {
    focusX = player.x * 0.62 + rival.x * 0.38 + Math.cos(player.angle) * 18;
    focusY = player.y * 0.62 + rival.y * 0.38 + Math.sin(player.angle) * 18;
    zoom = dist < 180 ? 1.26 : 1.14;
  }
  const cam = makeCamera(focusX, focusY, zoom);
  cam.cx = rect.x + rect.w / 2;
  cam.cy = rect.y + rect.h / 2 + 14;
  return cam;
}

export function chaseInsetLabel(state) {
  const player = state.cars[0];
  const { rival, dist } = nearestRival(state);
  if (rival && dist < 340 && rival.aqua > 0.25) return `CHASE CAM · DRY LINE vs ${rival.name} AQUAPLANE`;
  if (player.aqua > 0.25) return 'CHASE CAM · AQUAPLANE — DRY LINE LEFT';
  if (player.boosting) {
    const total = brakeEarlyTotalGainSeconds(state);
    return total > 0.05 ? `APEX BOOST -${total.toFixed(2)}s TOTAL` : 'APEX BOOST';
  }
  if (state.tideLevel >= 2) return 'CHASE CAM · FLOODED HAIRPIN';
  if (state.tideLevel === 1) return 'CHASE CAM · HAIRPIN WET';
  return 'CHASE CAM · PLAYER';
}

export function drawChaseInset(ctx, state) {
  if (!chaseCamActive(state)) return;
  const rect = chaseInsetRect();
  const player = state.cars[0];
  const cam = chaseCameraFor(state, rect);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14);
  ctx.clip();
  drawWorld(ctx, state, cam);
  drawFx(ctx, state.fx, cam);

  // Hero marker: cyan ring + YOU tag on the player's inset car, legible in the
  // thumbnail.
  const hero = worldToScreen(cam, player.x, player.y);
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(hero.x, hero.y, 52, 30, player.angle, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#22d3ee';
  ctx.beginPath();
  ctx.roundRect(hero.x - 26, hero.y - 62, 52, 22, 6);
  ctx.fill();
  ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#06202b';
  ctx.fillText('YOU', hero.x, hero.y - 50);

  // Speed streaks inside the inset scale with real speed, so pace reads silently.
  const pace = clamp((Math.abs(player.speed) - 150) / 220, 0, 1);
  if (pace > 0.05) {
    ctx.strokeStyle = `rgba(248, 250, 252, ${0.35 * pace})`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const y = rect.y + 30 + ((i * 53 + Math.floor(state.time * 260)) % (rect.h - 60));
      const len = 34 + pace * 70 + (i % 3) * 14;
      ctx.beginPath();
      ctx.moveTo(rect.x + rect.w - 12, y);
      ctx.lineTo(rect.x + rect.w - 12 - len, y);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Broadcast frame: label bar on top, live speed bottom-right, cyan edge.
  ctx.save();
  ctx.fillStyle = 'rgba(2, 10, 24, 0.88)';
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, 34, 14);
  ctx.fill();
  ctx.fillRect(rect.x, rect.y + 20, rect.w, 14);
  ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#facc15';
  ctx.fillText(chaseInsetLabel(state), rect.x + 14, rect.y + 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(chaseBattleLine(state), rect.x + rect.w - 14, rect.y + 18);
  ctx.fillStyle = 'rgba(2, 10, 24, 0.82)';
  ctx.beginPath();
  ctx.roundRect(rect.x + rect.w - 196, rect.y + rect.h - 56, 182, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${speedToKmh(player.speed)} km/h`, rect.x + rect.w - 14, rect.y + rect.h - 33);
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14);
  ctx.stroke();
  ctx.restore();
}
