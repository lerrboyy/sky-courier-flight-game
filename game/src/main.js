// main.js — Sky Courier game loop: screens, mission flow, ring threading,
// landing outcomes, score. Rendering lives in scene-render.js + hud.js,
// physics in flight-model.js, the world in terrain.js + missions.js.

import { ISLANDS, forwardVector } from "./terrain.js";
import { MISSIONS, buildRingsForMission } from "./missions.js";
import { createPlaneOnRunway, stepFlight } from "./flight-model.js";
import { createControls } from "./input.js";
import { CourierAudio } from "./audio.js";
import { drawScene } from "./scene-render.js";
import {
  drawHud, drawTitleScreen, drawPauseScreen,
  drawDeliveryScreen, drawCrashScreen, drawVictoryScreen,
} from "./hud.js";

const canvas = document.getElementById("sky-canvas");
const ctx = canvas.getContext("2d");
const audio = new CourierAudio();

const state = {
  screen: "title", // title | flying | paused | delivered | crashed | victory
  viewMode: "chase",
  missionIndex: 0,
  mission: MISSIONS[0],
  rings: buildRingsForMission(0),
  plane: createPlaneOnRunway(ISLANDS[0]),
  dusk: MISSIONS[0].dusk,
  timeSeconds: 0,
  message: "",
  messageUntil: 0,
  score: { deliveries: 0, rings: 0, landings: 0, fuelBonus: 0, damagePenalty: 0 },
  totalScore: 0,
  deliveriesDone: 0,
  legRingScore: 0,
  pendingLanding: null,
  lastDeliveryText: "",
  lastLandingText: "",
  nextMissionText: "",
  crashCause: "",
  shotMode: false,
};

function refreshTotalScore() {
  const s = state.score;
  state.totalScore = s.deliveries + s.rings + s.landings + s.fuelBonus - s.damagePenalty;
}

function showMessage(text, seconds = 2.6) {
  state.message = text;
  state.messageUntil = state.timeSeconds + seconds;
}

function setupLeg(missionIndex) {
  state.missionIndex = missionIndex;
  state.mission = MISSIONS[missionIndex];
  state.rings = buildRingsForMission(missionIndex);
  state.plane = createPlaneOnRunway(ISLANDS[state.mission.from]);
  state.dusk = state.mission.dusk;
  state.legRingScore = 0;
  state.pendingLanding = null;
  refreshTotalScore();
}

function startRoute() {
  state.score = { deliveries: 0, rings: 0, landings: 0, fuelBonus: 0, damagePenalty: 0 };
  state.deliveriesDone = 0;
  setupLeg(0);
  state.screen = "flying";
  showMessage("Throttle up with W — rotate at 70 knots", 4);
}

function restartLeg() {
  state.score.rings -= state.legRingScore;
  setupLeg(state.missionIndex);
  state.screen = "flying";
  showMessage("Fresh plane on the strip. W for throttle.", 3.5);
}

const CRASH_CAUSES = {
  "crash-sea": "You hit the sea too fast. The parcels are fish food now.",
  "ditched": "A gentle ditching, but the cargo office still wants its plane back.",
  "crash-terrain": "The hillside arrived before the runway did.",
  "rough-landing": "Down in the rough and bogged to the axles.",
  "crash-runway-angle": "You crossed the strip sideways and ground-looped.",
  "crash-hard": "That arrival bent the undercarriage beyond arguing with.",
};

function handleFlightEvents(events) {
  for (const event of events) {
    if (event === "airborne") {
      showMessage("Airborne — follow the green beacon", 2.4);
    } else if (event === "stall") {
      audio.stallWarble();
      showMessage("STALL!", 1.6);
    } else if (event === "fuel-empty") {
      showMessage("Engine silent — glide!", 3);
    } else if (event.startsWith("damage:")) {
      state.score.damagePenalty += 120;
      refreshTotalScore();
      showMessage("Airframe bent — damage penalty", 2.6);
    } else if (event.startsWith("landed:")) {
      const [, islandId, gradeLabel, bonus] = event.split(":");
      audio.landingThud();
      state.pendingLanding = {
        islandId: Number(islandId),
        gradeLabel,
        bonus: Number(bonus),
      };
      showMessage(`${gradeLabel} — brake to a stop`, 3);
    } else if (CRASH_CAUSES[event]) {
      audio.crashNoise();
      state.crashCause = CRASH_CAUSES[event];
      state.screen = "crashed";
    }
  }
}

