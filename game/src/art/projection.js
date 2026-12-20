export function projectWorldPoint(camera, wx, wy, wz) {
  const { x, y, z, yaw, pitch, focal, cx, cy, near } = camera;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const dx = wx - x, dy = wy - y, dz = wz - z;
  const along = dx * sin + dz * cos;
  const depth = along * Math.cos(pitch) + dy * Math.sin(pitch);
  const up = dy * Math.cos(pitch) - along * Math.sin(pitch);
  const scale = focal / (depth || Number.EPSILON);
  return { x: cx + (dx * cos - dz * sin) * scale, y: cy - up * scale,
    depth, scale, visible: depth >= near };
}

export function createChaseCamera(plane = {}) {
  const yaw = (plane.psi ?? 0) * Math.PI / 180;
  return {
    x: (plane.x ?? 0) - 30 * Math.sin(yaw), y: (plane.y ?? 12) + 10,
    z: (plane.z ?? 0) - 30 * Math.cos(yaw), yaw, pitch: -7 * Math.PI / 180,
    roll: 0, focal: 830, cx: 640, cy: 400, near: 0.5,
  };
}

export function projectPolyline(camera, points, near = camera.near) {
  const projected = [];
  let previous, last;
  for (const point of points) {
    const next = projectWorldPoint(camera, point.x, point.y, point.z);
    if (last && (last.depth >= near) !== (next.depth >= near)) {
      const t = (near - last.depth) / (next.depth - last.depth);
      if (t > 0 && t < 1) {
        const edge = projectWorldPoint(camera, previous.x + (point.x - previous.x) * t,
          previous.y + (point.y - previous.y) * t, previous.z + (point.z - previous.z) * t);
        projected.push({ x: edge.x, y: edge.y });
      }
    }
    if (next.depth >= near) projected.push({ x: next.x, y: next.y });
    previous = point;
    last = next;
  }
  return projected;
}
