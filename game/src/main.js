// TIDELINE GP — race loop: title, countdown, 4-lap race vs 7 rivals, laps, sectors, pit, championship finish.
import { CAR_SETUPS, PHYSICS, RACERS, STEP, TOTAL_LAPS, VIEW, WALL_LAT, clamp, createSeededRandom } from './config.js';
import { apexZoneAt, buildTrack, dryLatAt, locateOnTrack, sDelta, sectorIndexAt, trackPointAt, wrapS } from './track.js';
import { aquaplaneCheck, effectiveGripAt, isOnDryLine, surfaceAt, tideLevelForLap } from './tide.js';
import { applyWallScrape, createCarState, slipstreamBoost, stepCar } from './physics.js';
import { aiInput, autopilotInput } from './ai.js';
import { createInput, pointInRect } from './input.js';
import { drawSpeedLines, drawWorld, makeCamera } from './render.js';
import { TITLE_BUTTONS, drawCountdown, drawFinish, drawHud, drawTitle } from './hud.js';
import { addFloat, addSkid, createFx, drawFloats, drawFx, spawnSmoke, spawnSparks, spawnSpray, updateFx } from './fx.js';
import { createAudio } from './audio.js';
import { pitWindowOpen, shouldPit, startPitStop, stepPitStop, tyreGripFactor, updateTyreWear } from './pit.js';
import { stageShot } from './shots.js';
import { drawChaseInset } from './chasecam.js';
import { priorRoundPoints } from './championship.js';

const CHECKPOINTS = [0.25, 0.5, 0.75, 1.0];

export function createRace(seed, trackId, setupId) {
  const random = createSeededRandom(seed);
  const track = buildTrack(trackId);
  const cars = RACERS.map((racer, i) => {
    const car = createCarState(racer, i);
    if (i === 0) car.setupId = setupId;
    car.skill = racer.skill * (0.995 + random() * 0.01);
    return car;
  });
  const state = {
    seed, trackId, setupId, track, cars,
    phase: 'title',
    time: 0, raceTime: 0, countdownT: 0, greenFlash: 0,
    tideLevel: 0,
    fx: createFx(random),
    random,
    lastSectorDelta: null,
    events: [],
    falseStart: false,
    camera: makeCamera(700, 520, 0.8),
    shotName: null,
    finishedCount: 0,
    seasonPrior: priorRoundPoints(seed, RACERS),
  };
  placeGrid(state);
  return state;
}

function placeGrid(state) {
  const { track, cars } = state;
  const order = [1, 2, 0, 3, 4, 5, 6, 7];
  order.forEach((carIndex, slot) => {
    const car = cars[carIndex];
    const row = Math.floor(slot / 2);
    const lat = slot % 2 === 0 ? -33 : 33;
    const s = -80 - row * 155 - (slot % 2 === 1 ? 42 : 0);
    const p = trackPointAt(track, s, lat);
    car.x = p.x; car.y = p.y;
    car.angle = Math.atan2(p.ty, p.tx);
    car.vx = 0; car.vy = 0; car.speed = 0;
    car.s = wrapS(track, s);
    car.lat = lat;
    car.progress = s;
    car.lap = 1;
    car.nextCheckpoint = 0;
    car.lapStart = 0;
    car.sectorStart = 0;
    car.sectorIndex = 0;
    car.finished = false;
    car.finishTime = Infinity;
    car.holdTimer = 0;
  });
}

export function startCountdown(state) {
  state.phase = 'countdown';
  state.countdownT = 0;
  state.raceTime = 0;
  state.falseStart = false;
  placeGrid(state);
}

