export function drawIncidentBoard(ctx, state) {
  const { navy, cream, teal, orange, crimson } = COLORS;
  const progress = state?.progress;
  const selected = progress?.selected ?? 0;
  const sorties = createSixSorties();
  const gold = '#FFD080';
  const objectives = ['Scoop · contain F1', 'Split the tank across F1 / F2', 'Cross Raven Saddle',
    'Defend Cinder Hollow', 'Scoop at Cold Spring', 'Hit three fronts in a row'];

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const sky = ctx.createLinearGradient(0, 0, 1280, 800);
  sky.addColorStop(0, navy);
  sky.addColorStop(1, '#183746');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 800);
  for (let i = 0; i < 104; i++) {
    ctx.fillStyle = i % 7 ? '#FFF1C940' : '#BFF3EFB0';
    const size = i % 7 ? 2 : 3;
    ctx.fillRect(28 + i * 193 % 1225, 26 + i * 157 % 702, size, size);
  }
  ctx.strokeStyle = '#13BFC04A';
  ctx.strokeRect(28, 26, 1224, 710);
  text(ctx, 'DOWSER', 55, 145, 110, cream, 620, 'Georgia, serif');
  text(ctx, 'MIRROR TARN', 62, 190, 29, teal);
  if (state?.caption) {
    ctx.textAlign = 'center';
    text(ctx, state.caption, 640, 291, 96, cream, 960);
    ctx.textAlign = 'left';
  }

  sorties.forEach(({ name }, index) => {
    const x = 54 + index % 3 * 260, y = 320 + Math.floor(index / 3) * 187;
    const active = index === selected;
    const record = progress?.records?.[index];
    ctx.fillStyle = active ? '#3B362D' : '#162B3A';
    ctx.fillRect(x, y, 244, 165);
    ctx.lineWidth = active ? 3 : 1;
    ctx.strokeStyle = active ? gold : '#587986';
    ctx.strokeRect(x, y, 244, 165);
    ctx.fillStyle = active ? gold : teal;
    ctx.fillRect(x, y, 5, 165);
    text(ctx, 'SORTIE ' + String(index + 1).padStart(2, '0'), x + 16, y + 32, 20, active ? gold : '#A6D7D7');
    text(ctx, name, x + 16, y + 70, 26, cream, 213);
    text(ctx, objectives[index], x + 16, y + 100, 20, '#E2D6B4', 213);
    text(ctx, 'BEST ' + (record?.bestGrade || '—'), x + 16, y + 140, 19, cream);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i < (record?.medals?.length ?? 0) ? gold : '#526772';
      ctx.beginPath();
      ctx.arc(x + 119 + i * 17, y + 133, 4.5, 0, 2 * Math.PI);
      ctx.fill();
    }
  });

  drawOperationsMap(ctx, sorties, selected, gold);
  ctx.fillStyle = '#162B3A';
  ctx.fillRect(838, 551, 388, 121);
  ctx.strokeStyle = '#587986';
  ctx.lineWidth = 1;
  ctx.strokeRect(838, 551, 388, 121);
  text(ctx, 'GANNET 4', 854, 582, 25, cream);
  text(ctx, (progress?.credits ?? 0) + ' CREDITS', 854, 612, 20, gold);
  drawGannetBomber(ctx, 1121, 590, 176, { water: 0.65 });
  ['fuelEff', 'cooling', 'plating', 'nozzle'].forEach((key, index) => {
    const x = 854 + index * 93;
    ctx.fillStyle = progress?.refits?.[key] ? teal : '#526772';
    ctx.fillRect(x, 638, 9, 9);
    text(ctx, ['FUEL', 'COOL', 'HULL', 'NOZZLE'][index], x + 15, 650, 18, cream);
  });
  text(ctx, '← → CHOOSE · ENTER BRIEFING', 54, 718, 25, gold);
  ctx.fillStyle = crimson;
  ctx.fillRect(0, 753, 1280, 47);
  ctx.fillStyle = orange;
  ctx.fillRect(0, 753, 1280, 3);
  ctx.textAlign = 'center';
  text(ctx, '6 SORTIES · 4 REFITS · 6 MEDALS', 640, 785, 23, cream);
  ctx.restore();
}

