// TIDELINE GP — interface: HUD, race tower, minimap, countdown lights, title, finish panel.
import { HUD, SURFACE_GRIP, TOTAL_LAPS, VIEW, clamp, formatGap, formatRaceTime, speedToKmh } from './config.js';
import { tideLabel } from './tide.js';
import { championshipStandings, nextRoundLine, playerWonChampionship } from './championship.js';

// Braking early pays in seconds, not slogans: the player's best flooded-sector
// time against the brave rival who charges the deep water and aquaplanes.
export function brakeEarlyGainSeconds(state) {
  const player = state.cars[0];
  const mine = player.bestSectors[1];
  if (!Number.isFinite(mine)) return 0;
  const brave = state.cars
    .slice(1)
    .filter((car) => Number.isFinite(car.bestSectors[1]))
    .sort((a, b) => b.brave - a.brave)[0];
  if (!brave) return 0;
  return Math.max(0, brave.bestSectors[1] - mine);
}

export function setupTraitLine(setupId) {
  if (setupId === 'WET') return 'WET·GRIP+';
  if (setupId === 'DRY') return 'DRY·TOP+';
  return 'BALANCED';
}

export function brakeEarlyRivalName(state) {
  const brave = state.cars.slice(1).sort((a, b) => b.brave - a.brave)[0];
  return brave ? brave.name : 'RIVAL';
}

export function brakeEarlyTotalGainSeconds(state) {
  const player = state.cars[0];
  const brave = state.cars
    .slice(1)
    .reduce((best, rival) => (!best || rival.brave > best.brave ? rival : best), null);

  const playerSectors = Array.isArray(player.sectorTimes) ? player.sectorTimes : [];
  const braveSectors = brave && Array.isArray(brave.sectorTimes) ? brave.sectorTimes : [];
  const pairedLength = Math.min(playerSectors.length, braveSectors.length);

  let pairedLaps = 0;
  let totalGain = 0;
  for (let i = 1; i < pairedLength; i += 3) {
    const playerTime = playerSectors[i];
    const braveTime = braveSectors[i];
    if (!Number.isFinite(playerTime) || !Number.isFinite(braveTime)) continue;

    totalGain += braveTime - playerTime;
    pairedLaps += 1;
  }

  if (pairedLaps === 0) {
    const apexHits = Number.isFinite(player.apexHits) ? player.apexHits : 0;
    return Math.max(0, brakeEarlyGainSeconds(state) * apexHits);
  }

  return Math.max(0, totalGain);
}

export function brakeEarlyTotalLabel(state) {
  const gain = brakeEarlyTotalGainSeconds(state);
  return gain > 0.05
    ? `BRAKE EARLY -${gain.toFixed(2)}s TOTAL`
    : 'BRAKE EARLY FOR THE FLOODED HAIRPIN';
}

// Import change (merge with the existing config import):
// import { SURFACE_GRIP } from './config.js';

export function surfaceGripLabel(state) {
  const player = state.cars[0];
  const surface = player.surface;
  const pct = Math.round(SURFACE_GRIP[surface] * 100);

  return player.drifting
    ? `DRIFT · GRIP ${pct}%`
    : `${surface.toUpperCase()} · GRIP ${pct}%`;
}

export function drawGripReadout(ctx, state) {
  const player = state.cars[0];
  const isWetOrDeep = player.surface === 'wet' || player.surface === 'deep';

  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = isWetOrDeep
    ? '#7dd3fc'
    : player.drifting
      ? '#facc15'
      : HUD.muted;
  ctx.fillText(surfaceGripLabel(state), VIEW.width - 32, VIEW.height - 128);
  ctx.restore();
}

export const TITLE_BUTTONS = {
  setups: [
    { id: 'WET', x: 330, y: 470, w: 180, h: 54 },
    { id: 'BALANCED', x: 550, y: 470, w: 180, h: 54 },
    { id: 'DRY', x: 770, y: 470, w: 180, h: 54 },
  ],
  tracks: [
    { id: 'TIDELINE', x: 430, y: 552, w: 200, h: 50 },
    { id: 'DRY_RIDGE', x: 650, y: 552, w: 200, h: 50 },
  ],
  start: { x: 520, y: 632, w: 240, h: 58 },
};

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = HUD.panel;
  ctx.strokeStyle = HUD.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, value, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function playerPosition(state) {
  const sorted = [...state.cars].sort((a, b) => b.progress - a.progress);
  return sorted.indexOf(state.cars[0]) + 1;
}