function updateLapLogic(state, car, prevS) {
  const { track } = state;
  const L = track.length;
  const ds = sDelta(track, prevS, car.s);
  if (ds > -15 && ds < 15) car.progress += ds;

  const lapBase = (car.lap - 1) * L;
  while (car.nextCheckpoint < CHECKPOINTS.length && car.progress >= lapBase + CHECKPOINTS[car.nextCheckpoint] * L) {
    car.nextCheckpoint += 1;
  }

  const sector = sectorIndexAt(track, car.s);
  if (sector !== car.sectorIndex && state.phase === 'race' && car.progress > 0) {
    const sectorTime = state.raceTime - car.sectorStart;
    const doneSector = car.sectorIndex;
    car.sectorTimes.push(sectorTime);
    const prevBest = car.bestSectors[doneSector];
    const pb = sectorTime < prevBest;
    if (pb) car.bestSectors[doneSector] = sectorTime;
    if (car.index === 0) {
      state.lastSectorDelta = {
        sector: doneSector,
        delta: Number.isFinite(prevBest) ? sectorTime - prevBest : 0,
        pb,
        at: state.raceTime,
      };
    }
    car.sectorIndex = sector;
    car.sectorStart = state.raceTime;
  }

  if (car.nextCheckpoint >= CHECKPOINTS.length) {
    const lapTime = state.raceTime - car.lapStart;
    if (lapTime > 8) {
      car.lapTimes.push(lapTime);
      if (lapTime < car.bestLap) car.bestLap = lapTime;
    }
    car.lap += 1;
    car.lapStart = state.raceTime;
    car.sectorStart = state.raceTime;
    car.sectorIndex = 0;
    car.nextCheckpoint = 0;
    if (car.lap > TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = state.raceTime;
      state.finishedCount += 1;
      state.events.push({ type: 'finish', car: car.name, at: state.raceTime });
      if (car.index === 0) state.phase = 'finish';
    }
  }
}

function brakeEarlyApexReward(state, car) {
  const zone = apexZoneAt(state.track, car.s);
  if (!zone || car.finished) return;
  const key = zone.name + ':' + car.lap;
  if (car.apexCooldowns[key]) return;
  const onLine = isOnDryLine(state.track, car.s, car.lat);
  const countsAsApex = state.trackId === 'DRY_RIDGE' ? true : (state.tideLevel > 0 && zone.name !== 'FAST SWEEPER');
  if (onLine && car.speed > 110 && car.surface === 'dry') {
    car.apexCooldowns[key] = true;
    if (!countsAsApex) {
      car.boost = clamp(car.boost + 0.12, 0, 1);
      return;
    }
    car.apexHits += 1;
    car.boost = clamp(car.boost + PHYSICS.apexBoost, 0, 1);
    car.lastApexAt = state.raceTime;
    addFloat(state.fx, car, 'APEX +BOOST', '#facc15');
    state.events.push({ type: 'apex', car: car.name, zone: zone.name, at: state.raceTime });
  }
}

function emitCarFx(state, car, prevX, prevY) {
  const rearX = car.x - Math.cos(car.angle) * 16;
  const rearY = car.y - Math.sin(car.angle) * 16;
  if (car.drifting) {
    if (car.surface === 'dry') spawnSmoke(state.fx, rearX, rearY, car.vx, car.vy, 2);
    else spawnSpray(state.fx, rearX, rearY, car.vx, car.vy, 4, 1);
    addSkid(state.fx, prevX, prevY, rearX, rearY, car.surface !== 'dry');
  }
  if (car.surface === 'wet' && Math.abs(car.speed) > 170) {
    spawnSpray(state.fx, rearX, rearY, car.vx, car.vy, 2, 0.8);
  }
  if (car.aqua > 0) {
    spawnSpray(state.fx, car.x, car.y, car.vx, car.vy, 5, 1.4);
    addFloat(state.fx, car, 'AQUAPLANE', '#7dd3fc');
  }
  if (car.scrapeTimer > 0.3) {
    spawnSparks(state.fx, car.x, car.y, 3);
  }
  if (car.inSlipstream && car.index === 0 && car.speed > 200) {
    addFloat(state.fx, car, 'SLIPSTREAM', '#7dd3fc');
  }
}