function checkRingThreading(previous) {
  for (const ring of state.rings) {
    if (ring.taken) continue;
    const f = forwardVector(ring.facing);
    const before = (previous.x - ring.x) * f.x + (previous.z - ring.z) * f.z;
    const after = (state.plane.x - ring.x) * f.x + (state.plane.z - ring.z) * f.z;
    if (before < 0 && after >= 0) {
      const radial = Math.hypot(
        state.plane.x - ring.x - f.x * after,
        state.plane.y - ring.y,
        state.plane.z - ring.z - f.z * after,
      );
      if (radial <= ring.radius) {
        ring.taken = true;
        state.score.rings += 150;
        state.legRingScore += 150;
        state.plane.fuel = Math.min(100, state.plane.fuel + 4);
        state.plane.speedKnots = Math.min(205, state.plane.speedKnots + 9);
        refreshTotalScore();
        audio.ringChime();
        showMessage("RING THREADED  +150  ·  fuel sip +4%", 2.4);
      }
    }
  }
}

function checkStoppedAfterLanding() {
  const plane = state.plane;
  if (!state.pendingLanding || plane.airborne || plane.speedKnots > 14) return;
  const landing = state.pendingLanding;
  state.pendingLanding = null;
  if (landing.islandId === state.mission.to) {
    completeDelivery(landing);
  } else {
    plane.fuel = 100;
    plane.damage = Math.max(0, plane.damage - 25);
    showMessage(`Refuelled at ${ISLANDS[landing.islandId].name} — cargo still aboard`, 3.6);
    audio.deliveryFanfare();
  }
}

function completeDelivery(landing) {
  const mission = state.mission;
  const fuelBonus = Math.round(state.plane.fuel * 2);
  state.score.deliveries += mission.reward;
  state.score.landings += landing.bonus;
  state.score.fuelBonus += fuelBonus;
  state.deliveriesDone += 1;
  refreshTotalScore();
  audio.deliveryFanfare();
  state.lastDeliveryText =
    `${mission.cargo} delivered to ${ISLANDS[mission.to].name}  (+${mission.reward})`;
  state.lastLandingText =
    `${landing.gradeLabel} +${landing.bonus} · fuel bonus +${fuelBonus}`;
  if (state.missionIndex >= MISSIONS.length - 1) {
    state.screen = "victory";
  } else {
    const next = MISSIONS[state.missionIndex + 1];
    state.nextMissionText =
      `Next: ${next.cargo} to ${ISLANDS[next.to].name}. ${next.note}`;
    state.screen = "delivered";
  }
}

function onAction(action) {
  audio.ensureStarted();
  if (action === "mute") {
    showMessage(audio.toggleMute() ? "Sound off" : "Sound on", 1.4);
    return;
  }
  if (action === "camera" && (state.screen === "flying" || state.screen === "paused")) {
    state.viewMode = state.viewMode === "chase" ? "cockpit" : "chase";
    showMessage(state.viewMode === "cockpit" ? "Cockpit view" : "Chase view", 1.4);
    return;
  }
  if (action === "pause") {
    if (state.screen === "flying") state.screen = "paused";
    else if (state.screen === "paused") state.screen = "flying";
    return;
  }
  if (action === "restart" && state.screen !== "title") {
    restartLeg();
    return;
  }
  if (action === "confirm" || action === "pointer") {
    if (state.screen === "title") startRoute();
    else if (state.screen === "delivered") {
      setupLeg(state.missionIndex + 1);
      state.screen = "flying";
      showMessage(state.mission.note, 4);
    } else if (state.screen === "crashed") restartLeg();
    else if (state.screen === "victory") startRoute();
  }
}

const readControls = createControls(canvas, onAction);

