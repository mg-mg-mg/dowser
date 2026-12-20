export function applyAircraftRefit(progress, refitId) {
  const refit = REFIT_CATALOG.find(({ id }) => id === refitId);
  const refits = progress?.refits;
  if (!refit) return { applied: false, cost: 0, reason: 'UNKNOWN REFIT', refits };
  const flag = refitId === 'fuel' ? 'fuelEff' : refitId;
  if (refits?.[flag]) return { applied: false, cost: 0, reason: 'OWNED', refits };

  const { cost } = refit;
  if (!Number.isFinite(progress?.credits) || progress.credits < cost) {
    return { applied: false, cost, reason: 'CREDITS', refits };
  }
  const installed = progress.refits ??= {};
  installed[flag] = 1;
  progress.credits -= cost;
  return { applied: true, cost, reason: null, refits: installed };
}

export const REFIT_CATALOG = [
  { id: 'fuel', name: 'FUEL EFFICIENCY', cost: 3, effect: 'Fuel burn -10%' },
  { id: 'cooling', name: 'COOLING', cost: 4, effect: 'Cooling +25%' },
  { id: 'plating', name: 'HULL PLATING', cost: 5, effect: 'Hull +25' },
  { id: 'nozzle', name: 'SPREAD NOZZLE', cost: 6, effect: 'Drop radius +6 m' },
];
