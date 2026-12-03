// TIDELINE GP — shared constants: view, physics tuning, tide levels, car setups, HUD layout.
export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60;
export const TOTAL_LAPS = 4;
export const FIELD_SIZE = 8;
export const ROAD_HALF_WIDTH = 62;
export const WALL_LAT = 100;
export const DRY_BAND_HALF = 36;
export const SPEED_KMH_FACTOR = 0.85;
export const AQUAPLANE_SPEED = 205;
export const LABEL_COOLDOWN = 2.8;
export const LABEL_LIFE = 2.6;

export const TIDE_LEVELS = [
  { level: 0, name: 'DRY', forecast: 'TIDE 0/2 DRY' },
  { level: 1, name: 'HAIRPIN WET', forecast: 'TIDE 1/2 HAIRPIN WET' },
  { level: 2, name: 'FULL FLOOD', forecast: 'TIDE 2/2 FULL FLOOD' },
];

// Setup trade-offs bind in cornering, not just top speed: dryGripMul scales dry-corner
// grip, wetGripMul scales wet/deep grip, and dampMul scales grip on the damp dry band
// inside a flooded low zone. Corner speed follows sqrt(grip), so DRY wins dry corners
// and straights while WET wins the flooded hairpin sector — measured in the balance probes.
export const CAR_SETUPS = {
  WET: { id: 'WET', topMul: 0.96, dryGripMul: 0.94, wetGripMul: 1.22, dampMul: 1.06, blurb: 'wet grip +22%, dry grip -6%, top -4%' },
  DRY: { id: 'DRY', topMul: 1.06, dryGripMul: 1.06, wetGripMul: 0.84, dampMul: 0.62, blurb: 'top +6%, dry grip +6%, wet grip -16%' },
  BALANCED: { id: 'BALANCED', topMul: 1.0, dryGripMul: 1.0, wetGripMul: 1.0, dampMul: 0.8, blurb: 'no trade-off' },
};
export const SETUP_ORDER = ['WET', 'BALANCED', 'DRY'];

export const PHYSICS = {
  topSpeed: 332,
  engineAccel: 178,
  brakeDecel: 310,
  reverseTop: 90,
  boostTopBonus: 88,
  boostAccel: 185,
  boostDrain: 0.42,
  driftBoostDry: 0.3,
  driftBoostWet: 0.15,
  apexBoost: 0.38,
  apexMinSpeedRatio: 0.55,
  latAccelRef: 228,
  slipstreamMul: 1.08,
  slipstreamRange: 96,
  slipstreamLat: 30,
  rubberMin: 0.94,
  rubberMax: 1.07,
  gravelDrag: 120,
  gravelTop: 120,
};

export const SURFACE_GRIP = { dry: 1.0, wet: 0.62, deep: 0.45, gravel: 0.55 };

export const RACERS = [
  { name: 'YOU', color: '#22d3ee', dark: '#0e7490', silhouette: 'wedge', setup: 'BALANCED', skill: 1.02, brave: 0.3 },
  { name: 'KOBA', color: '#f59e0b', dark: '#b45309', silhouette: 'gt', setup: 'DRY', skill: 1.015, brave: 0.45 },
  { name: 'MIRA', color: '#f472b6', dark: '#be185d', silhouette: 'hatch', setup: 'WET', skill: 1.005, brave: 0.35 },
  { name: 'TESS', color: '#a3e635', dark: '#4d7c0f', silhouette: 'wedge', setup: 'BALANCED', skill: 0.998, brave: 0.4 },
  { name: 'VALE', color: '#fb7185', dark: '#9f1239', silhouette: 'gt', setup: 'DRY', skill: 1.008, brave: 0.9 },
  { name: 'ORIN', color: '#c4b5fd', dark: '#6d28d9', silhouette: 'hatch', setup: 'WET', skill: 0.992, brave: 0.3 },
  { name: 'JUNO', color: '#38bdf8', dark: '#075985', silhouette: 'wedge', setup: 'DRY', skill: 1.002, brave: 0.55 },
  { name: 'PIKE', color: '#facc15', dark: '#a16207', silhouette: 'hatch', setup: 'WET', skill: 0.995, brave: 0.38 },
];

export const HUD = {
  panel: 'rgba(8, 18, 32, 0.82)',
  panelEdge: 'rgba(125, 211, 252, 0.45)',
  text: '#f8fafc',
  muted: '#bae6fd',
  accent: '#facc15',
  purple: '#c084fc',
  font: '700 20px "Segoe UI", system-ui, sans-serif',
  fontBig: '800 34px "Segoe UI", system-ui, sans-serif',
  fontHuge: '800 54px "Segoe UI", system-ui, sans-serif',
};

export function speedToKmh(speed) {
  return Math.round(Math.abs(speed) * SPEED_KMH_FACTOR);
}

export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + s.toFixed(2).padStart(5, '0');
}

export function formatGap(seconds) {
  if (!Number.isFinite(seconds)) return '--';
  return '+' + Math.abs(seconds).toFixed(2);
}

export function createSeededRandom(seed) {
  let a = (seed | 0) || 1;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}
