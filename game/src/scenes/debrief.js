export function drawLandingDebrief(ctx, state) {
  const { outcome, landing, caption, mission } = state ?? {};
  const { navy, crimson, cream } = COLORS;
  const grade = outcome ? (outcome.success ? outcome.grade ?? '—' : 'F') : '—';
  const accent = outcome?.success ? '#176553' : crimson;
  const speed = Number.isFinite(landing?.speedKt) ? Math.round(landing.speedKt) + ' kt' : '— kt';
  const sink = Number.isFinite(landing?.sink) ? landing.sink.toFixed(1) + ' m/s' : '— m/s';
  const reason = outcome?.failReason ?? outcome?.reason ?? landing?.reason ?? 'LANDING FAILED';
  const failure = reason === 'DITCHED' || reason === 'DITCH' ? 'CRASHED — DITCHED'
    : reason === 'SINK' && Number.isFinite(landing?.sink) ? 'SINK ' + sink : reason;
  const line = !outcome ? 'AWAITING SORTIE RESULT' : outcome.success
    ? 'TOUCHDOWN ' + speed + ' · ' + sink + ' → GRADE ' + grade : failure;

  ctx.save();
  drawAirfield(ctx, state);
  drawPaper(ctx);
  if (caption) {
    ctx.textAlign = 'center';
    text(ctx, caption, 640, 115, 84, cream, 1180);
    ctx.textAlign = 'left';
  }
  text(ctx, mission?.def?.name ?? 'SORTIE DEBRIEF', 198, 222, 34, navy, 690);
  ctx.textAlign = 'center';
  text(ctx, grade, 1014, 265, 96, outcome ? accent : navy);
  ctx.textAlign = 'left';
  text(ctx, line, 198, 294, 28, outcome ? accent : navy, 875);
  rule(ctx, 317);
  text(ctx, 'OBJECTIVES', 198, 350, 19, navy);
  for (const [i, { label, done, reward }] of (mission?.objectives ?? []).entries()) {
    const y = 385 + i * 33;
    text(ctx, (done ? '✓ ' : '✗ ') + label, 198, y, 22, done ? '#176553' : '#773B31', 440);
    text(ctx, '+' + reward, 663, y, 22, navy);
  }
  text(ctx, 'SCORE', 808, 350, 19, navy);
  text(ctx, (outcome?.score ?? 0) + ' / 1000', 808, 405, 43, navy, 273);
  text(ctx, '+' + (outcome?.credits ?? 0) + ' CREDITS EARNED', 808, 459, 22, navy, 273);

  rule(ctx, 500);
  text(ctx, 'MEDALS', 198, 528, 19, navy);
  MEDAL_CATALOG.forEach(({ id, name }, index) => {
    const x = 198 + index * 148;
    const earned = outcome?.medals?.some(medal => (medal?.id ?? medal) === id);
    ctx.fillStyle = earned ? '#E5D191' : '#E5DCC0';
    ctx.fillRect(x, 542, 140, 76);
    ctx.beginPath();
    ctx.arc(x + 70, 566, 12, 0, 2 * Math.PI);
    ctx.fillStyle = earned ? '#176553' : '#A69C83';
    ctx.fill();
    ctx.textAlign = 'center';
    text(ctx, earned ? '★' : '·', x + 70, 572, 18, cream);
    text(ctx, name, x + 70, 603, 18, navy, 130);
    ctx.textAlign = 'left';
  });

  ['NEXT', 'REFIT', 'RETRY'].forEach((label, index) => {
    const active = Boolean(outcome) && label === (outcome.success ? 'REFIT' : 'RETRY');
    button(ctx, label, 198 + index * 300, 648, 284, active);
  });
  ctx.restore();
}

import { COLORS, drawVolcanicLake } from '../art/landscape.js';
import { projectWorldPoint } from '../art/projection.js';
import { MEDAL_CATALOG } from '../missions/medals.js';
import { REFIT_CATALOG } from '../missions/refit.js';
import { createPineRunway } from '../world/airfield.js';

