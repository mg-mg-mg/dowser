export function drawArtificialHorizon(ctx, cx, cy, r, pitchDeg, bankDeg) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 2 * Math.PI);
  ctx.clip();

  ctx.save();
  ctx.rotate(-bankDeg * Math.PI / 180);
  const horizon = 2 * pitchDeg;
  ctx.fillStyle = '#2F7EA6';
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.fillStyle = '#6B4A2A';
  ctx.fillRect(-r, horizon, 2 * r, Math.max(0, r - horizon));
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, horizon);
  ctx.lineTo(r, horizon);
  for (let pitch = -30; pitch <= 30; pitch += 10) {
    if (pitch === 0) continue;
    const y = horizon - 2 * pitch;
    const width = r * (pitch % 20 === 0 ? 0.39 : 0.25);
    ctx.moveTo(-width, y + 3);
    ctx.lineTo(-width, y);
    ctx.lineTo(width, y);
    ctx.lineTo(width, y + 3);
  }
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#FFF1C9';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const angle of [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60]) {
    const radians = angle * Math.PI / 180;
    const x = Math.sin(radians), y = -Math.cos(radians);
    const start = r * (angle % 30 === 0 ? 0.75 : 0.81);
    ctx.moveTo(x * start, y * start);
    ctx.lineTo(x * r * 0.94, y * r * 0.94);
  }
  ctx.stroke();

  ctx.fillStyle = '#FFF1C9';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.74);
  ctx.lineTo(-r * 0.11, -r * 0.94);
  ctx.lineTo(r * 0.11, -r * 0.94);
  ctx.fill();
  ctx.strokeStyle = '#FFD17A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-r * 0.63, 0);
  ctx.lineTo(-r * 0.21, 0);
  ctx.lineTo(-r * 0.21, r * 0.11);
  ctx.moveTo(r * 0.63, 0);
  ctx.lineTo(r * 0.21, 0);
  ctx.lineTo(r * 0.21, r * 0.11);
  ctx.stroke();
  ctx.fillStyle = '#101D2B';
  ctx.fillRect(-r * 0.37, r * 0.66, r * 0.74, r * 0.20);
  ctx.fillStyle = '#FFF1C9';
  ctx.beginPath();
  ctx.arc(0, r * 0.76, r * 0.075, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
}
