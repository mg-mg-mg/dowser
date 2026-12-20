export function judgeTouchdown(contact, runway) {
  const { x, z, V, w, phi, psi, gear, stalled } = contact;
  const speedKt = V * 1.94384;
  const sink = Math.max(0, -w);
  const error09 = Math.abs(wrapDeg(psi - 90));
  const error27 = Math.abs(wrapDeg(psi - 270));
  const dirErr = Math.min(error09, error27);
  const offset = Math.abs(z);
  const onRunway = runway.isOnRunway(x, z);
  const bank = Math.abs(phi);
  let reason = null;
  if (!onRunway) reason = 'OFF RUNWAY';
  else if (gear !== 1) reason = 'GEAR UP';
  else if (stalled) reason = 'STALL';
  else if (speedKt < 65 || speedKt > 95) reason = 'SPEED';
  else if (sink > 3.5) reason = 'SINK';
  else if (bank > 10) reason = 'BANK';
  else if (dirErr > 15) reason = 'HEADING';

  const crash = !onRunway || sink > 4.5 || bank > 20 || dirErr > 30;
  const L = Math.max(0, Math.min(1, 1 - 0.45 * (sink / 3.5)
    - 0.30 * (offset / 23) - 0.25 * (dirErr / 15)));
  const heading = dirErr <= 15 ? (error09 <= error27 ? '09' : '27') : null;
  return { ok: reason === null, crash, reason, L, hard: sink > 2.6, speedKt, sink, offset, dirErr, heading };
}

function wrapDeg(degrees) {
  return ((degrees % 360 + 540) % 360) - 180;
}
