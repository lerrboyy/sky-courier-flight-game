// terrain.js — seeded archipelago: islands, runways, trees, houses, clouds.
// Every decorative scatter comes from one seeded generator, so the world is
// identical on every load and every machine.

export function makeSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export const WORLD_SEED = 20261219;

// heading: radians, 0 = north (-z), positive turns toward east (+x).
export const ISLANDS = [
  { id: 0, name: "Port Saffron", x: 0, z: 0, radius: 1150, peak: 314, runwayHeading: 0, runwayLength: 1020, runwayWidth: 96, elevation: 30, hue: 96 },
  { id: 1, name: "Tern Cay", x: 2800, z: -5400, radius: 880, peak: 243, runwayHeading: 0.42, runwayLength: 880, runwayWidth: 88, elevation: 26, hue: 104 },
  { id: 2, name: "Brine Hollow", x: -4500, z: -10200, radius: 1020, peak: 390, runwayHeading: -0.52, runwayLength: 800, runwayWidth: 84, elevation: 34, hue: 88 },
  { id: 3, name: "Gullrest", x: 5600, z: -14800, radius: 940, peak: 327, runwayHeading: 0.94, runwayLength: 720, runwayWidth: 80, elevation: 28, hue: 112 },
  { id: 4, name: "Ember Isle", x: -2100, z: -20600, radius: 1080, peak: 484, runwayHeading: 0.16, runwayLength: 660, runwayWidth: 76, elevation: 40, hue: 74 },
  { id: 5, name: "Far Lantern", x: 4900, z: -26400, radius: 960, peak: 361, runwayHeading: -0.72, runwayLength: 600, runwayWidth: 72, elevation: 32, hue: 98 },
  // Decorative islets (no strip): landmarks to navigate by.
  { id: 6, name: "Pebble", x: -2600, z: -3600, radius: 520, peak: 175, runwayHeading: 0, runwayLength: 0, runwayWidth: 0, elevation: 18, hue: 100 },
  { id: 7, name: "Two Sisters", x: 6400, z: -9200, radius: 640, peak: 224, runwayHeading: 0, runwayLength: 0, runwayWidth: 0, elevation: 20, hue: 108 },
  { id: 8, name: "Salt Tooth", x: -7200, z: -16200, radius: 580, peak: 399, runwayHeading: 0, runwayLength: 0, runwayWidth: 0, elevation: 22, hue: 84 },
  { id: 9, name: "Moth Rock", x: 1800, z: -23200, radius: 470, peak: 163, runwayHeading: 0, runwayLength: 0, runwayWidth: 0, elevation: 16, hue: 116 },
  { id: 10, name: "Westwatch", x: -9800, z: -7000, radius: 760, peak: 285, runwayHeading: 0, runwayLength: 0, runwayWidth: 0, elevation: 24, hue: 92 },
  { id: 11, name: "Calm Shallows", x: 9800, z: -19800, radius: 820, peak: 133, runwayHeading: 0, runwayLength: 0, runwayWidth: 0, elevation: 14, hue: 120 },
];

export function forwardVector(heading) {
  return { x: Math.sin(heading), z: -Math.cos(heading) };
}

export function rightVector(heading) {
  return { x: Math.cos(heading), z: Math.sin(heading) };
}

export function runwayEndpoints(island) {
  const f = forwardVector(island.runwayHeading);
  const half = island.runwayLength / 2;
  return {
    start: { x: island.x - f.x * half, z: island.z - f.z * half },
    end: { x: island.x + f.x * half, z: island.z + f.z * half },
  };
}

// Local coordinates of a world point in an island runway's frame.
export function runwayLocal(island, x, z) {
  const f = forwardVector(island.runwayHeading);
  const r = rightVector(island.runwayHeading);
  const dx = x - island.x;
  const dz = z - island.z;
  return { along: dx * f.x + dz * f.z, across: dx * r.x + dz * r.z };
}

export function isOnRunway(island, x, z, margin = 0) {
  if (!island.runwayLength) return false;
  const local = runwayLocal(island, x, z);
  return Math.abs(local.along) <= island.runwayLength / 2 + margin &&
    Math.abs(local.across) <= island.runwayWidth / 2 + margin;
}

