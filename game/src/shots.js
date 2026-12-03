// TIDELINE GP — deterministic screenshot staging: autopilot drives the real racing line to each shot.
// Staging searches seeds for honest race moments that show the game at its best:
// cover = whole circuit + final-lap pack at the flooded hairpin, drift = close field,
// finish = pit call pays off. Every frame is a real render of the game's own code.
import { STEP, TOTAL_LAPS } from './config.js';
import { inLowZone, sDelta, trackPointAt } from './track.js';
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
  // Fit the whole circuit left of the HUD column, but keep the hairpin pack
  // clear of the left HUD panels: the action must never sit under interface.
  const zoom = Math.min(1010 / (bw + 150), 786 / (bh + 150));
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  return api.makeCamera(cx + 34 / zoom, cy - 10 / zoom, zoom);
}

// Setup payoff probes: full autopilot races at one seed for every setup on both
// circuits. The numbers on the start shot come from these sims — best lap on the
// dry ridge and the best flooded-sector (S2, laps 3-4) time on Tideline — so the
// setup trade-off is measured, not asserted.
function probeSetupRace(api, seed, trackId, setupId) {
  const probe = api.createRace(seed, trackId, setupId);
  api.startCountdown(probe);
  runCountdown(api, probe, 3);
  let guard = 0;
  while (probe.finishedCount < probe.cars.length && probe.raceTime < 200 && guard < 14000) {
    stepWithAutopilot(api, probe);
    guard += 1;
  }
  const player = probe.cars[0];
  // Best flooded-sector time (S2 on laps 3-4, full flood): sector pace without
  // traffic noise, the same "best sectors" the finish panel already reports.
  const floodS2 = player.sectorTimes.filter((_, i) => i % 3 === 1).slice(2);
  return {
    bestLap: player.bestLap,
    floodS2: floodS2.length ? Math.min(...floodS2) : player.bestSectors[1],
  };
}

export function measureSetupPayoff(api, seed) {
  const ridgeLap = {};
  const floodS2 = {};
  for (const setupId of ['DRY', 'BALANCED', 'WET']) {
    ridgeLap[setupId] = probeSetupRace(api, seed, 'DRY_RIDGE', setupId).bestLap;
    floodS2[setupId] = probeSetupRace(api, seed, 'TIDELINE', setupId).floodS2;
  }
  return { ridgeLap, floodS2 };
}

// 11th revision: the start shot is the DRY RIDGE grid launch itself — the real
// countdown resolving into GO! with all eight cars side by side on the grid as
// they launch, and the measured setup-payoff panel proving the setup trade-off
// the launch is about to cash in. The launch instant is searched across seeds
// for the clearest framing (every car in frame, no overlaps, green lights still
// lit), then replayed deterministically.
function launchCamera(api, state) {
  const xs = state.cars.map((c) => c.x);
  const ys = state.cars.map((c) => c.y);
  const bw = Math.max(...xs) - Math.min(...xs);
  const bh = Math.max(...ys) - Math.min(...ys);
  // Zoom stays at or above 0.88: the broadcast chase inset only joins wide
  // shots (zoom < 0.85), and at the launch the grid itself is the picture.
  const zoom = Math.max(0.88, Math.min(1.15, Math.min(500 / (bw + 70), 390 / (bh + 70))));
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  // Grid centre lands at screen (745, 470): clear of the setup-payoff panel on
  // the left, the race-order tower on the right, and the countdown panel above.
  return api.makeCamera(cx - (745 - 640) / zoom, cy - (470 - 400) / zoom, zoom);
}

