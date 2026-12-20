export function judgeWaterImpact(impact, zone, refits) {
  const e = Math.hypot(impact.x - zone.x, impact.z - zone.z);
  const hitRadius = refits?.nozzle ? 46 : 40;
  let result = 'MISS';
  let reduction = 0;
  let points = 0;
  if (e <= 18) {
    result = 'PERFECT';
    reduction = 0.5;
    points = 700;
  } else if (e <= hitRadius) {
    result = 'HIT';
    reduction = 0.25;
    points = 500;
  }
  zone.intensity = Math.max(0, zone.intensity - reduction);
  zone.burning = zone.intensity > 0.05;
  return { e, result, reduction, points, contained: !zone.burning };
}