function islandHeight(island, x, z) {
  const dx = x - island.x;
  const dz = z - island.z;
  const dist = Math.hypot(dx, dz);
  if (dist >= island.radius) return 0;
  const t = dist / island.radius;
  // Broad dome with a shoulder, so coasts read as beaches not cliffs.
  let h = island.peak * Math.pow(1 - t * t, 1.35) + island.elevation * (1 - t);
  // Flatten a shelf for the strip and its apron.
  if (island.runwayLength) {
    const local = runwayLocal(island, x, z);
    // The flat shelf extends well past both thresholds, carving an approach
    // valley so a normal glide slope never meets the hillside first.
    const alongT = Math.abs(local.along) / (island.runwayLength / 2 + 560);
    const acrossT = Math.abs(local.across) / (island.runwayWidth / 2 + 250);
    const shelf = Math.max(alongT, acrossT);
    if (shelf < 1) {
      const blend = shelf < 0.58 ? 0 : (shelf - 0.58) / 0.42;
      h = island.elevation * (1 - blend) + h * blend;
    }
  }
  return h;
}

export function terrainHeightAt(x, z) {
  let best = 0;
  for (const island of ISLANDS) {
    const dx = x - island.x;
    const dz = z - island.z;
    if (dx * dx + dz * dz > island.radius * island.radius) continue;
    const h = islandHeight(island, x, z);
    if (h > best) best = h;
  }
  return best;
}

export function nearestIsland(x, z) {
  let best = null;
  let bestDist = Infinity;
  for (const island of ISLANDS) {
    const d = Math.hypot(x - island.x, z - island.z);
    if (d < bestDist) { bestDist = d; best = island; }
  }
  return { island: best, distance: bestDist };
}

// --- Seeded scenery -------------------------------------------------------

function scatterTrees() {
  const rand = makeSeededRandom(WORLD_SEED ^ 0x7ee5);
  const trees = [];
  for (const island of ISLANDS) {
    const count = Math.round(island.radius / 7);
    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = island.radius * (0.18 + rand() * 0.68);
      const x = island.x + Math.cos(angle) * dist;
      const z = island.z + Math.sin(angle) * dist;
      if (isOnRunway(island, x, z, 130)) continue;
      const y = islandHeight(island, x, z);
      if (y < island.elevation + 6) continue;
      trees.push({ x, z, y, size: 19 + rand() * 17, tone: rand(), islandId: island.id });
    }
  }
  return trees;
}

function scatterHouses() {
  const rand = makeSeededRandom(WORLD_SEED ^ 0x40a5e);
  const houses = [];
  for (const island of ISLANDS) {
    if (!island.runwayLength) continue;
    const r = rightVector(island.runwayHeading);
    const f = forwardVector(island.runwayHeading);
    for (let i = 0; i < 14; i++) {
      const along = (rand() - 0.5) * island.runwayLength * 1.15;
      const side = (rand() < 0.5 ? -1 : 1) * (island.runwayWidth / 2 + 90 + rand() * 260);
      const x = island.x + f.x * along + r.x * side;
      const z = island.z + f.z * along + r.z * side;
      const y = islandHeight(island, x, z);
      if (y < 8) continue;
      houses.push({ x, z, y, size: 15 + rand() * 13, roof: rand(), islandId: island.id });
    }
  }
  return houses;
}

function scatterClouds() {
  const rand = makeSeededRandom(WORLD_SEED ^ 0xc10d);
  const clouds = [];
  for (let i = 0; i < 90; i++) {
    clouds.push({
      x: (rand() - 0.5) * 30000,
      z: 4000 - rand() * 34000,
      y: 620 + rand() * 520,
      size: 260 + rand() * 520,
      puffs: 4 + Math.floor(rand() * 4),
      seed: rand() * 100,
    });
  }
  return clouds;
}

function scatterSunGlints() {
  const rand = makeSeededRandom(WORLD_SEED ^ 0x6117);
  const glints = [];
  for (let i = 0; i < 420; i++) {
    glints.push({
      x: (rand() - 0.5) * 32000,
      z: 5000 - rand() * 36000,
      length: 30 + rand() * 90,
      phase: rand() * Math.PI * 2,
    });
  }
  return glints;
}

export const TREES = scatterTrees();
export const HOUSES = scatterHouses();
export const CLOUDS = scatterClouds();
export const SUN_GLINTS = scatterSunGlints();

// Lighthouse stands on the headland of the final island and Port Saffron.
export const LIGHTHOUSES = [
  { x: ISLANDS[0].x - 780, z: ISLANDS[0].z - 620, islandId: 0 },
  { x: ISLANDS[5].x + 560, z: ISLANDS[5].z - 480, islandId: 5 },
  { x: ISLANDS[4].x + 720, z: ISLANDS[4].z + 300, islandId: 4 },
].map((l) => ({ ...l, y: terrainHeightAt(l.x, l.z) }));