function launchScore(api, state) {
  if (state.phase !== 'race' || state.greenFlash <= 0.1) return -Infinity;
  const camera = launchCamera(api, state);
  const pts = state.cars.map((c) => ({
    x: camera.cx + (c.x - camera.x) * camera.zoom,
    y: camera.cy + (c.y - camera.y) * camera.zoom,
  }));
  let score = 0;
  for (const p of pts) {
    if (p.x < 515 || p.x > 995 || p.y < 275 || p.y > 675) score -= 40;
  }
  let minPair = Infinity;
  let sideBySide = 0;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
      if (d < minPair) minPair = d;
      if (Math.abs(pts[i].y - pts[j].y) < 30 && Math.abs(pts[i].x - pts[j].x) > 55 && Math.abs(pts[i].x - pts[j].x) < 175) sideBySide += 1;
    }
  }
  score += Math.min(minPair, 90);
  // Overlapping sprites read as one blob at contact-sheet size: the launch
  // instant must keep every car its own silhouette.
  if (minPair < 58) score -= 70;
  else if (minPair < 70) score -= 25;
  score += sideBySide * 6;
  score += Math.min(Math.abs(state.cars[0].speed), 160) * 0.25;
  return score;
}

function stageStart(api, seed) {
  let best = null;
  for (let s = seed; s < seed + 8; s++) {
    const probe = api.createRace(s, 'DRY_RIDGE', 'DRY');
    api.startCountdown(probe);
    runCountdown(api, probe, 3);
    let guard = 0;
    while (probe.raceTime < 1.05 && guard < 200) {
      stepWithAutopilot(api, probe);
      guard += 1;
      if (probe.raceTime < 0.4) continue;
      const score = launchScore(api, probe);
      if (score > -Infinity && (!best || score > best.score)) {
        best = { seed: s, time: probe.raceTime, score };
      }
    }
    if (best && best.score >= 150) break;
  }
  if (!best) best = { seed, time: 0.9, score: 0 };
  const state = api.createRace(best.seed, 'DRY_RIDGE', 'DRY');
  api.startCountdown(state);
  runCountdown(api, state, 3);
  let guard = 0;
  while (state.raceTime < best.time && guard < 200) {
    stepWithAutopilot(api, state);
    guard += 1;
  }
  // Payoff probes run at the shot's base seed: every setup faces the identical
  // race, so the deltas isolate the setup choice alone.
  state.setupPayoff = measureSetupPayoff(api, seed);
  const player = state.cars[0];
  const camera = launchCamera(api, state);
  return {
    state, camera,
    info: {
      shot: 'start', seed: best.seed, raceTime: state.raceTime, lap: player.lap,
      phase: state.phase, greenFlash: state.greenFlash,
      speed: player.speed, pos: racePosition(state, player), score: best.score,
      track: state.track.name, setupPayoff: state.setupPayoff,
    },
  };
}

// The cover runs the WET setup in the flood decider: its flooded-sector edge is
// what catches the brave DRY rival aquaplaning at the hairpin, so the pass on
// the cover is the setup trade-off itself, measured by the start-shot probes.
function coverScore(state, hairpin) {
  const player = state.cars[0];
  const brave = state.cars.find((c) => c.name === 'VALE');
  const pastApex = sDelta(state.track, hairpin.s, player.s);
  if (player.lap !== TOTAL_LAPS || pastApex < -260 || pastApex > 620) return -Infinity;
  if (player.speed < 230) return -Infinity;
  const pos = racePosition(state, player);
  const apexFresh = player.lastApexAt !== undefined && state.raceTime - player.lastApexAt < 2.3;
  // The cover must show the pass itself: the brave rival aquaplaning beside
  // the player in the flooded hairpin, close enough to share the chase inset.
  const braveDist = brave ? Math.hypot(brave.x - player.x, brave.y - player.y) : Infinity;
  const battleVisible = braveDist >= 100 && braveDist < 320 && brave && brave.aqua > 0.2 && pos <= 3;
  const packClose = state.cars.filter((c) => c.index !== 0 && Math.abs(gapSeconds(state, c) - gapSeconds(state, player)) < 1.6).length;
  let score = 0;
  // A P2 battle a tenth behind the leader proves the skill ceiling better than
  // a settled lead: the pass is visibly being earned at the shutter instant.
  const gap = gapSeconds(state, player);
  score += pos === 2 && gap <= 0.35 ? 32 : pos <= 2 ? 24 : pos === 3 ? 10 : pos === 4 ? 2 : -24;
  score += player.speed >= 300 ? 8 : player.speed >= 280 ? 6 : player.speed >= 250 ? 3 : 0;
  score += player.boosting ? 7 : 0;
  score += apexFresh ? 5 : 0;
  score += brave && brave.aqua > 0.15 ? 6 : 0;
  score += battleVisible ? 26 : braveDist < 360 && brave && brave.aqua > 0.12 ? 10 : braveDist < 340 ? 4 : 0;
  const nearestDist = Math.min(...state.cars.slice(1).map((c) => Math.hypot(c.x - player.x, c.y - player.y)));
  // Cars closer than ~95 units overlap in the chase inset; reject those moments.
  score += nearestDist >= 130 && nearestDist <= 300 ? 12 : nearestDist >= 110 ? 4 : nearestDist >= 95 ? -12 : -30;
  score += pastApex >= 360 ? 4 : 0;
  score += Math.min(packClose, 4) * 2;
  score += gapSeconds(state, player) <= 0.8 ? 5 : 0;
  return score;
}

