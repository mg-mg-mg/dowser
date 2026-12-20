export function awardFlightMedals(state) {
  const mission = state?.mission;
  const objectives = mission?.objectives;
  const success = state?.outcome?.success ?? (objectives?.length > 0
    && objectives.every(objective => objective?.done === true));
  if (!success || mission?.failed) return [];

  const stats = mission?.stats;
  const plane = state.plane;
  const sink = state.landing?.sink;
  const earned = {
    first_alarm: mission?.fireZones?.some(zone =>
      zone?.intensity == null ? zone?.contained === true : zone.intensity <= 0.05),
    clean_run: stats?.drops > 0 && stats.misses === 0,
    feather_landing: Number.isFinite(sink) && sink <= 1.5,
    fuel_saver: plane && predictReturnFuel(state).rawReserve >= 25,
    undamaged: Number.isFinite(plane?.hull) && plane.hull === plane.maxHull,
    triple_strike: mission?.def?.index === 5 && streakSatisfied(mission),
  };
  return MEDAL_CATALOG.filter(({ id }) => earned[id]);
}

import { streakSatisfied } from './objectives.js';
import { predictReturnFuel } from './reserve.js';

export const MEDAL_CATALOG = [
  { id: 'first_alarm', name: 'FIRST ALARM', desc: 'Contain a fire line' },
  { id: 'clean_run', name: 'CLEAN RUN', desc: 'Make at least one drop with no misses' },
  { id: 'feather_landing', name: 'FEATHER LANDING', desc: 'Touch down at 1.5 m/s sink or less' },
  { id: 'fuel_saver', name: 'FUEL SAVER', desc: 'Finish with at least 25% return reserve' },
  { id: 'undamaged', name: 'UNDAMAGED', desc: 'Land with full hull' },
  { id: 'triple_strike', name: 'TRIPLE STRIKE', desc: 'Finish Last Stand with the last three hits on different fronts' },
];