export function stepRace(state, playerInput, dt = STEP) {
  state.time += dt;

  if (state.phase === 'countdown') {
    state.countdownT += dt;
    const player = state.cars[0];
    if (playerInput.throttle > 0 && state.countdownT < 3) {
      state.falseStart = true;
      player.holdTimer = 1;
    }
    if (state.countdownT >= 3) {
      state.phase = 'race';
      state.greenFlash = 1.2;
      state.raceTime = 0;
      for (const car of state.cars) { car.lapStart = 0; car.sectorStart = 0; }
      state.events.push({ type: 'green', at: 0 });
    }
    updateFx(state.fx, dt);
    return;
  }

  if (state.phase !== 'race' && state.phase !== 'finish') {
    updateFx(state.fx, dt);
    return;
  }

  state.raceTime += dt;
  state.greenFlash = Math.max(0, state.greenFlash - dt);
  const player = state.cars[0];
  state.tideLevel = tideLevelForLap(Math.min(player.lap, TOTAL_LAPS), state.trackId);

  const inputs = state.cars.map((car) => {
    if (car.index === 0) {
      if (playerInput.pit && pitWindowOpen(car, state.track, state.tideLevel)) startPitStop(car);
      return playerInput;
    }
    if (pitWindowOpen(car, state.track, state.tideLevel) && shouldPit(car, state.track)) startPitStop(car);
    return aiInput(car, state.track, state.tideLevel, state.cars, player.progress);
  });
  state.pitPrompt = pitWindowOpen(player, state.track, state.tideLevel);

  state.cars.forEach((car, i) => {
    const prevS = car.s;
    const prevX = car.x;
    const prevY = car.y;
    const setup = CAR_SETUPS[car.setupId];
    const surface = surfaceAt(state.track, car.s, car.lat, state.tideLevel);
    let grip = effectiveGripAt(state.track, car.s, car.lat, state.tideLevel, setup) * tyreGripFactor(car);
    if (car.freshTyres && (surface === 'wet' || surface === 'deep')) grip *= 1.2;
    const aqua = aquaplaneCheck(car, surface);
    const slip = slipstreamBoost(state.cars, car);
    const rubber = inputs[i].rubber ?? 1;
    const dryLat = dryLatAt(state.track, car.s);
    const pitInput = stepPitStop(car, state.track, dt);
    stepCar(car, pitInput || inputs[i], { setup, surface, grip, aqua, slipstream: slip, rubber, dryLat }, dt);
    updateTyreWear(car, dt);

    const located = locateOnTrack(state.track, car.x, car.y, prevS);
    car.s = located.s;
    car.lat = located.lat;
    if (Math.abs(car.lat) > WALL_LAT) {
      const sign = Math.sign(car.lat);
      const clamped = trackPointAt(state.track, car.s, sign * WALL_LAT);
      car.x = clamped.x;
      car.y = clamped.y;
      applyWallScrape(car, sign * WALL_LAT, clamped.nx * sign, clamped.ny * sign);
      const reloc = locateOnTrack(state.track, car.x, car.y, car.s);
      car.s = reloc.s;
      car.lat = reloc.lat;
    }

    if (!car.finished) updateLapLogic(state, car, prevS);
    else {
      const ds = sDelta(state.track, prevS, car.s);
      if (ds > -15 && ds < 15) car.progress += ds;
    }
    if (Math.abs(car.speed) < 25 && car.progress > 0) car.stuckTime = (car.stuckTime || 0) + dt;
    else car.stuckTime = 0;
    brakeEarlyApexReward(state, car);
    emitCarFx(state, car, prevX, prevY);
  });

  updateFx(state.fx, dt);
  if (state.lastSectorDelta && state.raceTime - state.lastSectorDelta.at > 6) {
    state.lastSectorDelta = null;
  }
}

