export function predictReturnFuel(state) {
  const { plane } = state;
  const refits = state.progress?.refits ?? plane.refits;
  const threshold = runway.thresholdFor(plane.x, plane.z);
  const distance = Math.hypot(plane.x - threshold.x, plane.z - threshold.z);
  const burn = 0.20 * (refits?.fuelEff ? 0.9 : 1);
  const returnPct = distance / 53 * burn + 12;
  const rawReserve = plane.fuel - returnPct;
  let advice = 'LOW FUEL';
  if (rawReserve >= 12) advice = 'DROP NOW';
  else if (rawReserve >= 5) advice = 'RESCOOP';
  return {
    fuel: Math.round(plane.fuel),
    returnPct: Math.round(returnPct),
    reservePct: Math.round(rawReserve),
    rawReserve,
    advice,
  };
}

import { createPineRunway } from '../world/airfield.js';

const runway = createPineRunway();