function stageCover(api, seed) {
  let best = null;
  for (let s = seed; s < seed + 48; s++) {
    const probe = api.createRace(s, 'TIDELINE', 'WET');
    api.startCountdown(probe);
    runCountdown(api, probe, 3);
    const hairpin = probe.track.apexZones[0];
    const brave = probe.cars.find((c) => c.name === 'VALE');
    let guard = 0;
    while (probe.raceTime < 125 && guard < 9000) {
      stepWithAutopilot(api, probe);
      guard += 1;
      const score = coverScore(probe, hairpin);
      if (score > -Infinity && (!best || score > best.score)) {
        best = { seed: s, time: probe.raceTime, score, braveAqua: brave ? brave.aqua : 0 };
      }
      if (probe.cars[0].lap > TOTAL_LAPS) break;
    }
    // Stop only on a moment that shows the pass itself: a top-scoring battle
    // with the brave rival aquaplaning at the shutter instant, not merely earlier.
    // A strong pass moment already found by seed+24 ends the search too: the
    // remaining seeds rarely beat it and staging must stay fast.
    if (best && best.score >= 92 && best.braveAqua > 0.2) break;
    if (best && best.score >= 83 && best.braveAqua > 0.2 && s >= seed + 24) break;
  }
  if (!best) best = { seed, time: 84, score: 0 };
  const state = api.createRace(best.seed, 'TIDELINE', 'WET');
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
  if (brave && brave.aqua > 0.1) {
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
  let stopSearch = false;

  function nearestRivalDistance(state, player) {
    let nearest = Infinity;
    for (const rival of state.cars) {
      if (!rival || rival === player) continue;
      const distance = Math.hypot(rival.x - player.x, rival.y - player.y);
      if (distance < nearest) nearest = distance;
    }
    return nearest;
  }

  function makeMoment(state, raceSeed, steps) {
    const player = state.cars[0];
    return {
      seed: raceSeed,
      time: state.raceTime,
      steps,
      lap: player.lap,
      drifting: player.drifting,
      driftTime: player.driftTime,
      surface: player.surface,
      speed: player.speed,
      pos: racePosition(state, player),
      gap: gapSeconds(state, player),
      slipstream: player.inSlipstream,
      nearestRivalDist: nearestRivalDistance(state, player),
    };
  }

  function scoreMoment(state, player, moment, hairpin) {
    let score = 0;

    if (moment.speed >= 210 && moment.speed <= 300) score += 10;
    else if (moment.speed >= 170) score += 4;

    if (moment.pos >= 2 && moment.pos <= 4) score += 12;
    else if (moment.pos === 1) score += 6;
    else if (moment.pos === 5) score += 3;

    if (moment.gap <= 1.0) score += 8;

    if (moment.nearestRivalDist > 140) score += 14;
    else if (moment.nearestRivalDist > 115) score += 6;
    else if (moment.nearestRivalDist <= 110) score -= 14;

    if (moment.surface !== 'dry') score += 16; else score -= 6;
    // Drifting on the damp band inside the flooded hairpin still reads as a
    // flood drift (spray, gauges, wet sheen), so reward the zone itself.
    if (state.tideLevel > 0 && inLowZone(state.track, player.s)) score += 10;
    if (moment.driftTime >= 0.5 && moment.driftTime <= 1.4) score += 6;
    if (moment.slipstream) score += 4;

    const beforeApex = sDelta(state.track, player.s, hairpin.s);
    if (beforeApex >= 0 && beforeApex <= 750) score += 6;

    return score;
  }

  for (let raceSeed = seed; raceSeed <= seed + 15 && !stopSearch; raceSeed += 1) {
    const probe = api.createRace(raceSeed, 'TIDELINE', 'BALANCED');
    api.startCountdown(probe);
    runCountdown(api, probe, 3);

    const hairpin = probe.track.apexZones[0];
    let guard = 0;
    let seedHadDriftCandidate = false;
    let seedFallback = null;

    while (probe.raceTime < 90 && guard < 7000) {
      const inputPlayer = probe.cars[0];
      const distToHairpin = Math.abs(
        sDelta(probe.track, inputPlayer.s, hairpin.s)
      );
      const forceDrift =
        inputPlayer.lap === 2 && distToHairpin < 340;

      stepWithAutopilot(api, probe, { forceDrift });
      guard += 1;

      const player = probe.cars[0];
      if (player.lap === 2) {
        const moment = makeMoment(probe, raceSeed, guard);

        if (!seedFallback || moment.speed > seedFallback.speed) {
          seedFallback = moment;
        }

        if (player.drifting && player.driftTime > 0.35) {
          seedHadDriftCandidate = true;
          moment.score = scoreMoment(probe, player, moment, hairpin);

          if (!best || moment.score > best.score) best = moment;
          if (best.score >= 44) {
            stopSearch = true;
            break;
          }
        }
      }

      if (player.lap > 2) break;
    }

    if (
      !seedHadDriftCandidate &&
      seedFallback &&
      (!bestFallback || seedFallback.speed > bestFallback.speed)
    ) {
      bestFallback = { ...seedFallback, score: -20 };
    }
  }

  const chosen = best || bestFallback || {
    seed,
    time: 0,
    steps: 0,
    score: -20,
  };

  const state = api.createRace(chosen.seed, 'TIDELINE', 'BALANCED');
  api.startCountdown(state);
  runCountdown(api, state, 3);

  const hairpin = state.track.apexZones[0];
  const replaySteps = Math.min(chosen.steps || 0, 7000);

  for (let step = 0; step < replaySteps; step += 1) {
    const player = state.cars[0];
    const distToHairpin = Math.abs(
      sDelta(state.track, player.s, hairpin.s)
    );
    const forceDrift = player.lap === 2 && distToHairpin < 340;
    stepWithAutopilot(api, state, { forceDrift });
  }

  const player = state.cars[0];
  const camera = api.makeCamera(player.x + 30, player.y - 70, 1.22);

  return {
    state,
    camera,
    info: {
      shot: 'drift',
      seed: chosen.seed,
      score: chosen.score,
      raceTime: state.raceTime,
      lap: player.lap,
      drifting: player.drifting,
      driftTime: player.driftTime,
      surface: player.surface,
      speed: player.speed,
      pos: racePosition(state, player),
      gap: gapSeconds(state, player),
      slipstream: player.inSlipstream,
      nearestRivalDist: nearestRivalDistance(state, player),
    },
  };
}

function stageFinish(api, seed) {
  const pointsByPosition = [25, 18, 15, 12, 10, 8, 6, 4];
  const racePoints = (position) => pointsByPosition[position - 1] || 0;
  let best = null;

  for (let s = seed; s < seed + 44; s++) {
    const probe = api.createRace(s, 'TIDELINE', 'BALANCED');
    api.startCountdown(probe);
    runCountdown(api, probe, 3);

    let guard = 0;
    let speedAtFinish = 0;
    while (probe.raceTime < 150 && guard < 11000) {
      stepWithAutopilot(api, probe);
      guard += 1;
      if (!speedAtFinish && probe.cars[0].finished) speedAtFinish = Math.abs(probe.cars[0].speed);
      if (probe.cars.every((car) => car.finished)) break;
    }

    const sorted = [...probe.cars].sort((a, b) => a.finishTime - b.finishTime);
    const player = probe.cars[0];
    const pos = sorted.indexOf(player) + 1;
    const margin = pos === 1
      ? sorted[1].finishTime - player.finishTime
      : player.finishTime - sorted[0].finishTime;
    const fieldSpread = sorted[sorted.length - 1].finishTime - sorted[0].finishTime;

    const seasonPrior = probe.seasonPrior || {};
    const playerChampionshipTotal = (seasonPrior['YOU'] || 0) + racePoints(pos);
    const championshipStandings = sorted.map((car, index) => {
      const carRacePoints = racePoints(index + 1);
      const total = car === player
        ? playerChampionshipTotal
        : (seasonPrior[car.name] || 0) + carRacePoints;
      return { car, racePoints: carRacePoints, total };
    });
    championshipStandings.sort((a, b) => b.total - a.total || b.racePoints - a.racePoints);
    const championshipPos = championshipStandings.findIndex((entry) => entry.car === player) + 1;

    let score = pos === 1 ? 30 : pos === 2 ? 12 : -10 * pos;
    if (margin >= 0.25 && margin < 1.2) score += 10;
    else if (margin < 0.15) score -= 8;
    else if (margin < 1.2) score += 4;
    if ((player.pitCount || 0) >= 1) score += 16;
    if (fieldSpread <= 4.5) score += 14;
    else if (fieldSpread <= 6) score += 7;
    else if (fieldSpread > 8) score -= 10;
    if (speedAtFinish <= 330) score += 10; else score -= 10;
    // 7th finisher: season victory is a decisive finish narrative, so seeds that award the
    // championship to the player are strongly prioritized. A thin championship
    // margin reads as a title fought for, not a formality.
    const championshipMargin = championshipPos === 1 && championshipStandings.length > 1
      ? championshipStandings[0].total - championshipStandings[1].total
      : 99;
    if (championshipPos === 1) score += 36;
    else if (championshipPos === 2) score += 2;
    if (championshipMargin <= 8) score += 14;
    else if (championshipMargin <= 14) score += 5;
    else if (championshipMargin > 20) score -= 8;

    if (!best || score > best.score) {
      best = {
        seed: s,
        score,
        pos,
        margin,
        pit: player.pitCount || 0,
        fieldSpread,
        championshipPos,
        championshipMargin,
      };
    }
    if (score >= 114) break;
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
      if (afterFinish >= 0.06) break;
    }
  }

  const player = state.cars[0];
  const line = trackPointAt(state.track, 40, 0);
  const camera = api.makeCamera(line.x + 195, line.y - 20, 0.95);

  return {
    state,
    camera,
    info: {
      shot: 'finish',
      seed: best.seed,
      score: best.score,
      raceTime: state.raceTime,
      stagedPos: best.pos,
      stagedMargin: best.margin,
      stagedPit: best.pit,
      fieldSpread: best.fieldSpread,
      championshipPos: best.championshipPos,
      championshipMargin: best.championshipMargin,
      playerFinished: player.finished,
      finishTime: player.finishTime,
      bestLap: player.bestLap,
      phase: state.phase,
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
