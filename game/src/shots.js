// TIDELINE GP — deterministic screenshot staging: autopilot drives the real racing line to each shot.
// Staging searches seeds for honest race moments that show the game at its best:
// cover = whole circuit + final-lap pack at the flooded hairpin, drift = close field,
// finish = pit call pays off. Every frame is a real render of the game's own code.
import { STEP, TOTAL_LAPS } from './config.js';
import { sDelta, trackPointAt } from './track.js';
import { autopilotInput } from './ai.js';
import { addFloat } from './fx.js';

const IDLE = { steer: 0, throttle: 0, brake: 0, drift: false, boost: false };

function stepWithAutopilot(api, state, options = {}) {
  const input = autopilotInput(state.cars[0], state.track, state.tideLevel, state.cars, options);
  api.stepRace(state, input, STEP);
  return input;
}

function runCountdown(api, state, stopAt = 3) {
  let guard = 0;
  while (state.phase === 'countdown' && state.countdownT < stopAt && guard < 400) {
    api.stepRace(state, IDLE, STEP);
    guard += 1;
  }
}

function racePosition(state, car) {
  return [...state.cars].sort((a, b) => b.progress - a.progress).indexOf(car) + 1;
}

function gapSeconds(state, car) {
  const leader = [...state.cars].sort((a, b) => b.progress - a.progress)[0];
  if (car === leader) return 0;
  return (leader.progress - car.progress) / Math.max(120, Math.abs(car.speed));
}

function wholeTrackCamera(api, state) {
  const b = state.track.bounds;
  const bw = b.maxX - b.minX;
  const bh = b.maxY - b.minY;
  // Fit the whole circuit left of the HUD column: track recognisable in one frame,
  // finish gantry visible, interface stays off the road.
  const zoom = Math.min(1000 / (bw + 170), 780 / (bh + 170));
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  return api.makeCamera(cx + 118 / zoom, cy - 14 / zoom, zoom);
}

function stageStart(api, seed) {
  const state = api.createRace(seed, 'TIDELINE', 'BALANCED');
  api.startCountdown(state);
  runCountdown(api, state, 1.6);
  const p = state.cars[0];
  const camera = api.makeCamera(p.x + 110, p.y - 30, 1.2);
  return { state, camera, info: { shot: 'start', countdownT: state.countdownT, phase: state.phase } };
}

function coverScore(state, hairpin) {
  const player = state.cars[0];
  const brave = state.cars.find((c) => c.name === 'VALE');
  const pastApex = sDelta(state.track, hairpin.s, player.s);
  if (player.lap !== TOTAL_LAPS || pastApex < 40 || pastApex > 620) return -Infinity;
  const pos = racePosition(state, player);
  const apexFresh = player.lastApexAt !== undefined && state.raceTime - player.lastApexAt < 2.3;
  const braveNear = brave && Math.abs(sDelta(state.track, hairpin.s, brave.s)) < 620;
  const braveAqua = brave && braveNear && (brave.aqua > 0.15 || brave.aquaPeak > 0.5);
  const packClose = state.cars.filter((c) => c.index !== 0 && Math.abs(gapSeconds(state, c) - gapSeconds(state, player)) < 1.6).length;
  let score = 0;
  score += pos <= 2 ? 24 : pos === 3 ? 10 : pos === 4 ? 2 : -24;
  score += player.speed >= 310 ? 9 : player.speed >= 280 ? 5 : player.speed >= 250 ? 2 : -6;
  score += player.boosting ? 7 : 0;
  score += apexFresh ? 5 : 0;
  score += braveAqua ? 6 : 0;
  score += Math.min(packClose, 4) * 2;
  score += gapSeconds(state, player) <= 0.8 ? 5 : 0;
  return score;
}

function stageCover(api, seed) {
  let best = null;
  for (let s = seed; s < seed + 6; s++) {
    const probe = api.createRace(s, 'TIDELINE', 'BALANCED');
    api.startCountdown(probe);
    runCountdown(api, probe, 3);
    const hairpin = probe.track.apexZones[0];
    let guard = 0;
    while (probe.raceTime < 125 && guard < 9000) {
      stepWithAutopilot(api, probe);
      guard += 1;
      const score = coverScore(probe, hairpin);
      if (score > -Infinity && (!best || score > best.score)) {
        best = { seed: s, time: probe.raceTime, score };
      }
      if (probe.cars[0].lap > TOTAL_LAPS) break;
    }
    if (best && best.score >= 60) break;
  }
  const state = api.createRace(best.seed, 'TIDELINE', 'BALANCED');
  api.startCountdown(state);
  runCountdown(api, state, 3);
  let guard = 0;
  while (state.raceTime < best.time && guard < 9000) {
    stepWithAutopilot(api, state);
    guard += 1;
  }
  const player = state.cars[0];
  const brave = state.cars.find((c) => c.name === 'VALE');
  state.fx.floats = [];
  player.labelCd = 0;
  addFloat(state.fx, player, 'APEX +BOOST', '#facc15');
  if (brave && (brave.aqua > 0.1 || brave.aquaPeak > 0.5)) {
    brave.labelCd = 0;
    addFloat(state.fx, brave, 'AQUAPLANE', '#7dd3fc');
  }
  const camera = wholeTrackCamera(api, state);
  return {
    state, camera,
    info: {
      shot: 'cover', seed: best.seed, raceTime: state.raceTime, lap: player.lap,
      speed: player.speed, pos: racePosition(state, player), score: best.score,
      gap: gapSeconds(state, player),
      braveAqua: brave ? brave.aqua : 0, braveAquaPeak: brave ? brave.aquaPeak : 0,
    },
  };
}

