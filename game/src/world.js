// The rescue valley: a frozen lake strip between two snow ridges, a
// glacier shoulder to the north and a dark fjord arm to the west.
// Terrain is an analytic height field, so collision, the ground mesh and
// the minimap all read exactly the same ground.
import { clamp, makeRandom } from "./random.js";

export const RUNWAY = { x: 0, z: 0, length: 980, width: 64, heading: 0 };

const PEAKS = [
  { x: -1750, z: 1500, h: 760, r: 950 }, { x: 1850, z: 1100, h: 820, r: 1000 },
  { x: -1950, z: -700, h: 700, r: 900 }, { x: 1750, z: -1300, h: 640, r: 850 },
  { x: -700, z: 3200, h: 900, r: 1200 }, { x: 900, z: 3400, h: 980, r: 1250 },
  { x: 0, z: -2900, h: 420, r: 1100 }, { x: -2600, z: 300, h: 880, r: 1100 },
  { x: 2650, z: 200, h: 920, r: 1150 },
];

export function terrainHeight(x, z) {
  let h = 14 + 10 * Math.sin(x / 420) * Math.cos(z / 510)
    + 7 * Math.sin((x + z) / 260);
  const ridge = Math.max(0, Math.abs(x) - 1180) / 1550;
  h += ridge * ridge * 640;
  const north = Math.max(0, z - 2400) / 1100;
  h += north * north * 620;
  const south = Math.max(0, -z - 2100) / 1200;
  h += south * south * 360;
  for (const peak of PEAKS) {
    const dx = x - peak.x, dz = z - peak.z;
    const d2 = (dx * dx + dz * dz) / (peak.r * peak.r);
    if (d2 < 4) h += peak.h * Math.exp(-d2 * 1.65);
  }
  // Flatten the frozen-lake basin that holds the strip and the village.
  const basin = clamp(1 - Math.hypot(x / 780, (z - 60) / 1250), 0, 1);
  const flat = basin * basin * (3 - 2 * basin);
  return Math.min(980, h * (1 - flat) + 2 * flat);
}

// The frozen river ribbon that snakes down the west side of the valley.
export function riverCentreX(z) {
  return -560 + 210 * Math.sin(z / 760) + 70 * Math.sin(z / 310);
}

export function isOnRunway(x, z, margin = 0) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + margin
    && Math.abs(z - RUNWAY.z) <= RUNWAY.length / 2 + margin;
}

// Eight rescue beacons. Each ring hangs over a stranded party's flare;
// threading it in order drops the supply pod and lights the next flare.
export const RINGS = [
  { x: 60, y: 205, z: 1050, name: "Lake flare" },
  { x: 760, y: 300, z: 1750, name: "East shoulder" },
  { x: 1420, y: 380, z: 950, name: "Weather mast" },
  { x: 1280, y: 330, z: -60, name: "Ski patrol" },
  { x: 560, y: 265, z: -900, name: "South camp" },
  { x: -420, y: 285, z: -1250, name: "River bend" },
  { x: -1220, y: 395, z: -520, name: "Fjord lookout" },
  { x: -860, y: 330, z: 720, name: "Aurora gate" },
].map((ring, i, all) => {
  const prev = i === 0 ? { x: 0, z: 0 } : all[i - 1];
  const next = i === all.length - 1 ? { x: 0, z: -900 } : all[i + 1];
  const dx = next.x - prev.x, dz = next.z - prev.z;
  const len = Math.hypot(dx, dz) || 1;
  return { ...ring, radius: 58, nx: dx / len, nz: dz / len };
});

export function buildScenery(seed) {
  const rand = makeRandom(seed);
  const pines = [];
  for (let i = 0; i < 520 && pines.length < 330; i++) {
    const x = (rand() * 2 - 1) * 2400;
    const z = (rand() * 2 - 1) * 2600 + 250;
    if (isOnRunway(x, z, 130)) continue;
    if (Math.abs(x - riverCentreX(z)) < 95) continue;
    const h = terrainHeight(x, z);
    if (h > 430) continue;
    pines.push({ x, z, h, s: 15 + rand() * 17, tone: rand() });
  }
  const cabins = [];
  const cabinSpots = [
    [210, -620], [285, -520], [230, -390], [-260, -560], [-330, -430],
    [360, 420], [-380, 300], [300, 640], [-300, 820], [430, -80],
  ];
  for (const [x, z] of cabinSpots) {
    cabins.push({ x, z, h: terrainHeight(x, z), s: 26 + rand() * 10, rot: rand() * 0.9 - 0.45 });
  }
  const stars = [];
  for (let i = 0; i < 260; i++) {
    stars.push({ a: rand() * Math.PI * 2, e: 0.08 + rand() * 0.85, s: 0.6 + rand() * 1.7, tw: rand() * 6.28 });
  }
  const lamps = [];
  for (let z = -RUNWAY.length / 2; z <= RUNWAY.length / 2; z += 82) {
    lamps.push({ x: -RUNWAY.width / 2 - 9, z }, { x: RUNWAY.width / 2 + 9, z });
  }
  return { pines, cabins, stars, lamps };
}
