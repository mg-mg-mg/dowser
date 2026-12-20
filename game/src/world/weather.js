export function updateMountainWeather(weather, dt) {
  weather.timeOfDay += dt;
  return weather;
}

export function createMountainWeather(sortieDef, seed) {
  const { wx0, wz0, gust } = sortieDef.wind;
  const night = Boolean(sortieDef.night);
  const phase = ((Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32 * (2 * Math.PI);
  return {
    wx0, wz0, gust, phase, night, seed,
    fog: night ? 0.72 : 0.55,
    cloud: night ? 0.2 : 0.45,
    timeOfDay: 0,
  };
}
