export const TIER_WEIGHTS = {
  critical: 5,
  standard: 2,
  low: 1,
};

export function getTierWeight(tier) {
  return TIER_WEIGHTS[tier] ?? 1;
}

export function getRiskLevel(score) {
  if (score < 5) return 'low';
  if (score <= 9) return 'medium';
  return 'high';
}

export function computeRisk(targetService, affectedServices) {
  const baseWeight = getTierWeight(targetService.tier);
  const affectedWeight = affectedServices.reduce(
    (sum, svc) => sum + getTierWeight(svc.tier),
    0
  );
  const score = baseWeight + affectedWeight;
  return {
    score,
    level: getRiskLevel(score),
  };
}
