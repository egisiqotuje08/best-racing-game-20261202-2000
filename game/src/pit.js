// TIDELINE GP — pit strategy: lap-2 pit window before the flood, fresh tyres vs time lost.
import { clamp } from './config.js';
import { trackPointAt } from './track.js';
import { headingErrorTo } from './physics.js';

export const PIT_S = 90;
export const PIT_LAT = -84;
export const PIT_STOP_SECONDS = 1.3;
export const PIT_WINDOW_AHEAD = 300;

export function pitWindowOpen(car, track, tideLevel) {
  if (car.lap !== 2 || car.pitted || car.pitPhase || car.pitMissed) return false;
  const ahead = ((PIT_S - car.s) % track.length + track.length) % track.length;
  if (ahead >= PIT_WINDOW_AHEAD) return false;
  return track.id === 'DRY_RIDGE' ? true : tideLevel >= 1;
}

export function shouldPit(car, track) {
  if (car.pitted || car.pitPhase) return false;
  if (track.id === 'DRY_RIDGE') return car.index === 0;
  if (car.index === 0) return true;
  if (car.setupId === 'WET') return true;
  if (car.name === 'TESS') return true;
  return false;
}

export function startPitStop(car) {
  car.pitPhase = 'enter';
  car.pitTimer = 0;
  car.pitCount = (car.pitCount || 0) + 1;
}

export function stepPitStop(car, track, dt) {
  if (!car.pitPhase) return null;
  if (car.pitPhase === 'enter') {
    const toBox = ((PIT_S - car.s) % track.length + track.length) % track.length;
    const pastBox = ((car.s - PIT_S) % track.length + track.length) % track.length;
    if (pastBox > 70 && pastBox < 400) {
      car.pitPhase = null;
      car.pitMissed = true;
      car.pitCount = Math.max(0, (car.pitCount || 1) - 1);
      return null;
    }
    if (toBox < 20 || (pastBox < 62 && Math.abs(car.lat - PIT_LAT) < 42)) {
      if (Math.abs(car.speed) < 30) {
        car.pitPhase = 'stop';
        car.pitTimer = PIT_STOP_SECONDS;
        return { steer: 0, throttle: 0, brake: 1, drift: false, boost: false };
      }
      const hold = trackPointAt(track, PIT_S, PIT_LAT);
      const err = headingErrorTo(car, hold.x, hold.y);
      return { steer: clamp(err / 0.3, -1, 1), throttle: 0, brake: 1, drift: false, boost: false };
    }
    const target = trackPointAt(track, car.s + 72, PIT_LAT);
    const err = headingErrorTo(car, target.x, target.y);
    const targetSpeed = toBox > 210 ? 205 : clamp(toBox * 0.85, 28, 205);
    return {
      steer: clamp(err / 0.3, -1, 1),
      throttle: car.speed < targetSpeed - 6 ? 0.8 : 0,
      brake: car.speed > targetSpeed + 8 ? 1 : 0,
      drift: false, boost: false,
    };
  }
  if (car.pitPhase === 'stop') {
    car.pitTimer -= dt;
    if (car.pitTimer <= 0) {
      car.pitPhase = 'exit';
      car.pitted = true;
      car.freshTyres = true;
      car.tyreWear = 0;
      car.boost = 1;
    }
    return { steer: 0, throttle: 0, brake: Math.abs(car.speed) > 4 ? 1 : 0, drift: false, boost: false };
  }
  const exit = trackPointAt(track, car.s + 90, 0);
  const err = headingErrorTo(car, exit.x, exit.y);
  if (Math.abs(car.lat) < 42 && car.speed > 150) {
    car.pitPhase = null;
    return null;
  }
  return { steer: clamp(err / 0.3, -1, 1), throttle: 1, brake: 0, drift: false, boost: false };
}

export function tyreGripFactor(car) {
  return 1 - clamp(car.tyreWear || 0, 0, 1) * 0.24;
}

export function updateTyreWear(car, dt) {
  let wear = (car.tyreWear || 0) + dt * 0.006;
  if (car.drifting) wear += dt * 0.014;
  if (car.aqua > 0) wear += dt * 0.022 * car.aqua;
  if (car.scrapeTimer > 0.3) wear += 0.012;
  car.tyreWear = clamp(wear, 0, 1);
}
