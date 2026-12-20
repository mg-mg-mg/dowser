export function createSixSorties() {
  return [
    {
      index: 0, name: 'First Alarm', night: false, timeLimit: 240,
      brief: 'Scoop at Mirror Tarn. Hit F1 on Tarn Isle. Land at Pine 09.',
      radio: ['Scoop Mirror Tarn. F1 on Tarn Isle.', 'F1 on Tarn Isle. Land Pine 09.'],
      start: groundStart(),
      wind: { wx0: 2, wz0: -1, gust: 2 },
      zones: [zone('F1', 380, 96)],
      objectives: [
        objective('scoop', 'SCOOP', 200),
        objective('drop', 'DROP FIRE LINE', 500),
        objective('land', 'LAND PINE 09', 600),
      ],
      landing: {},
    },
    {
      index: 1, name: 'Twin Front', night: false, timeLimit: 120,
      brief: 'F1 on Tarn Isle, F2 east. Drop half on each or scoop again.',
      radio: ['F1 on Tarn Isle. F2 east.', 'Save half for F2.'],
      start: { grounded: false, x: 300, y: 90, z: -100, heading: 90, water: 1, speed: 52, fuel: 100 },
      wind: { wx0: 3, wz0: 2, gust: 3 },
      zones: [zone('F1', 380, 96), zone('F2', 880, 230)],
      objectives: [
        objective('f1', 'F1 CONTAINED', 400),
        objective('f2', 'F2 CONTAINED', 400),
        objective('land', 'LAND PINE 09', 600),
      ],
      landing: {},
    },
    {
      index: 2, name: 'Ridge Crossing', night: false, timeLimit: 300,
      brief: 'Scoop at Mirror Tarn and fly through Raven Saddle to contain F3 before returning to Pine 09.',
      radio: ['F3 is burning on the far side of the ridge.', 'Cross through Raven Saddle with room to climb.'],
      start: groundStart(),
      wind: { wx0: 5, wz0: -4, gust: 5 },
      zones: [zone('F3', 560, 800)],
      objectives: [
        objective('scoop', 'SCOOP', 200),
        objective('saddle', 'RAVEN SADDLE', 200),
        objective('f3', 'F3 CONTAINED', 500),
        objective('land', 'LAND PINE 09', 600),
      ],
      landing: {},
    },
    {
      index: 3, name: 'Night Containment', night: true, timeLimit: 260,
      brief: 'Contain both night fires and land before village damage exceeds 30%.',
      radio: ['Two fronts are closing on Cinder Hollow.', 'The runway lights are on for your return.'],
      start: groundStart(),
      wind: { wx0: 1, wz0: 1, gust: 1.5 },
      zones: [zone('F4a', 1380, 150, 0.015), zone('F4b', 1660, 290, 0.015)],
      objectives: [
        objective('f4a', 'F4a CONTAINED', 400),
        objective('f4b', 'F4b CONTAINED', 400),
        objective('village', 'VILLAGE ≤30% DMG', 300),
        objective('land', 'LAND PINE 09', 600),
      ],
      landing: { villageMaxDamage: 30 },
    },
    {
      index: 4, name: 'Fuel Relay', night: false, timeLimit: 260,
      brief: 'Scoop at Cold Spring, contain F5, and land with at least 5% fuel.',
      radio: ['Cold Spring is your nearest water source.', 'Watch your reserve on the leg back to Pine 09.'],
      start: { grounded: false, x: 2050, y: 95, z: 640, heading: 270, water: 0, speed: 50, fuel: 40 },
      wind: { wx0: 2, wz0: 0, gust: 2 },
      zones: [zone('F5', 2280, 560)],
      objectives: [
        objective('pond', 'COLD SPRING SCOOP', 200),
        objective('f5', 'F5 CONTAINED', 500),
        objective('land', 'LAND FUEL ≥5%', 700),
      ],
      landing: { minFuelPct: 5 },
    },
    {
      index: 5, name: 'Last Stand', night: true, timeLimit: 320,
      brief: 'Hit all three fronts in one streak and land before village damage exceeds 50%.',
      radio: ['Three fronts threaten Cinder Hollow.', 'Keep your streak alive across all three targets.'],
      start: groundStart(),
      wind: { wx0: 4, wz0: 5, gust: 6 },
      zones: [zone('F6a', 1400, 330, 0.01), zone('F6b', 1660, 120, 0.01), zone('F6c', 1420, 120, 0.01)],
      objectives: [
        objective('streak', 'F6a·b·c 3 HIT STREAK', 500),
        objective('village', 'VILLAGE SURVIVES', 300),
        objective('land', 'LAND PINE 09', 800),
      ],
      landing: { villageSurviveMax: 50 },
    },
  ];
}

function groundStart() {
  return { grounded: true, x: 1000, y: 12, z: 0, heading: 90, water: 0, speed: 0, fuel: 100 };
}

function zone(id, x, z, spreadPerSec = 0) {
  return { id, label: id, x, z, r: 45, intensity: 0.5, spreadPerSec };
}

function objective(id, label, reward) {
  return { id, label, reward };
}