import { COLORS } from '../art/landscape.js';
import { drawGannetBomber } from '../art/gannet.js';
import { createSixSorties } from '../missions/sorties.js';
import { createAshcrownRange } from '../world/ashcrown.js';

function drawOperationsMap(ctx, sorties, selected, gold) {
  const { lake, pond, ridge, runway } = createAshcrownRange();
  const mx = x => 984 + x * 0.098, my = z => 454 - z * 0.099;
  ctx.save();
  ctx.fillStyle = '#102630';
  ctx.fillRect(838, 320, 388, 217);
  ctx.strokeStyle = '#587986';
  ctx.lineWidth = 1;
  ctx.strokeRect(838, 320, 388, 217);
  ctx.beginPath();
  ctx.rect(839, 359, 386, 177);
  ctx.clip();
  for (let row = 0; row < 11; row++) {
    ctx.beginPath();
    for (let x = ridge.x0 - 650; x <= 2540; x += 55) {
      const z = ridge.z + 276 - (row * 177) + 130 * Math.sin(x / 480 + row * 0.26)
        - 125 * Math.exp(-(((x - ridge.saddleX) / 250) ** 2));
      ctx.lineTo(mx(x), my(z));
    }
    ctx.strokeStyle = row < 5 ? COLORS.pine : '#31545A';
    ctx.stroke();
  }
  for (const { cx, cz, rx, rz } of [lake, pond]) {
    ctx.beginPath();
    ctx.ellipse(mx(cx), my(cz), rx * 0.098, rz * 0.099, 0, 0, 2 * Math.PI);
    ctx.fillStyle = '#237780';
    ctx.fill();
    ctx.strokeStyle = COLORS.teal;
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.cream;
  ctx.fillRect(mx(runway.x0), my(runway.z) - 3, (runway.x1 - runway.x0) * 0.098, 6);
  const targets = sorties.map(({ zones }) => zones.at(-1));
  ctx.setLineDash([5, 4]);
  targets.forEach(({ x, z }, i) => {
    ctx.beginPath();
    ctx.moveTo(mx(runway.x0), my(runway.z));
    ctx.quadraticCurveTo(mx(x - 600), my(z - 350), mx(x), my(z));
    ctx.strokeStyle = i === selected ? gold : '#A9D3D480';
    ctx.stroke();
  });
  ctx.setLineDash([]);
  targets.forEach(({ x, z }, i) => {
    const glow = ctx.createRadialGradient(mx(x), my(z), 2, mx(x), my(z), 14);
    glow.addColorStop(0, COLORS.orange);
    glow.addColorStop(1, '#C6382D00');
    ctx.fillStyle = glow;
    ctx.fillRect(mx(x) - 14, my(z) - 14, 28, 28);
    ctx.beginPath();
    ctx.arc(mx(x), my(z), i === selected ? 5 : 3, 0, 2 * Math.PI);
    ctx.fillStyle = i === selected ? COLORS.cream : COLORS.orange;
    ctx.fill();
  });
  text(ctx, 'MIRROR TARN', 881, 483, 18, COLORS.cream);
  text(ctx, 'PINE 09', 1080, 481, 18, COLORS.cream);
  ctx.restore();
  text(ctx, 'MOUNTAIN OPERATIONS', 854, 347, 21, COLORS.cream);
  text(ctx, '↑ N', 1179, 347, 18, COLORS.teal);
}

function text(ctx, value, x, y, size, color, width = 1200, face = 'sans-serif') {
  ctx.fillStyle = color;
  ctx.font = 'bold ' + size + 'px ' + face;
  ctx.fillText(value, x, y, width);
}
