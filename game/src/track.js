// TIDELINE GP — circuit geometry: hook+lagoon centerline, DRY RIDGE, apex zones, brake zones.
import { PHYSICS, clamp } from './config.js';

const TIDELINE_CONTROL = [
  [520, 855], [760, 862], [1080, 830], [1280, 740], [1390, 580], [1405, 420],
  [1330, 280], [1140, 205], [900, 180], [730, 255], [600, 175], [480, 260],
  [400, 288], [300, 285], [208, 318], [165, 385], [208, 452], [300, 480],
  [430, 505], [470, 615], [440, 725], [425, 812],
];

const TRACK_SCALE = 1.7;
const SCALE_CENTER = [780, 520];

function scaledPoint([x, y]) {
  return [
    SCALE_CENTER[0] + (x - SCALE_CENTER[0]) * TRACK_SCALE,
    SCALE_CENTER[1] + (y - SCALE_CENTER[1]) * TRACK_SCALE,
  ];
}

const DRY_RIDGE_CONTROL = [
  [320, 840], [760, 850], [1150, 790], [1340, 640], [1300, 430], [1130, 300],
  [920, 330], [760, 220], [560, 250], [430, 380], [300, 360], [210, 470],
  [260, 620], [300, 760],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function sampleCenterline(control, perSegment) {
  const pts = [];
  const n = control.length;
  for (let i = 0; i < n; i++) {
    const p0 = control[(i - 1 + n) % n];
    const p1 = control[i];
    const p2 = control[(i + 1) % n];
    const p3 = control[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / perSegment);
      pts.push({ x, y });
    }
  }
  return pts;
}

function smoothCircular(values, radius) {
  const n = values.length;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += values[(i + k + n) % n];
    out[i] = sum / (radius * 2 + 1);
  }
  return out;
}

export function buildTrack(trackId) {
  const baseControl = trackId === 'DRY_RIDGE' ? DRY_RIDGE_CONTROL : TIDELINE_CONTROL;
  const control = baseControl.map(scaledPoint);
  const sampled = sampleCenterline(control, 22);
  const anchorBase = trackId === 'DRY_RIDGE' ? [700, 850] : [700, 862];
  const anchor = scaledPoint(anchorBase);
  let anchorIndex = 0;
  let anchorBest = Infinity;
  sampled.forEach((p, i) => {
    const d2 = (p.x - anchor[0]) ** 2 + (p.y - anchor[1]) ** 2;
    if (d2 < anchorBest) { anchorBest = d2; anchorIndex = i; }
  });
  const raw = sampled.slice(anchorIndex).concat(sampled.slice(0, anchorIndex));
  const n = raw.length;
  const points = [];
  let length = 0;
  for (let i = 0; i < n; i++) {
    const p = raw[i];
    const q = raw[(i + 1) % n];
    const seg = Math.hypot(q.x - p.x, q.y - p.y);
    points.push({ x: p.x, y: p.y, s: length, seg });
    length += seg;
  }
  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const next = points[(i + 1) % n];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    points[i].tx = dx / m;
    points[i].ty = dy / m;
    points[i].nx = -points[i].ty;
    points[i].ny = points[i].tx;
  }
  const rawCurv = points.map((p, i) => {
    const next = points[(i + 1) % n];
    const cross = p.tx * next.ty - p.ty * next.tx;
    const dot = p.tx * next.tx + p.ty * next.ty;
    return Math.atan2(cross, dot) / Math.max(4, p.seg);
  });
  const curv = smoothCircular(rawCurv, 5);
  for (let i = 0; i < n; i++) points[i].curv = curv[i];

  const lagoonCenter = scaledPoint([292, 385]);
  const track = {
    id: trackId,
    name: trackId === 'DRY_RIDGE' ? 'DRY RIDGE' : 'TIDELINE COAST',
    points,
    length,
    lagoon: trackId === 'DRY_RIDGE' ? null : { x: lagoonCenter[0], y: lagoonCenter[1], rx: 102 * TRACK_SCALE, ry: 54 * TRACK_SCALE },
    bounds: boundsOf(points),
  };
  track.apexZones = findApexZones(track);
  track.lowZones = findLowZones(track);
  precomputeLines(track);
  return track;
}

function boundsOf(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}

export function wrapS(track, s) {
  const L = track.length;
  return ((s % L) + L) % L;
}

export function sDelta(track, from, to) {
  let d = wrapS(track, to) - wrapS(track, from);
  if (d > track.length / 2) d -= track.length;
  if (d < -track.length / 2) d += track.length;
  return d;
}

function indexAtS(track, s) {
  const pts = track.points;
  const target = wrapS(track, s);
  let lo = 0;
  let hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (pts[mid].s <= target) lo = mid; else hi = mid - 1;
  }
  return lo;
}

export function trackPointAt(track, s, lat = 0) {
  const pts = track.points;
  const i = indexAtS(track, s);
  const p = pts[i];
  const q = pts[(i + 1) % pts.length];
  const segLen = Math.max(1, q.s > p.s ? q.s - p.s : track.length - p.s + q.s);
  const f = clamp((wrapS(track, s) - p.s) / segLen, 0, 1);
  const x = p.x + (q.x - p.x) * f + p.nx * lat;
  const y = p.y + (q.y - p.y) * f + p.ny * lat;
  return { x, y, tx: p.tx, ty: p.ty, nx: p.nx, ny: p.ny, curv: p.curv, s: wrapS(track, s) };
}