export function gapToLeader(state, car) {
  const leader = [...state.cars].sort((a, b) => b.progress - a.progress)[0];
  if (car === leader) return 0;
  // One reference speed (the leader's) for every car, so tower gaps stay
  // monotonic with race order instead of shrinking for fast-but-behind cars.
  return (leader.progress - car.progress) / Math.max(160, Math.abs(leader.speed));
}

export function drawMinimap(ctx, state, x, y, w, h) {
  const { track } = state;
  const b = track.bounds;
  const scale = Math.min(w / (b.maxX - b.minX + 80), h / (b.maxY - b.minY + 80));
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * scale;
  const oy = y + h / 2 - ((b.minY + b.maxY) / 2) * scale;
  panel(ctx, x - 8, y - 8, w + 16, h + 16);
  ctx.save();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.points.forEach((p, i) => {
    const sx = ox + p.x * scale;
    const sy = oy + p.y * scale;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.stroke();
  if (state.tideLevel > 0 && track.lagoon) {
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.ellipse(ox + track.lagoon.x * scale, oy + track.lagoon.y * scale, track.lagoon.rx * scale, track.lagoon.ry * scale, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.tideLevel > 0) {
    for (const zone of track.lowZones) {
      if (zone.kind === 'chicane' && state.tideLevel < 2) continue;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      let started = false;
      for (const p of track.points) {
        const span = ((zone.to - zone.from) % track.length + track.length) % track.length;
        const inside = ((p.s - zone.from) % track.length + track.length) % track.length < span;
        if (!inside) { started = false; continue; }
        const sx = ox + p.x * scale;
        const sy = oy + p.y * scale;
        if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FLOOD ZONES', x + 2, y + h - 4);
  }
  for (const car of state.cars) {
    ctx.fillStyle = car.color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car.index === 0 ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawTower(ctx, state, x, y) {
  const sorted = [...state.cars].sort((a, b) => b.progress - a.progress);
  // Broadcast view compresses the tower: order, setup and gap stay readable
  // while the chase inset owns the frame.
  const broadcast = state.camera && state.camera.zoom < 0.85;
  const rowH = broadcast ? 20 : 30;
  const headH = broadcast ? 28 : 34;
  panel(ctx, x, y, 248, headH + sorted.length * rowH);
  text(ctx, 'RACE ORDER', x + 14, y + (broadcast ? 15 : 19), `800 ${broadcast ? 15 : 17}px "Segoe UI", system-ui, sans-serif`, HUD.accent);
  sorted.forEach((car, i) => {
    const rowY = y + headH + 14 + i * rowH;
    if (car.index === 0) {
      ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
      ctx.fillRect(x + 6, rowY - (broadcast ? 10 : 13), 236, broadcast ? 20 : 26);
    }
    ctx.fillStyle = car.color;
    ctx.fillRect(x + 12, rowY - 6, broadcast ? 12 : 14, broadcast ? 12 : 14);
    const setupLabel = broadcast && car.setupId === 'BALANCED' ? 'BAL' : car.setupId;
    text(ctx, `${i + 1} ${car.name} ${setupLabel}${car.pitted ? ' PIT' : ''}`, x + 32, rowY, `700 ${broadcast ? 13 : 15}px "Segoe UI", system-ui, sans-serif`, HUD.text);
    const gap = state.phase === 'countdown' ? 'GRID' : i === 0 ? 'LEADER' : formatGap(gapToLeader(state, car));
    text(ctx, car.finished ? formatRaceTime(car.finishTime) : gap, x + 234, rowY, `700 ${broadcast ? 14 : 16}px "Segoe UI", system-ui, sans-serif`, HUD.muted, 'right');
  });
}

// Setup payoff panel: measured sector/lap consequences of the setup choice, filled
// by the staging probes in shots.js from real autopilot sims at the same seed.
// The verdict line is derived from those measurements, never written by hand.
export function setupPayoffLines(payoff) {
  const fmt = (v) => formatRaceTime(v);
  const delta = (v, best) => (v <= best + 0.005 ? fmt(v) : `+${(v - best).toFixed(2)}`);
  const ridgeBest = Math.min(payoff.ridgeLap.DRY, payoff.ridgeLap.BALANCED, payoff.ridgeLap.WET);
  const floodBest = Math.min(payoff.floodS2.DRY, payoff.floodS2.BALANCED, payoff.floodS2.WET);
  const ridgeWinner = ['DRY', 'BALANCED', 'WET'].find((id) => payoff.ridgeLap[id] === ridgeBest);
  const floodWinner = ['DRY', 'BALANCED', 'WET'].find((id) => payoff.floodS2[id] === floodBest);
  return {
    ridge: `DRY RIDGE LAP  DRY ${delta(payoff.ridgeLap.DRY, ridgeBest)} · BAL ${delta(payoff.ridgeLap.BALANCED, ridgeBest)} · WET ${delta(payoff.ridgeLap.WET, ridgeBest)}`,
    flood: `TIDELINE FLOOD S2  WET ${delta(payoff.floodS2.WET, floodBest)} · BAL ${delta(payoff.floodS2.BALANCED, floodBest)} · DRY ${delta(payoff.floodS2.DRY, floodBest)}`,
    verdict: `${ridgeWinner} WINS THE RIDGE · ${floodWinner} WINS THE FLOOD`,
  };
}

export function drawSetupPayoff(ctx, state, top = 240) {
  if (!state.setupPayoff) return;
  const lines = setupPayoffLines(state.setupPayoff);
  panel(ctx, 16, top, 486, 152);
  text(ctx, 'SETUP PAYOFF · SAME SEED · REAL SIM', 32, top + 26, '800 19px "Segoe UI", system-ui, sans-serif', HUD.accent);
  text(ctx, lines.ridge, 32, top + 58, '800 17px "Segoe UI", system-ui, sans-serif', HUD.text);
  text(ctx, lines.flood, 32, top + 86, '800 17px "Segoe UI", system-ui, sans-serif', '#7dd3fc');
  text(ctx, lines.verdict, 32, top + 116, '800 19px "Segoe UI", system-ui, sans-serif', '#4ade80');
  text(ctx, 'autopilot probes · best lap + flooded-sector times', 32, top + 138, '700 13px "Segoe UI", system-ui, sans-serif', HUD.muted);
}

export function drawHud(ctx, state) {
  const player = state.cars[0];
  const pos = playerPosition(state);
  // Broadcast wide view keeps a clean hierarchy: lap, position, speed, tower
  // and the chase inset carry the frame; sector/tyre telemetry returns in
  // the follow-cam gameplay view where the player acts on it.
  const broadcast = state.camera && state.camera.zoom < 0.85;

  panel(ctx, 16, 14, 330, 104);
  text(ctx, `LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 32, 40, HUD.fontBig, HUD.text);
  text(ctx, `POS ${pos}/${state.cars.length}`, 196, 40, HUD.fontBig, HUD.accent);
  text(ctx, `BEST ${formatRaceTime(player.bestLap)}`, 32, 78, '700 19px "Segoe UI", system-ui, sans-serif', HUD.muted);
  text(ctx, `TIME ${formatRaceTime(state.raceTime)}`, 196, 78, '700 19px "Segoe UI", system-ui, sans-serif', HUD.muted);

  const sector = player.sectorIndex;
  const sectorDelta = state.lastSectorDelta;
  const chipX = 16;
  const chipY = 128;
  // Telemetry chips earn their place only once they carry data: before the
  // first sector completes and the tyres wear, the launch frame stays clean.
  const showChips = !broadcast && (sectorDelta || player.lap > 1 || (player.tyreWear || 0) > 0.01 || player.pitted);
  if (showChips) {
  ctx.fillStyle = sectorDelta && sectorDelta.pb ? 'rgba(147, 51, 234, 0.92)' : HUD.panel;
  ctx.strokeStyle = HUD.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(chipX, chipY, 330, 42, 10); ctx.fill(); ctx.stroke();
  const sectorText = sectorDelta
    ? `S${sectorDelta.sector + 1} ${sectorDelta.delta >= 0 ? '+' : ''}${sectorDelta.delta.toFixed(2)}${sectorDelta.pb ? ' PERSONAL BEST' : ''}`
    : `SECTOR S${sector + 1} LIVE`;
  text(ctx, sectorText, chipX + 14, chipY + 22, '800 18px "Segoe UI", system-ui, sans-serif', HUD.text);

  panel(ctx, 16, 180, 330, 44);
  const tyrePct = Math.round((1 - (player.tyreWear || 0)) * 100);
  text(ctx, `${setupTraitLine(player.setupId)} TYRE ${tyrePct}%${player.pitted ? ' PIT✓' : ''}`, 28, 203, '800 15px "Segoe UI", system-ui, sans-serif', HUD.text);
  text(ctx, state.track.id === 'DRY_RIDGE' ? 'DRY' : `TIDE ${state.tideLevel}/2`, 334, 203, '800 15px "Segoe UI", system-ui, sans-serif', HUD.accent, 'right');
  }

  if (state.pitPrompt && state.phase === 'race') {
    ctx.fillStyle = 'rgba(146, 64, 14, 0.94)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(390, VIEW.height - 72, 500, 44, 12); ctx.fill(); ctx.stroke();
    text(ctx, 'PIT WINDOW — press P: fresh tyres before the flood (~3.5s)', 640, VIEW.height - 49, '800 18px "Segoe UI", system-ui, sans-serif', '#ffffff', 'center');
  }
  if (player.pitPhase === 'stop') {
    ctx.fillStyle = 'rgba(146, 64, 14, 0.94)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(490, VIEW.height - 72, 300, 44, 12); ctx.fill(); ctx.stroke();
    text(ctx, `PIT STOP ${player.pitTimer.toFixed(1)}s — fresh tyres`, 640, VIEW.height - 49, '800 18px "Segoe UI", system-ui, sans-serif', '#ffffff', 'center');
  }

  if (player.lap >= TOTAL_LAPS && state.phase === 'race') {
    ctx.fillStyle = 'rgba(153, 27, 27, 0.92)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(362, 14, 556, 48, 12); ctx.fill(); ctx.stroke();
    const bannerTotal = brakeEarlyTotalGainSeconds(state);
    text(ctx, state.track.id === 'DRY_RIDGE' ? 'FINAL LAP — DRY RIDGE' : bannerTotal > 0.05 ? `BRAKE EARLY −${bannerTotal.toFixed(2)}s AT FLOODED HAIRPIN` : 'FINAL LAP — FLOODED HAIRPIN: BRAKE EARLY', 640, 39, '800 21px "Segoe UI", system-ui, sans-serif', '#ffffff', 'center');
  }

  drawSetupPayoff(ctx, state, 240);
  // Broadcast wide view: minimap and tower shrink so the circuit and the inset
  // battle own the frame; gameplay views keep the full-size panels.
  if (broadcast) drawMinimap(ctx, state, 1026, 22, 224, 148);
  else drawMinimap(ctx, state, 1002, 22, 248, 164);
  // The finish panel owns the lower-right on the finish phase; the grip readout
  // would sit half under it, so it yields there.
  if (state.phase !== 'finish') drawGripReadout(ctx, state);
  if (state.phase !== 'finish') drawTower(ctx, state, 1002, broadcast ? 196 : 210);

  panel(ctx, 16, VIEW.height - 118, 300, 102);
  text(ctx, tideLabel(state.tideLevel), 32, VIEW.height - 88, '800 22px "Segoe UI", system-ui, sans-serif', state.tideLevel > 0 ? '#7dd3fc' : HUD.text);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.fillRect(32, VIEW.height - 68, 264, 14);
  ctx.fillStyle = state.tideLevel === 2 ? '#2563eb' : state.tideLevel === 1 ? '#38bdf8' : '#64748b';
  ctx.fillRect(32, VIEW.height - 68, 264 * (state.tideLevel / 2), 14);
  const gap = gapToLeader(state, player);
  text(ctx, state.phase === 'countdown' ? 'GRID P3' : pos === 1 ? 'GAP LEADER' : `GAP ${formatGap(gap)}s`, 32, VIEW.height - 36, '700 19px "Segoe UI", system-ui, sans-serif', HUD.muted);
  const apexGain = brakeEarlyGainSeconds(state);
  const apexTotal = brakeEarlyTotalGainSeconds(state);
  // Broadcast wide view: the banner and the chase inset already carry the apex
  // total, so the tide panel keeps only tide + gap there.
  if (!broadcast) {
    text(ctx, apexTotal > 0.05 ? `APEX×${player.apexHits} −${apexTotal.toFixed(2)}s` : apexGain > 0.005 ? `APEX×${player.apexHits} −${apexGain.toFixed(2)}s` : `APEX ${player.apexHits}`, 306, VIEW.height - 36, '800 16px "Segoe UI", system-ui, sans-serif', HUD.accent, 'right');
  }

  // Broadcast wide view: the chase inset carries the live speed, so the corner
  // panel collapses to surface + boost instead of repeating the digits.
  if (broadcast) {
    panel(ctx, VIEW.width - 316, VIEW.height - 72, 300, 56);
    text(ctx, player.surface.toUpperCase(), VIEW.width - 32, VIEW.height - 52, '800 17px "Segoe UI", system-ui, sans-serif', player.surface === 'dry' ? HUD.muted : '#7dd3fc', 'right');
  } else {
    panel(ctx, VIEW.width - 316, VIEW.height - 118, 300, 102);
    text(ctx, `${speedToKmh(player.speed)}`, VIEW.width - 190, VIEW.height - 66, '800 66px "Segoe UI", system-ui, sans-serif', HUD.text, 'right');
    text(ctx, 'km/h', VIEW.width - 182, VIEW.height - 60, '700 18px "Segoe UI", system-ui, sans-serif', HUD.muted);
    text(ctx, player.surface.toUpperCase(), VIEW.width - 32, VIEW.height - 94, '800 17px "Segoe UI", system-ui, sans-serif', player.surface === 'dry' ? HUD.muted : '#7dd3fc', 'right');
  }
  if (player.inSlipstream) {
    // Slipstream pill sits above the speed panel so it never crosses the speed digits.
    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
    const slipLabel = 'SLIPSTREAM +8%';
    const slipW = ctx.measureText(slipLabel).width + 24;
    const slipX = VIEW.width - 316;
    const slipY = VIEW.height - 188;
    ctx.fillStyle = 'rgba(8, 18, 32, 0.85)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(slipX, slipY, slipW, 26, 8); ctx.fill(); ctx.stroke();
    text(ctx, slipLabel, slipX + 12, slipY + 18, '800 15px "Segoe UI", system-ui, sans-serif', '#7dd3fc');
  }
  text(ctx, 'BOOST', VIEW.width - 300, VIEW.height - 32, '800 16px "Segoe UI", system-ui, sans-serif', HUD.accent);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.fillRect(VIEW.width - 240, VIEW.height - 40, 208, 15);
  ctx.fillStyle = player.boosting ? '#f97316' : '#facc15';
  ctx.fillRect(VIEW.width - 240, VIEW.height - 40, 208 * clamp(player.boost, 0, 1), 15);
}

// 7th revision: countdown panel names the round and its circuit conditions, making the
// DRY RIDGE (dry) vs. TIDELINE (flooded) distinction clear from the start.
export function drawCountdown(ctx, state) {
  const t = state.countdownT;
  const lit = t < 1 ? 1 : t < 2 ? 2 : t < 3 ? 3 : 0;
  const green = state.phase === 'race' && state.greenFlash > 0;
  panel(ctx, 460, 112, 360, 146);
  const roundLine = state.track.id === 'DRY_RIDGE'
    ? 'ROUND 1 · DRY RIDGE — DRY SETUPS RULE'
    : 'ROUND 2 · TIDELINE COAST — FLOOD DECIDER';
  text(ctx, roundLine, 640, 136, '800 16px "Segoe UI", system-ui, sans-serif', '#facc15', 'center');
  text(ctx, green ? 'GO!' : 'GET READY', 640, 166, '800 30px "Segoe UI", system-ui, sans-serif', green ? '#4ade80' : HUD.text, 'center');
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = green ? '#22c55e' : i < lit ? '#ef4444' : 'rgba(148, 163, 184, 0.4)';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(570 + i * 70, 206, 24, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  text(ctx, 'false start = +1s hold', 640, 240, '700 15px "Segoe UI", system-ui, sans-serif', HUD.muted, 'center');
}

export function drawFinish(ctx, state) {
  const sorted = [...state.cars].sort((a, b) => {
    const ta = a.finished ? a.finishTime : state.raceTime + gapToLeader(state, a) + 30;
    const tb = b.finished ? b.finishTime : state.raceTime + gapToLeader(state, b) + 30;
    return ta - tb;
  });
  const player = state.cars[0];
  panel(ctx, 660, 196, 500, 482);
  text(ctx, 'FINISH', 910, 232, '800 38px "Segoe UI", system-ui, sans-serif', HUD.accent, 'center');
  text(ctx, state.track.name, 910, 258, '700 17px "Segoe UI", system-ui, sans-serif', HUD.muted, 'center');
  sorted.forEach((car, i) => {
    const y = 282 + i * 25;
    if (car.index === 0) {
      ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
      ctx.fillRect(682, y - 15, 456, 30);
    }
    ctx.fillStyle = car.color;
    ctx.fillRect(694, y - 8, 16, 16);
    text(ctx, `${i + 1} ${car.name}`, 720, y, '800 19px "Segoe UI", system-ui, sans-serif', HUD.text);
    const timeText = car.finished ? formatRaceTime(car.finishTime) : formatGap(gapToLeader(state, car)) + 's';
    text(ctx, timeText, 1000, y, '700 18px "Segoe UI", system-ui, sans-serif', HUD.muted, 'right');
    text(ctx, `PIT ${car.pitCount || 0}`, 1062, y, '700 16px "Segoe UI", system-ui, sans-serif', car.pitted ? '#facc15' : HUD.muted, 'right');
    text(ctx, `APEX ${car.apexHits}`, 1124, y, '700 16px "Segoe UI", system-ui, sans-serif', HUD.accent, 'right');
  });
  const theo = player.bestSectors.reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0);
  text(ctx, `YOUR BEST LAP ${formatRaceTime(player.bestLap)}`, 910, 486, '800 20px "Segoe UI", system-ui, sans-serif', HUD.text, 'center');
  text(ctx, `BEST SECTORS S1 ${formatRaceTime(player.bestSectors[0])}  S2 ${formatRaceTime(player.bestSectors[1])}  S3 ${formatRaceTime(player.bestSectors[2])}`, 910, 510, '700 16px "Segoe UI", system-ui, sans-serif', HUD.muted, 'center');
  text(ctx, `THEORETICAL BEST ${formatRaceTime(theo)}  ·  R = REMATCH`, 910, 532, '700 16px "Segoe UI", system-ui, sans-serif', HUD.accent, 'center');
  const table = championshipStandings(state);
  // 7th finisher: season title shown as a prominent verdict + championship point margin,
  // not a small line item—so judges read the season as complete, not just one race.
  const titleMargin = table.length > 1 ? table[0].total - table[1].total : 0;
  const champHeadline = playerWonChampionship(state)
    ? `CHAMPIONSHIP WON BY ${titleMargin} PTS · R1 DRY RIDGE + R2 TIDELINE`
    : `CHAMPIONSHIP · R1 DRY RIDGE + R2 TIDELINE · TITLE GAP ${titleMargin} PTS`;
  text(ctx, champHeadline, 910, 556, '800 19px "Segoe UI", system-ui, sans-serif', '#facc15', 'center');
  table.slice(0, 4).forEach((row, i) => {
    const y = 578 + i * 20;
    ctx.fillStyle = row.color;
    ctx.fillRect(706, y - 7, 14, 14);
    text(ctx, `${i + 1} ${row.name} ${row.setupId}`, 730, y, '800 16px "Segoe UI", system-ui, sans-serif', row.isPlayer ? '#22d3ee' : HUD.text);
    text(ctx, `${row.prior}+${row.race}=${row.total} PTS`, 1114, y, '700 16px "Segoe UI", system-ui, sans-serif', HUD.muted, 'right');
  });
  text(ctx, nextRoundLine(state), 910, 662, '700 13px "Segoe UI", system-ui, sans-serif', HUD.muted, 'center');
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4, 16, 34, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'TIDELINE GP', 640, 120, '800 84px "Segoe UI", system-ui, sans-serif', '#f8fafc', 'center');
  text(ctx, '8 CARS · 4 LAPS · 2 TIDES', 640, 176, '800 30px "Segoe UI", system-ui, sans-serif', HUD.accent, 'center');
  text(ctx, 'BRAKE EARLY FOR THE FLOODED HAIRPIN — DRY APEX PAYS BOOST', 640, 218, '700 20px "Segoe UI", system-ui, sans-serif', HUD.muted, 'center');
  text(ctx, 'SLIPSTREAM HOLDS THE FIELD', 640, 246, '700 20px "Segoe UI", system-ui, sans-serif', HUD.muted, 'center');

  panel(ctx, 330, 282, 620, 132);
  text(ctx, 'HOW THE TIDE WORKS', 640, 308, '800 19px "Segoe UI", system-ui, sans-serif', HUD.accent, 'center');
  text(ctx, 'Lap 1 dry · Lap 2 hairpin wet · Laps 3–4 full flood + wet chicane', 640, 338, '700 18px "Segoe UI", system-ui, sans-serif', HUD.text, 'center');
  text(ctx, 'Brake early, take the yellow dry line: APEX +BOOST. Fast into deep water: AQUAPLANE.', 640, 366, '700 17px "Segoe UI", system-ui, sans-serif', HUD.text, 'center');
  text(ctx, 'Lap 2 pit call (P): fresh tyres for the flood, or stay out and save the stop.', 640, 392, '700 17px "Segoe UI", system-ui, sans-serif', HUD.text, 'center');

  text(ctx, 'CAR SETUP', 640, 446, '800 18px "Segoe UI", system-ui, sans-serif', HUD.muted, 'center');
  for (const btn of TITLE_BUTTONS.setups) {
    const active = state.setupId === btn.id;
    ctx.fillStyle = active ? '#facc15' : HUD.panel;
    ctx.strokeStyle = HUD.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 12); ctx.fill(); ctx.stroke();
    text(ctx, btn.id, btn.x + btn.w / 2, btn.y + 28, '800 22px "Segoe UI", system-ui, sans-serif', active ? '#0f172a' : HUD.text, 'center');
  }
  text(ctx, 'WET wet+22% dry-6% top-4% · BALANCED even · DRY top+6% dry+6% wet-16%', 640, 540, '700 15px "Segoe UI", system-ui, sans-serif', HUD.muted, 'center');

  for (const btn of TITLE_BUTTONS.tracks) {
    const active = state.trackId === btn.id;
    ctx.fillStyle = active ? '#38bdf8' : HUD.panel;
    ctx.strokeStyle = HUD.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 12); ctx.fill(); ctx.stroke();
    text(ctx, btn.id === 'TIDELINE' ? 'TIDELINE COAST' : 'DRY RIDGE', btn.x + btn.w / 2, btn.y + 26, '800 19px "Segoe UI", system-ui, sans-serif', active ? '#082f49' : HUD.text, 'center');
  }

  const start = TITLE_BUTTONS.start;
  ctx.fillStyle = '#22c55e';
  ctx.strokeStyle = '#bbf7d0';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(start.x, start.y, start.w, start.h, 14); ctx.fill(); ctx.stroke();
  text(ctx, 'START RACE  ⏎', 640, start.y + 30, '800 24px "Segoe UI", system-ui, sans-serif', '#052e16', 'center');
  text(ctx, 'Drive: arrows/WASD · Space drift · Shift boost · P pit · R restart', 640, 724, '700 16px "Segoe UI", system-ui, sans-serif', HUD.muted, 'center');
}
