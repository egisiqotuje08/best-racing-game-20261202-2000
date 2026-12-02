// TIDELINE GP — arcade car physics: accel, brake, steer, drift, boost, scrape, aquaplane slide.
import { PHYSICS, clamp, wrapAngle } from './config.js';

export function createCarState(racer, index) {
  return {
    index,
    name: racer.name,
    color: racer.color,
    dark: racer.dark,
    silhouette: racer.silhouette,
    setupId: racer.setup,
    skill: racer.skill,
    brave: racer.brave,
    x: 0, y: 0, vx: 0, vy: 0, angle: 0,
    speed: 0,
    s: 0, lat: 0, progress: 0, lap: 1, nextCheckpoint: 0,
    lapStart: 0, sectorStart: 0, sectorIndex: 0,
    lapTimes: [], sectorTimes: [], bestLap: Infinity, bestSectors: [Infinity, Infinity, Infinity],
    boost: 0.25, boosting: false, drifting: false, driftTime: 0,
    surface: 'dry', grip: 1, aqua: 0, aquaPeak: 0, inSlipstream: false,
    apexHits: 0, apexCooldowns: {}, labelCd: 0,
    scrapeTimer: 0, finished: false, finishTime: Infinity, holdTimer: 0,
    steerVisual: 0, wheelSpin: 0,
    pitted: false, pitPhase: null, pitTimer: 0, pitCount: 0, tyreWear: 0, freshTyres: false,
  };
}

export function turnRateFor(speed, grip, drifting) {
  const base = 2.45 * (145 / (145 + Math.abs(speed) * 0.55));
  const gripMul = 0.55 + 0.45 * clamp(grip, 0.3, 1.2);
  const driftMul = drifting ? 1.55 : 1;
  const lowSpeed = clamp(Math.abs(speed) / 90, 0.25, 1);
  return base * gripMul * driftMul * lowSpeed;
}

export function stepCar(car, input, env, dt) {
  const setup = env.setup;
  const grip = env.grip;
  car.surface = env.surface;
  car.grip = grip;
  car.aqua = env.aqua;
  car.inSlipstream = env.slipstream > 1;

  if (car.holdTimer > 0) {
    car.holdTimer = Math.max(0, car.holdTimer - dt);
    car.vx *= Math.exp(-6 * dt);
    car.vy *= Math.exp(-6 * dt);
    car.speed = Math.hypot(car.vx, car.vy);
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    return;
  }

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let vf = car.vx * fx + car.vy * fy;
  let vl = -car.vx * fy + car.vy * fx;

  const wantDrift = input.drift && Math.abs(vf) > 130 && Math.abs(input.steer) > 0.25;
  car.drifting = wantDrift;
  if (car.drifting) {
    car.driftTime += dt;
    const gain = env.surface === 'dry' ? PHYSICS.driftBoostDry : PHYSICS.driftBoostWet;
    car.boost = clamp(car.boost + gain * dt, 0, 1);
  } else {
    car.driftTime = 0;
  }

  let steerAuthority = 1;
  if (car.aqua > 0) steerAuthority = 1 - 0.72 * car.aqua;
  if (env.surface === 'gravel') steerAuthority *= 0.72;
  const rate = turnRateFor(vf, grip, car.drifting) * steerAuthority;
  car.angle += input.steer * rate * dt * (vf < 0 ? -1 : 1);
  car.steerVisual = input.steer;

  let top = PHYSICS.topSpeed * setup.topMul * env.rubber * env.slipstream;
  if (env.surface === 'gravel') top = Math.min(top, PHYSICS.gravelTop);
  if (env.surface === 'deep') top *= 0.78;
  else if (env.surface === 'wet') top *= 0.94;

  car.boosting = false;
  if (input.boost && car.boost > 0.02 && vf > 40) {
    car.boosting = true;
    car.boost = clamp(car.boost - PHYSICS.boostDrain * dt, 0, 1);
    top += PHYSICS.boostTopBonus;
    vf += PHYSICS.boostAccel * dt;
  }

  if (input.throttle > 0) {
    const taper = clamp(1 - vf / Math.max(60, top), 0, 1);
    vf += PHYSICS.engineAccel * (0.35 + 0.65 * taper) * input.throttle * dt * env.slipstream;
  }
  if (input.brake > 0) {
    if (vf > 8) vf -= PHYSICS.brakeDecel * input.brake * dt * (0.55 + 0.45 * clamp(grip, 0.3, 1));
    else vf = Math.max(-PHYSICS.reverseTop, vf - 90 * input.brake * dt);
  }

  vf -= vf * 0.22 * dt;
  if (env.surface === 'gravel') vf -= Math.sign(vf) * PHYSICS.gravelDrag * dt;
  if (car.aqua > 0) vf -= vf * 0.7 * car.aqua * dt;
  if (car.drifting) vf -= vf * 0.35 * dt;
  vf = clamp(vf, -PHYSICS.reverseTop, top + 60);

  const lateralGripRate = car.drifting ? 1.5 : (car.aqua > 0 ? 1.1 : 7.5 * clamp(grip, 0.3, 1.15));
  vl *= Math.exp(-lateralGripRate * dt);
  if (car.aqua > 0) {
    vl += Math.sign(car.lat - env.dryLat || 1) * 58 * car.aqua * dt;
  }

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  car.vx = nfx * vf - nfy * vl;
  car.vy = nfy * vf + nfx * vl;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = vf;
  car.wheelSpin += vf * dt * 0.06;
  car.labelCd = Math.max(0, car.labelCd - dt);
  car.scrapeTimer = Math.max(0, car.scrapeTimer - dt);
}

export function slipstreamBoost(cars, car) {
  let factor = 1;
  for (const other of cars) {
    if (other === car || other.finished) continue;
    const ahead = other.progress - car.progress;
    if (ahead > 12 && ahead < PHYSICS.slipstreamRange && Math.abs(other.lat - car.lat) < PHYSICS.slipstreamLat && car.speed > 140) {
      factor = PHYSICS.slipstreamMul;
      break;
    }
  }
  return factor;
}

export function applyWallScrape(car, wallLat, nx = 0, ny = 0) {
  car.scrapeTimer = 0.35;
  const outward = car.vx * nx + car.vy * ny;
  if (outward > 0) {
    car.vx -= nx * outward * 1.25;
    car.vy -= ny * outward * 1.25;
  }
  car.speed *= 0.84;
  car.vx *= 0.9;
  car.vy *= 0.9;
  car.boost = clamp(car.boost - 0.08, 0, 1);
  car.lat = wallLat;
}

export function headingErrorTo(car, tx, ty) {
  return wrapAngle(Math.atan2(ty - car.y, tx - car.x) - car.angle);
}
