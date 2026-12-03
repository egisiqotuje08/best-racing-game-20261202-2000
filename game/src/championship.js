// TIDELINE GP — two-round championship: DRY RIDGE opener, TIDELINE flood decider.
// Points keep the whole field in the fight across rounds, and the two circuits
// reward opposite setups: DRY wins the ridge, WET survives the flood.
import { createSeededRandom } from './config.js';

export const CHAMPIONSHIP_POINTS = [25, 18, 15, 12, 10, 8, 6, 4];

export const SEASON_ROUNDS = [
  { trackId: 'DRY_RIDGE', name: 'ROUND 1 · DRY RIDGE', favours: 'DRY' },
  { trackId: 'TIDELINE', name: 'ROUND 2 · TIDELINE COAST', favours: 'WET' },
];

export function pointsForPosition(position) {
  return CHAMPIONSHIP_POINTS[position - 1] || 0;
}

// The opener is simulated once at race creation from the same seed: dry setups
// and raw skill order the ridge result, so the decider starts with a real table.
export function priorRoundPoints(seed, racers) {
  const random = createSeededRandom(seed * 7919 + 104729);
  const scored = racers.map((racer, index) => {
    const setupBonus = racer.setup === 'DRY' ? 0.012 : racer.setup === 'WET' ? -0.008 : 0;
    return { index, name: racer.name, score: racer.skill + setupBonus + (random() - 0.5) * 0.02 };
  });
  scored.sort((a, b) => b.score - a.score);
  const prior = {};
  scored.forEach((entry, i) => {
    prior[entry.name] = pointsForPosition(i + 1);
  });
  return prior;
}

export function racePointsByName(state) {
  const order = [...state.cars].sort((a, b) => b.progress - a.progress);
  const points = {};
  order.forEach((car, i) => {
    points[car.name] = pointsForPosition(i + 1);
  });
  return points;
}

export function championshipStandings(state) {
  const racePoints = racePointsByName(state);
  const prior = state.seasonPrior || {};
  return state.cars
    .map((car) => ({
      name: car.name,
      color: car.color,
      setupId: car.setupId,
      prior: prior[car.name] || 0,
      race: racePoints[car.name] || 0,
      total: (prior[car.name] || 0) + (racePoints[car.name] || 0),
      isPlayer: car.index === 0,
    }))
    .sort((a, b) => b.total - a.total || b.race - a.race);
}

export function championshipGapToLeader(state) {
  const table = championshipStandings(state);
  const player = table.find((row) => row.isPlayer);
  return table[0].total - player.total;
}

export function nextRoundLine(state) {
  return state.trackId === 'DRY_RIDGE'
    ? 'NEXT: TIDELINE COAST — WET SETUPS SURVIVE THE FLOOD'
    : 'SEASON DECIDER: DRY RIDGE FORM vs TIDELINE FLOOD';
}

export function championshipWinner(state) {
  return championshipStandings(state)[0];
}

export function playerWonChampionship(state) {
  return championshipWinner(state).isPlayer;
}