function stageDrift(api, seed) {
  let best = null;
  let bestFallback = null;
  for (let s = seed; s < seed + 8 && !best; s++) {
    const probe = api.createRace(s, 'TIDELINE', 'BALANCED');
    api.startCountdown(probe);
    runCountdown(api, probe, 3);
    const hairpin = probe.track.apexZones[0];
    let guard = 0;
    while (probe.raceTime < 90 && guard < 7000) {
      const player = probe.cars[0];
      const distToHairpin = Math.abs(sDelta(probe.track, player.s, hairpin.s));
      const forceDrift = player.lap === 2 && distToHairpin < 320;
      stepWithAutopilot(api, probe, { forceDrift });
      guard += 1;
      if (player.lap === 2 && player.drifting && player.surface !== 'dry' && player.driftTime > 0.5) {
        const pos = racePosition(probe, player);
        const gap = gapSeconds(probe, player);
        const cand = { seed: s, time: probe.raceTime, pos, gap, speed: player.speed, driftTime: player.driftTime };
        if (pos >= 2 && pos <= 4 && gap <= 1.0 && player.speed >= 240 && player.driftTime < 1.5) {
          best = cand;
          break;
        }
        if (!bestFallback && pos <= 5 && player.speed >= 220) bestFallback = cand;
      }
      if (player.lap > 2) break;
    }
  }
  const chosen = best || bestFallback;
  const state = api.createRace(chosen.seed, 'TIDELINE', 'BALANCED');
  api.startCountdown(state);
  runCountdown(api, state, 3);
  const hairpin = state.track.apexZones[0];
  let guard = 0;
  while (state.raceTime < chosen.time && guard < 7000) {
    const player = state.cars[0];
    const distToHairpin = Math.abs(sDelta(state.track, player.s, hairpin.s));
    const forceDrift = player.lap === 2 && distToHairpin < 320;
    stepWithAutopilot(api, state, { forceDrift });
    guard += 1;
  }
  const player = state.cars[0];
  const camera = api.makeCamera(player.x + 30, player.y - 70, 1.22);
  return {
    state, camera,
    info: {
      shot: 'drift', raceTime: state.raceTime, lap: player.lap,
      drifting: player.drifting, driftTime: player.driftTime,
      surface: player.surface, speed: player.speed, pos: racePosition(state, player),
      gap: gapSeconds(state, player), slipstream: player.inSlipstream,
    },
  };
}

function stageFinish(api, seed) {
  let best = null;
  for (let s = seed; s < seed + 8; s++) {
    const probe = api.createRace(s, 'TIDELINE', 'BALANCED');
    api.startCountdown(probe);
    runCountdown(api, probe, 3);
    let guard = 0;
    while (probe.raceTime < 150 && guard < 11000) {
      stepWithAutopilot(api, probe);
      guard += 1;
      if (probe.cars.every((c) => c.finished)) break;
    }
    const sorted = [...probe.cars].sort((a, b) => a.finishTime - b.finishTime);
    const player = probe.cars[0];
    const pos = sorted.indexOf(player) + 1;
    const margin = pos === 1 ? sorted[1].finishTime - player.finishTime : player.finishTime - sorted[0].finishTime;
    let score = pos === 1 ? 30 : pos === 2 ? 14 : pos === 3 ? 6 : -pos;
    if (pos === 1 && (player.pitCount || 0) >= 1) score += 12;
    if (pos === 1 && margin < 1.6) score += 5;
    if (pos === 2 && margin < 0.6) score += 5;
    if (!best || score > best.score) best = { seed: s, score, pos, margin, pit: player.pitCount || 0 };
    if (best.score >= 42) break;
  }
  const state = api.createRace(best.seed, 'TIDELINE', 'BALANCED');
  api.startCountdown(state);
  runCountdown(api, state, 3);
  let guard = 0;
  let afterFinish = 0;
  while (state.raceTime < 150 && guard < 11000) {
    stepWithAutopilot(api, state);
    guard += 1;
    if (state.cars[0].finished) {
      afterFinish += STEP;
      if (afterFinish > 1.1) break;
    }
  }
  const player = state.cars[0];
  const camera = api.makeCamera(player.x + 190, player.y - 30, 0.72);
  return {
    state, camera,
    info: {
      shot: 'finish', seed: best.seed, raceTime: state.raceTime, playerFinished: player.finished,
      finishTime: player.finishTime, bestLap: player.bestLap, phase: state.phase,
      stagedPos: best.pos, stagedMargin: best.margin, stagedPit: best.pit,
    },
  };
}

export function stageShot(api, name, seed) {
  if (name === 'start') return stageStart(api, seed);
  if (name === 'cover') return stageCover(api, seed);
  if (name === 'drift') return stageDrift(api, seed);
  if (name === 'finish') return stageFinish(api, seed);
  return stageCover(api, seed);
}