export function drawRefitScreen(ctx, state) {
  const { navy } = COLORS;
  const { credits = 0, refits, refitSelection = 0 } = state?.progress ?? {};
  const selection = refitSelection ?? 0;
  const ownedCount = REFIT_CATALOG.filter(({ id }) => refits?.[id === 'fuel' ? 'fuelEff' : id]).length;
  ctx.save();
  drawAirfield(ctx, state);
  drawPaper(ctx);
  text(ctx, 'GANNET 4 REFITS', 198, 239, 56, navy);
  text(ctx, 'GANNET 4 · ' + ownedCount + ' / 4 REFITS INSTALLED', 198, 280, 23, '#176553');
  ctx.textAlign = 'right';
  text(ctx, credits + ' CREDITS', 1082, 238, 28, navy);
  ctx.textAlign = 'left';
  rule(ctx, 306);

  REFIT_CATALOG.forEach(({ id, name, cost, effect }, index) => {
    const x = 198 + index % 2 * 450, y = 325 + Math.floor(index / 2) * 140;
    const owned = refits?.[id === 'fuel' ? 'fuelEff' : id];
    const active = index === selection;
    ctx.fillStyle = active ? '#FFE1A2' : owned ? '#D3E3CA' : '#EFE2BE';
    ctx.fillRect(x, y, 434, 124);
    ctx.strokeStyle = active ? '#986017' : owned ? '#176553' : '#AB9F7F';
    ctx.lineWidth = active ? 3 : 1;
    ctx.strokeRect(x, y, 434, 124);
    text(ctx, name, x + 16, y + 37, 26, navy, 402);
    text(ctx, effect, x + 16, y + 71, 23, navy, 402);
    text(ctx, cost + ' CREDITS' + (owned ? ' · OWNED' : ''), x + 16, y + 104, 20, owned ? '#176553' : navy);
  });
  text(ctx, '← → CHOOSE · ENTER SELECT', 198, 680, 21, navy);
  button(ctx, 'NEXT', 798, 648, 284, selection === 4);
  ctx.restore();
}

function drawAirfield(ctx, state) {
  const camera = { x: 640, y: 180, z: 132, yaw: Math.PI / 2, pitch: -0.15,
    focal: 830, cx: 1020, cy: 375, near: 0.5 };
  drawVolcanicLake(ctx, camera, state);
  ctx.fillStyle = '#101D2B55';
  ctx.fillRect(0, 0, 1280, 800);
  const tick = state?.tick ?? (state?.t ?? 0) * 60;
  for (const light of createPineRunway().runwayLights()) {
    const p = projectWorldPoint(camera, light.x, light.y, light.z);
    if (!p.visible || p.x > 1292 || p.x < -12 || p.y > 812 || p.y < -12) continue;
    ctx.globalAlpha = 0.17 + 0.09 * Math.sin(tick * 0.08 + light.x * 0.14);
    ctx.fillStyle = light.kind === 'green' ? COLORS.teal : light.kind === 'red' ? COLORS.crimson : COLORS.cream;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, 2 * Math.PI);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
  }
}

function drawPaper(ctx) {
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0B1626B0';
  ctx.fillRect(170, 168, 954, 565);
  ctx.fillStyle = COLORS.cream;
  ctx.fillRect(163, 155, 954, 565);
  ctx.fillStyle = COLORS.crimson;
  ctx.fillRect(163, 155, 954, 6);
}

function rule(ctx, y) {
  ctx.fillStyle = '#BDB08C';
  ctx.fillRect(198, y, 884, 1);
}

function button(ctx, label, x, y, width, active) {
  ctx.fillStyle = active ? COLORS.navy : '#E6DAB7';
  ctx.fillRect(x, y, width, 50);
  ctx.textAlign = 'center';
  text(ctx, active ? label + ' · ENTER' : label, x + width / 2, y + 33, 23, active ? COLORS.cream : COLORS.navy);
  ctx.textAlign = 'left';
}

function text(ctx, value, x, y, size, color, width = 1200) {
  ctx.fillStyle = color;
  ctx.font = 'bold ' + size + 'px sans-serif';
  ctx.fillText(value, x, y, width);
}