export function runAutopilotSim(seed, trackId, setupId, maxSeconds = 180) {
  const state = createRace(seed, trackId, setupId);
  startCountdown(state);
  const idle = { steer: 0, throttle: 0, brake: 0, drift: false, boost: false };
  while (state.phase === 'countdown') stepRace(state, idle);
  let guard = 0;
  while (state.finishedCount < state.cars.length && state.raceTime < maxSeconds && guard < maxSeconds * 70) {
    const input = autopilotInput(state.cars[0], state.track, state.tideLevel, state.cars);
    stepRace(state, input);
    guard += 1;
  }
  const times = state.cars.map((c) => c.finishTime);
  const finished = times.filter(Number.isFinite);
  const gap = finished.length ? Math.max(...finished) - Math.min(...finished) : Infinity;
  return {
    state,
    finishTimes: state.cars.map((c) => ({ name: c.name, time: c.finishTime, bestLap: c.bestLap, apex: c.apexHits, aquaPeak: c.aquaPeak, pit: c.pitCount || 0 })),
    gapP1P6: gap,
    playerBestLap: state.cars[0].bestLap,
    playerApex: state.cars[0].apexHits,
    braveAquaPeak: Math.max(...state.cars.map((c) => c.aquaPeak)),
    allFinished: state.finishedCount === state.cars.length,
    raceTime: state.raceTime,
  };
}

function updateCamera(state, shotCamera) {
  if (shotCamera) {
    state.camera = shotCamera;
    return;
  }
  const player = state.cars[0];
  let tx = player.x + Math.cos(player.angle) * 60;
  let ty = player.y + Math.sin(player.angle) * 60;
  let zoom = 1.12;
  if (state.phase === 'title') {
    const b = state.track.bounds;
    tx = (b.minX + b.maxX) / 2;
    ty = (b.minY + b.maxY) / 2;
    zoom = Math.min(VIEW.width / (b.maxX - b.minX + 260), VIEW.height / (b.maxY - b.minY + 260));
  }
  if (player.boosting) zoom *= 0.94;
  state.camera.x += (tx - state.camera.x) * 0.12;
  state.camera.y += (ty - state.camera.y) * 0.12;
  state.camera.zoom += (zoom - state.camera.zoom) * 0.08;
  state.camera.cx = VIEW.width / 2;
  state.camera.cy = VIEW.height / 2;
}

