// TIDELINE GP — tide state: which lap floods which low zone, surface grip, aquaplane risk.
import { AQUAPLANE_SPEED, DRY_BAND_HALF, ROAD_HALF_WIDTH, SURFACE_GRIP, clamp } from './config.js';
import { dryLatAt, inLowZone } from './track.js';

export function tideLevelForLap(lap, trackId) {
  if (trackId === 'DRY_RIDGE') return 0;
  if (lap <= 1) return 0;
  if (lap === 2) return 1;
  return 2;
}

export function tideLabel(level) {
  if (level === 0) return 'TIDE 0/2 DRY';
  if (level === 1) return 'TIDE 1/2 HAIRPIN WET';
  return 'TIDE 2/2 FULL FLOOD';
}

export function surfaceAt(track, s, lat, tideLevel) {
  const pitDist = Math.abs(((s - 90) % track.length + track.length) % track.length);
  const inPitApron = (pitDist < 300 || pitDist > track.length - 300) && lat < -58 && lat > -102;
  if (inPitApron) return 'dry';
  if (Math.abs(lat) > ROAD_HALF_WIDTH) return 'gravel';
  if (tideLevel <= 0) return 'dry';
  const zone = inLowZone(track, s);
  if (!zone) return 'dry';
  if (zone.kind === 'chicane' && tideLevel < 2) return 'dry';
  const dryLat = dryLatAt(track, s);
  const offLine = Math.abs(lat - dryLat);
  if (offLine <= DRY_BAND_HALF) return 'dry';
  if (zone.kind === 'hairpin' && tideLevel >= 2 && offLine > DRY_BAND_HALF + 44) return 'deep';
  if (zone.kind === 'chicane' && tideLevel >= 2 && offLine > DRY_BAND_HALF + 64) return 'deep';
  return 'wet';
}

export function gripForSurface(surface, setup) {
  const base = SURFACE_GRIP[surface] ?? 1;
  if (surface === 'wet' || surface === 'deep') return base * setup.wetGripMul;
  return base;
}

export function aquaplaneCheck(car, surface) {
  if (surface !== 'deep') return 0;
  if (car.speed <= AQUAPLANE_SPEED) return 0;
  const severity = clamp((car.speed - 190) / 145, 0, 1);
  car.aquaPeak = Math.max(car.aquaPeak || 0, severity);
  return severity;
}

export function isOnDryLine(track, s, lat) {
  return Math.abs(lat - dryLatAt(track, s)) <= DRY_BAND_HALF;
}

export function floodDepthAt(track, s, lat, tideLevel) {
  const surface = surfaceAt(track, s, lat, tideLevel);
  if (surface === 'deep') return 1;
  if (surface === 'wet') return 0.55;
  return 0;
}