export function locateOnTrack(track, x, y, hintS) {
  const pts = track.points;
  const center = indexAtS(track, hintS || 0);
  let best = null;
  let bestCost = Infinity;
  const window = 30;
  for (let k = -window; k <= window; k++) {
    const i = (center + k + pts.length) % pts.length;
    const p = pts[i];
    const dx = x - p.x;
    const dy = y - p.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const cost = dist + 0.45 * Math.abs(sDelta(track, hintS || 0, p.s));
    if (cost < bestCost) { bestCost = cost; best = p; }
  }
  const dx = x - best.x;
  const dy = y - best.y;
  const along = dx * best.tx + dy * best.ty;
  const lat = dx * best.nx + dy * best.ny;
  return { s: wrapS(track, best.s + along), lat, dist: Math.sqrt(dx * dx + dy * dy) };
}

function nearestS(track, x, y) {
  let bestS = 0;
  let bestD2 = Infinity;
  for (const p of track.points) {
    const d2 = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d2 < bestD2) { bestD2 = d2; bestS = p.s; }
  }
  return bestS;
}

function findApexZones(track) {
  const at = (x, y) => { const p = scaledPoint([x, y]); return nearestS(track, p[0], p[1]); };
  if (track.id === 'DRY_RIDGE') {
    return [
      { name: 'RIDGE HAIRPIN', s: at(300, 360), halfLen: 60 },
      { name: 'CREST SWEEPER', s: at(1300, 430), halfLen: 70 },
      { name: 'VALLEY S', s: at(760, 220), halfLen: 60 },
    ];
  }
  return [
    { name: 'LAGOON HAIRPIN', s: at(165, 385), halfLen: 74 },
    { name: 'CHICANE LEFT', s: at(728, 252), halfLen: 68 },
    { name: 'CHICANE RIGHT', s: at(482, 258), halfLen: 68 },
    { name: 'FAST SWEEPER', s: at(1402, 420), halfLen: 80 },
  ];
}

function findLowZones(track) {
  if (track.id === 'DRY_RIDGE') return [];
  const at = (x, y) => { const p = scaledPoint([x, y]); return nearestS(track, p[0], p[1]); };
  const hairpinS = at(240, 385);
  const chicaneS = at(600, 210);
  return [
    { name: 'HAIRPIN LOW', from: hairpinS - 330, to: hairpinS + 340, kind: 'hairpin' },
    { name: 'CHICANE LOW', from: chicaneS - 230, to: chicaneS + 230, kind: 'chicane' },
  ];
}

export function inLowZone(track, s) {
  const w = wrapS(track, s);
  for (const zone of track.lowZones) {
    const from = wrapS(track, zone.from);
    const to = wrapS(track, zone.to);
    if (from <= to ? (w >= from && w <= to) : (w >= from || w <= to)) return zone;
  }
  return null;
}

export function apexZoneAt(track, s) {
  for (const zone of track.apexZones) {
    if (Math.abs(sDelta(track, zone.s, s)) <= zone.halfLen) return zone;
  }
  return null;
}

function precomputeLines(track) {
  const pts = track.points;
  const n = pts.length;
  const racing = new Array(n);
  for (let i = 0; i < n; i++) {
    const c = pts[i].curv;
    const strength = clamp(Math.abs(c) / 0.006, 0, 1);
    racing[i] = -Math.sign(c) * 38 * strength;
  }
  const racingSmooth = smoothCircular(racing, 14);
  const dry = new Array(n);
  for (let i = 0; i < n; i++) {
    let d = racingSmooth[i];
    for (const zone of track.apexZones) {
      const dist = Math.abs(sDelta(track, zone.s, pts[i].s));
      const reach = zone.halfLen + 150;
      if (dist < reach) {
        const inside = -Math.sign(pts[i].curv || 1) * 30;
        const w = 1 - dist / reach;
        d = d * (1 - w * 0.85) + inside * (w * 0.85);
      }
    }
    dry[i] = clamp(d, -42, 42);
  }
  const drySmooth = smoothCircular(dry, 8);
  for (let i = 0; i < n; i++) {
    pts[i].racingLat = clamp(racingSmooth[i], -42, 42);
    pts[i].dryLat = clamp(drySmooth[i], -42, 42);
    pts[i].apexSpeed = clamp(Math.sqrt(PHYSICS.latAccelRef / Math.max(0.00035, Math.abs(pts[i].curv))), 118, PHYSICS.topSpeed + 40);
  }
}

export function racingLatAt(track, s) {
  return track.points[indexAtS(track, s)].racingLat;
}

export function dryLatAt(track, s) {
  return track.points[indexAtS(track, s)].dryLat;
}

export function brakeZoneFor(track, s, brakeDecel) {
  const steps = 34;
  const stepLen = 16;
  let allowed = PHYSICS.topSpeed + 120;
  let limitingS = wrapS(track, s);
  for (let i = 0; i <= steps; i++) {
    const dist = i * stepLen;
    const p = track.points[indexAtS(track, s + dist)];
    const allowance = 1 + (i / steps) * 0.35;
    const vAllow = Math.sqrt(p.apexSpeed * p.apexSpeed + 2 * brakeDecel * dist * allowance);
    if (vAllow < allowed) { allowed = vAllow; limitingS = p.s; }
  }
  brakeZoneFor.limitingS = limitingS;
  return allowed;
}

export function sectorIndexAt(track, s) {
  const f = wrapS(track, s) / track.length;
  return f < 1 / 3 ? 0 : f < 2 / 3 ? 1 : 2;
}
