// TIDELINE GP — rival AI: tide-aware dry line, braking zones, rubber band, brave aquaplane line.
import { CAR_SETUPS, PHYSICS, clamp } from './config.js';
import { apexZoneAt, brakeZoneFor, dryLatAt, racingLatAt, trackPointAt } from './track.js';
import { cornerSpeedFactor, effectiveGripAt } from './tide.js';
import { headingErrorTo } from './physics.js';
import { pitWindowOpen, shouldPit } from './pit.js';

export function closeFieldRubberBand(car, playerProgress) {
  const gapSeconds = (playerProgress - car.progress) / 205;
  return clamp(1 + gapSeconds * 0.03, PHYSICS.rubberMin, PHYSICS.rubberMax);
}

export function dryLineTarget(track, s, tideLevel, car) {
  const ahead = s + 170;
  if (tideLevel > 0) {
    let target = dryLatAt(track, ahead);
    if (car.brave > 0.8 && tideLevel >= 2) {
      const hairpin = track.apexZones[0];
      const toHairpin = ((hairpin.s - s) % track.length + track.length) % track.length;
      if (toHairpin < 460) {
        target = target - Math.sign(target || 1) * 92;
      }
    }
    return clamp(target, -58, 58);
  }
  return racingLatAt(track, ahead);
}

export function targetSpeedFor(car, track, tideLevel, rubber) {
  // Setup grip binds here: the limiting corner ahead is priced with the car's own
  // effective grip (dry corners favor DRY, the damp flooded band favors WET), and
  // braking force scales with the same grip the physics step applies.
  const setup = CAR_SETUPS[car.setupId];
  const gripAhead = effectiveGripAt(track, car.s + 130, car.lat, tideLevel, setup);
  let brake = PHYSICS.brakeDecel * 0.92 * (0.62 + 0.38 * clamp(gripAhead, 0.3, 1.2));
  if (car.brave > 0.8 && tideLevel >= 2) brake *= 0.52;
  else if (car.brave > 0.4) brake *= 0.9;
  const allowed = brakeZoneFor(track, car.s, brake);
  let target = allowed * cornerSpeedFactor(gripAhead) * car.skill * rubber;
  if (tideLevel > 0) {
    const zone = apexZoneAt(track, car.s + 150);
    if (zone) target *= 0.86;
  }
  if (car.brave > 0.8 && tideLevel >= 2) {
    const hairpin = track.apexZones[0];
    const toHairpin = ((hairpin.s - car.s) % track.length + track.length) % track.length;
    if (toHairpin < 340) target = Math.max(target, 308);
  }
  return target;
}

export function aiInput(car, track, tideLevel, cars, playerProgress, options = {}) {
  if ((car.stuckTime || 0) > 1.0) {
    const target = trackPointAt(track, car.s + 55, 0);
    const err = headingErrorTo(car, target.x, target.y);
    if ((car.stuckTime || 0) < 2.4 && Math.abs(err) > 1.9) {
      return { steer: clamp(-err / 0.3, -1, 1), throttle: 0, brake: 1, drift: false, boost: false, rubber: 1.05, vTarget: 0 };
    }
    return { steer: clamp(err / 0.3, -1, 1), throttle: 1, brake: 0, drift: false, boost: false, rubber: 1.05, vTarget: 220 };
  }
  const rubber = options.noRubber ? 1 : closeFieldRubberBand(car, playerProgress);
  const lookahead = 62 + Math.abs(car.speed) * 0.52;
  let latTarget = dryLineTarget(track, car.s + lookahead * 0.4, tideLevel, car);

  for (const other of cars) {
    if (other === car) continue;
    const ahead = other.progress - car.progress;
    if (ahead > 4 && ahead < 58 && Math.abs(other.lat - car.lat) < 24) {
      latTarget += car.lat <= other.lat ? -24 : 24;
    }
  }
  latTarget = clamp(latTarget, -48, 58);

  const target = trackPointAt(track, car.s + lookahead, latTarget);
  const err = headingErrorTo(car, target.x, target.y);
  const steer = clamp(err / 0.32, -1, 1);

  const vTarget = targetSpeedFor(car, track, tideLevel, rubber);
  let throttle = 0;
  let brake = 0;
  if (car.speed < vTarget - 4) throttle = 1;
  else if (car.speed > vTarget + 7) brake = clamp((car.speed - vTarget) / 60, 0.35, 1);
  else throttle = 0.45;

  const zone = apexZoneAt(track, car.s + 90);
  let drift = false;
  if (options.forceDrift) drift = Math.abs(err) > 0.05;
  else if (zone && car.speed > vTarget * 0.92 && Math.abs(err) > 0.16 && tideLevel <= 1) drift = true;

  const boost = car.boost > 0.3 && Math.abs(err) < 0.12 && car.speed > 200;
  return { steer, throttle, brake, drift, boost, rubber, vTarget };
}

export function autopilotInput(car, track, tideLevel, cars, options = {}) {
  const input = aiInput(car, track, tideLevel, cars, car.progress, { noRubber: true, forceDrift: options.forceDrift });
  input.rubber = 1;
  input.pit = pitWindowOpen(car, track, tideLevel) && shouldPit(car, track);
  return input;
}
