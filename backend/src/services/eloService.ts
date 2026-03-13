export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

export function update1v1Elo(
  ratingA: number,
  ratingB: number,
  scoreA: number,
  kFactor: number
): { newRatingA: number; newRatingB: number } {
  const expA = expectedScore(ratingA, ratingB);
  const expB = expectedScore(ratingB, ratingA);
  const scoreB = 1 - scoreA;
  return {
    newRatingA: Math.round((ratingA + kFactor * (scoreA - expA)) * 100) / 100,
    newRatingB: Math.round((ratingB + kFactor * (scoreB - expB)) * 100) / 100,
  };
}

export function updateMultiplayerElo(
  ratings: number[],
  placements: number[],
  kFactor: number
): number[] {
  const n = ratings.length;
  const deltas = new Array(n).fill(0) as number[];

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const exp = expectedScore(ratings[i], ratings[j]);
      let score = 0.5;
      if (placements[i] < placements[j]) score = 1;
      else if (placements[i] > placements[j]) score = 0;
      deltas[i] += (kFactor / (n - 1)) * (score - exp);
    }
  }

  return ratings.map((r, i) => Math.round((r + deltas[i]) * 100) / 100);
}

export function applyDecay(
  currentElo: number,
  daysSinceLastPlay: number,
  mode: 'ONE_V_ONE' | 'DRAW'
): number {
  const gracePeriod = 21;
  if (daysSinceLastPlay <= gracePeriod) return currentElo;

  const daysOverGrace = daysSinceLastPlay - gracePeriod;
  const maxDecayPerDay = mode === 'ONE_V_ONE' ? 8 : 10;
  const totalDecay = daysOverGrace * maxDecayPerDay;
  const floor = 1000;

  return Math.max(floor, currentElo - totalDecay);
}
