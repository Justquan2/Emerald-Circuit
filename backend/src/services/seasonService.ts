export function getTargetScoreMultiplier(targetScore: number): number {
  if (targetScore <= 125) return 0.02;
  if (targetScore === 150) return 0.05;
  if (targetScore === 175) return 0.10;
  if (targetScore === 200) return 0.20;
  if (targetScore === 225) return 0.30;
  // Standard range 250-299: base multiplier (1.00), increments of 0.10 per 25 above 300
  if (targetScore >= 250 && targetScore <= 299) return 1.00;
  if (targetScore === 300) return 1.20;
  if (targetScore === 325) return 1.30;
  if (targetScore === 350) return 1.40;
  if (targetScore === 375) return 1.50;
  if (targetScore === 400) return 1.60;
  if (targetScore === 425) return 1.70;
  if (targetScore === 450) return 1.80;
  if (targetScore === 475) return 1.90;
  return 2.00;
}

export function getSeasonPoints(
  placement: number,
  playerCount: number,
  targetScoreMultiplier: number
): number {
  let basePoints = 0;

  if (playerCount === 4) {
    if (placement === 1) basePoints = 10;
    else if (placement === 2) basePoints = 7;
    else if (placement === 3) basePoints = 4;
    else basePoints = 1;
  } else if (playerCount === 3) {
    if (placement === 1) basePoints = 10;
    else if (placement === 2) basePoints = 7;
    else basePoints = 0;
  } else if (playerCount === 2) {
    if (placement === 1) basePoints = 10;
    else basePoints = 0;
  }

  return Math.round(basePoints * targetScoreMultiplier);
}
