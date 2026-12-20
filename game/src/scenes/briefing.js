export function drawSortieBriefing(ctx, state) {
  const { def } = state.mission;
  const { navy, teal, cream } = COLORS;
  const { wx0, wz0, gust } = def.wind;
  const windHeading = (Math.round(Math.atan2(wx0, wz0) * 180 / Math.PI) + 360) % 360;
  const time = `${Math.floor(def.timeLimit / 60)}:${String(def.timeLimit % 60).padStart(2, '0')}`;
  const { minFuelPct, villageMaxDamage, villageSurviveMax } = def.landing;
  const villageLimit = villageMaxDamage ?? villageSurviveMax;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = navy;
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = teal;
  ctx.fillRect(64, 145, 1152, 2);
  text(ctx, `SORTIE ${def.index + 1}/6 · ${def.name.toUpperCase()}`, 64, 112, 64);
  text(ctx, def.brief, 64, 198, 25);
  text(ctx, 'OBJECTIVES', 64, 264, 24, teal);
  def.objectives.forEach(({ label, reward }, i) => text(ctx, `${label}  +${reward}`, 64, 307 + i * 37, 23));
  text(ctx, 'FLIGHT CONDITIONS', 660, 264, 24, teal);
  text(ctx, `TIME LIMIT ${time} · ${def.night ? 'NIGHT · RUNWAY LIGHTS ON' : 'DAYLIGHT'}`, 660, 307, 23);
  text(ctx, `WIND ${(Math.hypot(wx0, wz0) * 1.94384).toFixed(1)} kt toward ${windHeading}° · gust component ${(gust * 1.94384).toFixed(1)} kt`, 660, 344, 23, cream, 556);
  if (minFuelPct) text(ctx, `LAND WITH AT LEAST ${minFuelPct}% FUEL`, 660, 381, 23);
  if (villageLimit) text(ctx, `VILLAGE DAMAGE LIMIT ${villageLimit}%`, 660, 381, 23);
  text(ctx, 'LANDING LIMITS', 64, 486, 24, teal);
  text(ctx, 'PINE 09 / 27 · Gear down · 65–95 kt · Sink ≤3.5 m/s · Bank ≤10°', 64, 521, 23);
  text(ctx, 'Within 23 m of centerline · Within 15° of runway heading · Avoid stalls', 64, 552, 23);
  text(ctx, 'CONTROLS', 64, 604, 24, teal);
  text(ctx, 'W / S or wheel    Throttle     ↑ / ↓    Pitch     ← / →    Bank / ground steering     Mouse    Steer', 64, 638, 23);
  text(ctx, 'SPACE    Drop water     G    Gear     B    Brake     P    Pause', 64, 671, 23);
  text(ctx, 'ENTER — TAKE OFF', 64, 739, 32, teal);
  ctx.restore();
}

import { COLORS } from '../art/landscape.js';

export function text(ctx, label, x, y, size, color = COLORS.cream, width = 1152) {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.fillText(label, x, y, width);
}
