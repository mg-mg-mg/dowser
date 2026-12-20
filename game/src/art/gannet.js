export function drawGannetBomber(ctx, cx, cy, scale, plane, state) {
  const { phi = 0, gear, water = 0, throttle = 0, tankRelease, t = 0, fuel = 100 } = plane ?? {};
  const { navy, crimson, cream, teal, spray, white } = COLORS;
  const time = state?.t ?? t;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(phi * Math.PI / 180 * 0.35);
  ctx.scale(scale / 430, scale / 430);
  ctx.lineJoin = 'round';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    if (gear === 1) {
      line(ctx, [26, 23, 43, 49, 48, 61], '#819294', 6);
      oval(ctx, 48, 60, 7, 12, navy);
      oval(ctx, 49, 60, 3, 5, '#7e8381');
    }
    shape(ctx, [177, -15, 185, 12, 189, 35, 184, 39, 179, 18, 173, -9], '#9a6555', navy);
    shape(ctx, [175, 20, 183, 16, 193, 26, 194, 44, 183, 51, 174, 45, 172, 33], crimson, navy);
    shape(ctx, [175, 22, 183, 17, 191, 25, 189, 34, 173, 34], cream);
    line(ctx, [174, 41, 183, 46, 192, 41], '#ffa26d', 1.8);

    shape(ctx, [9, -28, 69, -28, 169, -19, 205, -13, 215, -2, 203, 8,
      87, 23, 22, 18], '#58494a', navy, 3);
    shape(ctx, [9, -32, 65, -31, 174, -22, 207, -15, 214, -7, 198, 1, 89, 14, 18, 13], cream);
    shape(ctx, [16, -31, 47, -31, 54, 13, 19, 13], crimson);
    shape(ctx, [171, -22, 207, -15, 214, -7, 198, 1, 180, 3], crimson);
    shape(ctx, [55, -30, 171, -21, 177, -16, 55, -25], '#fffbe4');
    shape(ctx, [89, 9, 193, -2, 199, 3, 89, 17 + side * phi * 0.11], '#ddc9a7', '#9b8170');
    line(ctx, [92, -28, 95, 9, 89, 17, 28, 13], '#b49d83', 1.2);
    line(ctx, [158, -23, 165, 2], '#b49d83', 1);
    for (let i = 0; i < 10; i++) oval(ctx, 64 + i * 13, 6 - i * 0.75, 0.9, 0.9, '#958675');
    oval(ctx, 208, -7, 4.6, 3, side < 0 ? '#ff6552' : '#76e5a2');
    oval(ctx, 209, -8, 1.8, 1.2, white);

    shape(ctx, [66, -42, 82, -45, 96, -34, 93, -2, 88, 15, 76, 22, 64, 12, 61, -15],
      '#81372f', navy, 2.4);
    shape(ctx, [65, -38, 80, -44, 91, -33, 88, -7, 79, 8, 66, 4], crimson);
    shape(ctx, [68, -36, 80, -39, 88, -31, 86, -21, 65, -20], cream);
    line(ctx, [66, -16, 70, 4, 76, 11], '#ed806b', 2);

    ctx.save();
    ctx.translate(77, -42);
    ctx.scale(1, 0.63);
    ctx.globalAlpha = 0.23;
    oval(ctx, 0, 0, 36, 36, navy);
    ctx.globalAlpha = 0.38;
    ctx.beginPath();
    ctx.arc(0, 0, 33, 0, 2 * Math.PI);
    ctx.lineWidth = 2;
    ctx.strokeStyle = cream;
    ctx.stroke();
    ctx.rotate(time * (fuel > 0 ? 14 + 42 * throttle : 2) + side * 1.4);
    for (let blade = 0; blade < 3; blade++) {
      ctx.rotate(2 * Math.PI / 3);
      shape(ctx, [-2, 3, 0, -29, 6, -33, 9, -29, 4, -3], navy);
      shape(ctx, [0, -25, 1, -30, 6, -33, 9, -29, 8, -25], cream);
    }
    ctx.globalAlpha = 1;
    oval(ctx, 0, 0, 6, 8, '#81372f');
    oval(ctx, 0, -3, 3, 4, cream);
    ctx.restore();
    ctx.restore();
  }
  shape(ctx, [-19, -48, -7, -62, 9, -62, 22, -45, 25, 1, 18, 42, 7, 79,
    -7, 79, -21, 45, -27, 5], crimson, navy, 3);
  shape(ctx, [-19, -37, -11, -57, 8, -58, 19, -42, 18, 15, 10, 45, -12, 47, -21, 9], '#e75d46');
  shape(ctx, [-20, -16, -14, 27, -6, 64, -8, 77, -20, 48, -26, 8], '#87332d');
  line(ctx, [21, -9, 20, 17, 12, 51, 6, 66], '#ffa37b', 2.2);
  shape(ctx, [-18, -36, -10, -49, 9, -49, 18, -36, 12, -25, -12, -25], '#294b58', navy, 2);
  line(ctx, [-13, -35, -5, -45, 8, -45], spray, 1.5);
  line(ctx, [0, -48, 0, -26], '#aaa695', 2);

  shape(ctx, [-13, -4, 16, -10, 17, 14, -10, 22], navy, '#f4b38f', 2);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = teal;
  const level = Math.max(0, Math.min(1, water)) * 32;
  ctx.fillRect(-14, 22 - level, 32, level);
  if (level > 0) line(ctx, [-14, 22 - level, 18, 19 - level], spray, 1.8);
  line(ctx, [-9, 3, 4, -2, 12, -3], '#658789', 1.5);
  ctx.restore();

  if (tankRelease?.length) {
    shape(ctx, [-16, 24, 15, 21, 12, 44, -13, 46], navy);
    shape(ctx, [-15, 25, -7, 44, -20, 43, -27, 32], '#9f382f', navy);
    shape(ctx, [15, 22, 26, 28, 21, 41, 10, 45], '#e75d46', navy);
  } else {
    line(ctx, [-13, 26, 14, 22, 11, 43, -10, 46, -13, 26], '#923b32', 1.5);
  }
  shape(ctx, [-6, 60, -46, 64, -51, 71, -32, 74, 0, 72, 30, 75, 49, 70, 43, 63, 6, 58],
    cream, navy, 2);
  line(ctx, [-45, 70, -12, 69 + phi * 0.085, 0, 70, 39, 69 - phi * 0.085], '#a48473', 1.5);
  shape(ctx, [-9, 65, -5, 49, -1, 30, 10, 28, 18, 36, 9, 53, 6, 73, 1, 82, -8, 77], crimson, navy, 2);
  shape(ctx, [-4, 50, 0, 31, 10, 29, 17, 35, 10, 42, 1, 42], cream);
  line(ctx, [5, 46, 0, 46, -1, 52, 4, 52, 5, 49, 2, 49], cream, 1);
  line(ctx, [9, 45, 6, 49, 11, 49, 10, 44, 9, 52], cream, 1);
  oval(ctx, 0, 79, 3.3, 2.5, white);
  ctx.restore();
}

import { COLORS } from './landscape.js';
import { projectWorldPoint } from './projection.js';
import { sampleTerrainHeight } from '../world/terrain.js';

export function drawAircraftShadow(ctx, camera, plane) {
  if (!plane) return;
  const y = sampleTerrainHeight(plane.x, plane.z);
  const agl = plane.y - y;
  if (!(agl >= 0 && agl < 150)) return;
  const p = projectWorldPoint(camera, plane.x + agl * 0.24, y + 0.1, plane.z - agl * 0.16);
  if (!p.visible) return;
  ctx.save();
  ctx.globalAlpha = 0.36 * (1 - agl / 150);
  oval(ctx, p.x, p.y, Math.min(230, p.scale * 11), Math.min(31, p.scale * 2.1), COLORS.navy);
  ctx.restore();
}

function trace(ctx, xy) {
  ctx.beginPath();
  ctx.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i + 1]);
}

function shape(ctx, xy, fill, stroke, width = 1) {
  trace(ctx, xy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function line(ctx, xy, color, width) {
  trace(ctx, xy);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function oval(ctx, x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}
