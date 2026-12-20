export function advanceFireFronts(mission, dt) {
  const { village } = mission;
  for (const zone of mission.fireZones) {
    zone.burning = zone.intensity > 0.05;
    if (!zone.burning) continue;

    zone.intensity = Math.min(1, zone.intensity + zone.spreadPerSec * dt);
    if (Math.hypot(zone.x - village.x, zone.z - village.z) <= 260) {
      village.damage += 6 * zone.spreadPerSec * dt;
    }
  }
  village.damage = Math.min(100, village.damage);
  return village.damage;
}
