export function computeLoadedPerformance(water, refits) {
  const stallKt = 55 + 18 * water;
  return {
    water,
    stallKt,
    stallMs: stallKt / 1.94384,
    maxClimb: 10 - 6 * water,
    turnFactor: 1 - 0.25 * water,
    vmax: 78 - 7 * water,
    veq(throttle, heatFactor) {
      return 28 + 50 * throttle * heatFactor - 5 * water;
    },
    fuelFactor: refits?.fuelEff ? 0.9 : 1,
    coolingFactor: refits?.cooling ? 1.25 : 1,
    maxHull: refits?.plating ? 125 : 100,
    dropRadiusBonus: refits?.nozzle ? 6 : 0,
  };
}