function resizeCanvas() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// --- Screenshot / demo scenes (?shot=1..4) ---------------------------------
// Legitimate game code: stages the plane mid-sortie so the maker (and the
// curious) can frame the archipelago. Physics pauses; the world still lives.
function stageShotScene(shot) {
  state.shotMode = true;
  state.screen = "flying";
  if (shot === 1) {
    setupLeg(0);
    const ring = state.rings[2];
    const f = forwardVector(ring.facing);
    Object.assign(state.plane, {
      x: ring.x - f.x * 760, z: ring.z - f.z * 760, y: ring.y - 18,
      heading: ring.facing - 0.07, pitch: 0.06, roll: 0.14,
      speedKnots: 128, throttle: 0.78, fuel: 82, airborne: true,
      verticalSpeed: 3.2,
    });
    state.rings[0].taken = true;
    state.rings[1].taken = true;
    state.score.rings = 300;
    showMessage("Thread the rings on the way to Tern Cay", 999);
  } else if (shot === 2) {
    setupLeg(1);
    const target = ISLANDS[state.mission.to];
    const f = forwardVector(target.runwayHeading);
    Object.assign(state.plane, {
      x: target.x - f.x * 2150, z: target.z - f.z * 2150,
      y: target.elevation + 190,
      heading: target.runwayHeading, pitch: -0.05, roll: 0.05,
      speedKnots: 92, throttle: 0.42, fuel: 61, airborne: true,
      verticalSpeed: -2.4,
    });
    state.viewMode = "cockpit";
    state.rings[0].taken = true;
    state.rings[1].taken = true;
    state.score.rings = 300;
    showMessage("Final approach — Brine Hollow", 999);
  } else if (shot === 3) {
    setupLeg(2);
    const ring = state.rings[2];
    const f = forwardVector(ring.facing);
    Object.assign(state.plane, {
      x: ring.x - f.x * 640 + 60, z: ring.z - f.z * 640, y: ring.y - 30,
      heading: ring.facing + 0.06, pitch: 0.1, roll: 0.42,
      speedKnots: 146, throttle: 0.88, fuel: 47, airborne: true,
      verticalSpeed: 4.6,
    });
    state.rings[0].taken = true;
    state.rings[1].taken = true;
    state.score.rings = 300;
    showMessage("Banking onto the ring line for Gullrest", 999);
  } else if (shot === 4) {
    setupLeg(4);
    const target = ISLANDS[state.mission.to];
    const bearing = Math.atan2(target.x - state.plane.x, -(target.z - state.plane.z));
    const f = forwardVector(bearing);
    Object.assign(state.plane, {
      x: target.x - f.x * 1750 - 420, z: target.z - f.z * 1750,
      y: 470, heading: bearing + 0.1, pitch: 0.02, roll: -0.2,
      speedKnots: 118, throttle: 0.66, fuel: 29, airborne: true,
      verticalSpeed: -0.8, damage: 18,
    });
    state.rings[0].taken = true;
    state.rings[1].taken = true;
    state.score.rings = 300;
    state.score.deliveries = 3200;
    showMessage("Dusk run — the lighthouse lens for Far Lantern", 999);
  }
  refreshTotalScore();
}

const shotParam = new URLSearchParams(window.location.search).get("shot");
if (shotParam) {
  stageShotScene(Number(shotParam));
} else {
  // Title backdrop: already airborne over Port Saffron at golden hour.
  Object.assign(state.plane, {
    x: -420, z: 1500, y: 430, heading: 0.18, pitch: 0.05, roll: 0.16,
    speedKnots: 122, throttle: 0.72, airborne: true,
  });
}

// --- Main loop --------------------------------------------------------------
let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  state.timeSeconds += dt;

  if (state.screen === "flying" && !state.shotMode) {
    const controls = readControls(window.innerWidth, window.innerHeight);
    const previous = { x: state.plane.x, z: state.plane.z };
    const events = stepFlight(state.plane, controls, dt, {
      windKnots: state.mission.wind,
      windFrom: state.mission.windFrom,
      timeSeconds: state.timeSeconds,
    });
    handleFlightEvents(events);
    if (state.screen === "flying") {
      checkRingThreading(previous);
      checkStoppedAfterLanding();
    }
    audio.updateEngine(state.plane.throttle, state.plane.speedKnots, state.plane.airborne);
  }

  const width = canvas.width;
  const height = canvas.height;
  drawScene(ctx, state, width, height);
  if (state.screen !== "title") drawHud(ctx, state, width, height);
  if (state.screen === "title") drawTitleScreen(ctx, state, width, height);
  else if (state.screen === "paused") drawPauseScreen(ctx, width, height);
  else if (state.screen === "delivered") drawDeliveryScreen(ctx, state, width, height);
  else if (state.screen === "crashed") drawCrashScreen(ctx, state, width, height);
  else if (state.screen === "victory") drawVictoryScreen(ctx, state, width, height);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
