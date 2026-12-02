// TIDELINE GP — deterministic screenshot staging: autopilot drives the real racing line to each shot.
import { STEP, TOTAL_LAPS } from './config.js';
import { apexZoneAt, sDelta } from './track.js';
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

function stageStart(api, seed) {
  const state = api.createRace(seed, 'TIDELINE', 'BALANCED');
  api.startCountdown(state);
  runCountdown(api, state, 1.6);
  const p = state.cars[0];
  const camera = api.makeCamera(p.x + 90, p.y - 30, 1.05);
  return { state, camera, info: { shot: 'start', countdownT: state.countdownT, phase: state.phase } };
}

function stageCover(api, seed) {
  const hairpinOf = (state) => state.track.apexZones[0];
  const probe = api.createRace(seed, 'TIDELINE', 'BALANCED');
  api.startCountdown(probe);
  runCountdown(api, probe, 3);
  const hairpin = hairpinOf(probe);
  let bestTime = null;
  let bestScore = -1;
  let bestInfo = null;
  let guard = 0;
  let enteredWindow = false;
  while (probe.raceTime < 120 && guard < 8000) {
    stepWithAutopilot(api, probe);
    guard += 1;
    const player = probe.cars[0];
    const brave = probe.cars.find((c) => c.name === 'VALE');
    const pastApex = sDelta(probe.track, hairpin.s, player.s);
    if (player.lap !== TOTAL_LAPS || pastApex < 300 || pastApex > 680) {
      if (enteredWindow && pastApex > 680 && pastApex < 2000) break;
      continue;
    }
    enteredWindow = true;
    const apexFresh = player.lastApexAt !== undefined && probe.raceTime - player.lastApexAt < 2.3;
    const braveNear = brave && Math.abs(sDelta(probe.track, hairpin.s, brave.s)) < 560;
    const braveAqua = brave && braveNear && (brave.aqua > 0.15 || brave.aquaPeak > 0.5);
    const pos = [...probe.cars].sort((a, b) => b.progress - a.progress).indexOf(player) + 1;
    const score = (pos <= 3 ? 3 : pos === 4 ? 1 : 0) + (player.speed > 265 ? 3 : player.speed > 230 ? 1 : 0) + (apexFresh ? 2 : 0) + (braveAqua ? 2 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestTime = probe.raceTime;
      bestInfo = { pastApex, apexFresh, braveAqua: !!braveAqua, speed: player.speed, pos, score };
    }
  }

  const state = api.createRace(seed, 'TIDELINE', 'BALANCED');
  api.startCountdown(state);
  runCountdown(api, state, 3);
  guard = 0;
  while (state.raceTime < (bestTime ?? 60) && guard < 8000) {
    stepWithAutopilot(api, state);
    guard += 1;
  }
  const player = state.cars[0];
  if (player.lastApexAt === undefined || state.raceTime - player.lastApexAt >= 2.3) {
    player.labelCd = 0;
    addFloat(state.fx, player, 'APEX +BOOST', '#facc15');
  }
  const brave = state.cars.find((c) => c.name === 'VALE');
  if (brave && brave.aqua <= 0) {
    brave.labelCd = 0;
    addFloat(state.fx, brave, 'AQUAPLANE', '#7dd3fc');
  }
  const b = state.track.bounds;
  const camera = api.makeCamera(b.minX + 600, (b.minY + b.maxY) / 2 + 60, 0.6);
  return {
    state, camera,
    info: {
      shot: 'cover', raceTime: state.raceTime, lap: player.lap, speed: player.speed,
      apexFresh: player.lastApexAt !== undefined && state.raceTime - player.lastApexAt < 2.3,
      braveAqua: brave ? brave.aqua : 0, braveAquaPeak: brave ? brave.aquaPeak : 0,
      fallback: bestInfo,
    },
  };
}

function stageDrift(api, seed) {
  const state = api.createRace(seed, 'TIDELINE', 'BALANCED');
  api.startCountdown(state);
  runCountdown(api, state, 3);
  const hairpin = state.track.apexZones[0];
  let captured = false;
  let guard = 0;
  while (!captured && state.raceTime < 90 && guard < 6000) {
    const player = state.cars[0];
    const distToHairpin = Math.abs(sDelta(state.track, player.s, hairpin.s));
    const forceDrift = player.lap === 2 && distToHairpin < 320;
    stepWithAutopilot(api, state, { forceDrift });
    guard += 1;
    if (player.lap === 2 && player.drifting && player.driftTime > 0.42 && player.surface !== 'dry') {
      if (player.inSlipstream || player.driftTime > 1.15) captured = true;
    }
    if (player.lap > 2) break;
  }
  const player = state.cars[0];
  const camera = api.makeCamera(player.x + 40, player.y - 10, 1.18);
  return {
    state, camera,
    info: {
      shot: 'drift', raceTime: state.raceTime, lap: player.lap,
      drifting: player.drifting, driftTime: player.driftTime,
      surface: player.surface, speed: player.speed, slipstream: player.inSlipstream,
    },
  };
}

function stageFinish(api, seed) {
  const state = api.createRace(seed, 'TIDELINE', 'BALANCED');
  api.startCountdown(state);
  runCountdown(api, state, 3);
  let guard = 0;
  let afterFinish = 0;
  while (state.raceTime < 150 && guard < 10000) {
    stepWithAutopilot(api, state);
    guard += 1;
    if (state.cars[0].finished) {
      afterFinish += STEP;
      if (afterFinish > 0.45) break;
    }
  }
  const player = state.cars[0];
  const camera = api.makeCamera(player.x + 130, player.y - 40, 0.92);
  return {
    state, camera,
    info: {
      shot: 'finish', raceTime: state.raceTime, playerFinished: player.finished,
      finishTime: player.finishTime, bestLap: player.bestLap, phase: state.phase,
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