function render(ctx, state) {
  drawWorld(ctx, state, state.camera);
  drawFx(ctx, state.fx, state.camera);
  drawSpeedLines(ctx, state, state.camera);
  drawFloats(ctx, state.fx, state.camera);
  drawChaseInset(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  else {
    drawHud(ctx, state);
    if (state.phase === 'countdown' || state.greenFlash > 0) drawCountdown(ctx, state);
    if (state.phase === 'finish') drawFinish(ctx, state);
  }
}

function boot() {
  const canvas = document.getElementById('game');
  const status = document.getElementById('status');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const simMode = params.get('sim');
  const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
  const seed = Number.isInteger(seedParam) ? seedParam : 1;
  const input = createInput(canvas);
  const audio = createAudio();
  let state = createRace(seed, 'TIDELINE', 'BALANCED');
  let shotCamera = null;
  let lastCountdownSecond = -1;
  let crowdPlayed = false;

  const api = { createRace, startCountdown, stepRace, runAutopilotSim, makeCamera };

  if (simMode) {
    const main = runAutopilotSim(seed, 'TIDELINE', 'BALANCED');
    const ridge = runAutopilotSim(seed, 'DRY_RIDGE', 'BALANCED');
    window.__simResult = {
      tideline: {
        finishTimes: main.finishTimes, gapP1P6: main.gapP1P6,
        playerBestLap: main.playerBestLap, playerApex: main.playerApex,
        braveAquaPeak: main.braveAquaPeak, allFinished: main.allFinished,
      },
      dryRidge: {
        finishTimes: ridge.finishTimes, gapP1P6: ridge.gapP1P6,
        playerBestLap: ridge.playerBestLap, allFinished: ridge.allFinished,
      },
    };
    state = main.state;
    state.phase = 'finish';
    updateCamera(state, makeCamera(700, 520, 0.75));
    render(ctx, state);
    window.__shotReady = true;
    if (status) status.textContent = 'TIDELINE GP sim complete';
    return;
  }

  if (shot) {
    const staged = stageShot(api, shot, seed);
    state = staged.state;
    shotCamera = staged.camera;
    state.camera = shotCamera;
    render(ctx, state);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      render(ctx, state);
      window.__shotReady = true;
      window.__shotInfo = staged.info;
    }));
    if (status) status.textContent = 'TIDELINE GP ' + shot;
    return;
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += elapsed;

    const click = input.consumeClick();
    if (click && state.phase === 'title') {
      audio.unlock();
      for (const btn of TITLE_BUTTONS.setups) {
        if (pointInRect(click.x, click.y, btn)) {
          state.setupId = btn.id;
          state.cars[0].setupId = btn.id;
        }
      }
      for (const btn of TITLE_BUTTONS.tracks) {
        if (pointInRect(click.x, click.y, btn)) {
          state = createRace(seed, btn.id, state.setupId);
        }
      }
      if (pointInRect(click.x, click.y, TITLE_BUTTONS.start)) startCountdown(state);
    }
    if (input.consumePressed('Enter')) {
      audio.unlock();
      if (state.phase === 'title') startCountdown(state);
    }
    if (input.consumePressed('KeyR')) {
      if (state.phase === 'race' || state.phase === 'finish' || state.phase === 'countdown') {
        state = createRace(seed, state.trackId, state.setupId);
        crowdPlayed = false;
      }
    }
    if (input.consumePressed('ArrowLeft') || input.consumePressed('KeyA')) {
      if (state.phase === 'title') {
        const order = ['WET', 'BALANCED', 'DRY'];
        const i = order.indexOf(state.setupId);
        state.setupId = order[(i + order.length - 1) % order.length];
        state.cars[0].setupId = state.setupId;
      }
    }
    if (input.consumePressed('ArrowRight') || input.consumePressed('KeyD')) {
      if (state.phase === 'title') {
        const order = ['WET', 'BALANCED', 'DRY'];
        const i = order.indexOf(state.setupId);
        state.setupId = order[(i + 1) % order.length];
        state.cars[0].setupId = state.setupId;
      }
    }

    while (acc >= STEP) {
      const drive = state.phase === 'countdown' && input.throttleHeld()
        ? { ...input.drive(), throttle: 1 }
        : input.drive();
      stepRace(state, drive, STEP);
      acc -= STEP;
    }
    input.clearFrame();

    if (state.phase === 'countdown') {
      const sec = Math.floor(state.countdownT);
      if (sec !== lastCountdownSecond) {
        lastCountdownSecond = sec;
        audio.countdownBeep(false);
      }
    }
    if (state.greenFlash > 1.1 && lastCountdownSecond !== 99) {
      lastCountdownSecond = 99;
      audio.countdownBeep(true);
    }
    if (state.phase === 'finish' && !crowdPlayed) {
      crowdPlayed = true;
      audio.crowd();
    }
    audio.update(state.cars[0], state.phase === 'race');

    updateCamera(state, shotCamera);
    render(ctx, state);
    window.__state = {
      phase: state.phase,
      raceTime: state.raceTime,
      playerProgress: state.cars[0].progress,
      playerLap: state.cars[0].lap,
      playerSpeed: state.cars[0].speed,
    };
    if (status) {
      status.textContent = state.phase === 'title'
        ? 'TIDELINE GP title: choose setup and track, Enter to start'
        : `TIDELINE GP lap ${Math.min(state.cars[0].lap, TOTAL_LAPS)} of ${TOTAL_LAPS}`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') boot();
