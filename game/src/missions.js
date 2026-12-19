// missions.js — the five-delivery courier route: cargo, wind, dusk, rings.
// Each leg leaves from where the last one landed, so the route walks the
// whole archipelago northward as the light fails.

import { ISLANDS, forwardVector } from "./terrain.js";

export const MISSIONS = [
  {
    from: 0, to: 1, cargo: "fresh bread & mail", wind: 4, windFrom: 2.6,
    dusk: 0.08, reward: 400, note: "Short hop to Tern Cay. Learn the rings.",
  },
  {
    from: 1, to: 2, cargo: "clinic supplies", wind: 9, windFrom: 3.4,
    dusk: 0.3, reward: 650, note: "Crosswind off the west. Brine Hollow strip is narrow.",
  },
  {
    from: 2, to: 3, cargo: "lamp oil & letters", wind: 13, windFrom: 1.9,
    dusk: 0.52, reward: 900, note: "Long over-water leg to Gullrest. Watch the fuel.",
  },
  {
    from: 3, to: 4, cargo: "engine parts", wind: 17, windFrom: 4.1,
    dusk: 0.76, reward: 1250, note: "Gusts around Ember Isle. Short strip, steep hill.",
  },
  {
    from: 4, to: 5, cargo: "the lighthouse lens", wind: 21, windFrom: 2.2,
    dusk: 0.95, reward: 1800, note: "Dusk delivery to Far Lantern. Land by the beacon.",
  },
];

export function missionRoute(mission) {
  const from = ISLANDS[mission.from];
  const to = ISLANDS[mission.to];
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  return {
    from, to,
    distance: Math.hypot(dx, dz),
    bearing: Math.atan2(dx, -dz),
  };
}

// Three glowing rings strung along the leg, offset so the pilot must steer,
// not just point and wait. Threading one pays score and a fuel sip.
export function buildRingsForMission(missionIndex) {
  const mission = MISSIONS[missionIndex];
  const route = missionRoute(mission);
  const f = forwardVector(route.bearing);
  const side = { x: -f.z, z: f.x };
  const offsets = [-420, 380, -160];
  const heights = [430, 560, 380];
  return offsets.map((offset, i) => {
    const t = 0.28 + i * 0.22;
    return {
      x: route.from.x + (route.to.x - route.from.x) * t + side.x * offset,
      z: route.from.z + (route.to.z - route.from.z) * t + side.z * offset,
      y: heights[i] + missionIndex * 22,
      radius: 105 - missionIndex * 7,
      facing: route.bearing,
      taken: false,
      index: i,
    };
  });
}

export function landingGrade(verticalSpeedFpm, speedKnots, centrelineError) {
  if (verticalSpeedFpm > -180 && speedKnots < 78 && centrelineError < 16) {
    return { label: "SILK LANDING", bonus: 350 };
  }
  if (verticalSpeedFpm > -420 && speedKnots < 95) {
    return { label: "FIRM ARRIVAL", bonus: 180 };
  }
  return { label: "HEAVY TOUCHDOWN", bonus: 60 };
}

export function scoreBreakdown(state) {
  return [
    ["Deliveries", state.score.deliveries],
    ["Rings threaded", state.score.rings],
    ["Landing quality", state.score.landings],
    ["Fuel saved", state.score.fuelBonus],
    ["Damage penalty", -state.score.damagePenalty],
  ];
}
