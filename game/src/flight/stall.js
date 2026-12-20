export function resolveStall(plane, perf, dt) {
  const { V, theta, phi, grounded } = plane;
  const bankLift = Math.max(Math.cos(phi * Math.PI / 180), 0.35);
  const vs = perf.stallMs / Math.sqrt(bankLift) + 0.14 * Math.max(theta, 0);
  plane.stallWarn = !grounded && V < vs + 3;
  if (!grounded && V < vs) plane.stalled = true;
  else if (V >= vs + 3 && theta <= 2) plane.stalled = false;
  return { vs, warning: plane.stallWarn, stalled: plane.stalled };
}
