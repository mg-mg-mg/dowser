export function createAshcrownRange() {
  return {
    waterLevel: 12,
    lake: { cx: -200, cz: 0, rx: 950, rz: 620, name: 'Mirror Tarn' },
    island: { x: 380, z: 96, rx: 100, rz: 85, height: 30, name: 'Tarn Isle' },
    pond: { cx: 2050, cz: 640, rx: 180, rz: 130, name: 'Cold Spring' },
    ridge: {
      z: 680, sigma: 240, height: 210, x0: -900, x1: 1100,
      saddleX: 560, saddleSigma: 90, saddleCut: 0.45,
    },
    hills: { z: -560, sigma: 200, height: 70 },
    cliff: { x0: -900, x1: -1250, height: 90 },
    runway: {
      x0: 980, x1: 1740, z: 0, halfWidth: 23, length: 760, y: 12,
      flatHalfWidth: 60, flatX0: 940, flatX1: 1780, flatMargin: 80,
    },
    village: { x: 1520, z: 210, radius: 95, flatRadius: 70, blendRadius: 110, height: 18 },
    saddle: { x: 560, z: 680, passRadius: 120 },
  };
}
