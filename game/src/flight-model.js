// flight-model.js — arcade-but-honest flight: throttle, pitch, roll, stall,
// wind, fuel, damage. Speeds in knots, altitude in feet on the HUD; the
// world itself is metres, converted at the edges.

import { ISLANDS, terrainHeightAt, isOnRunway, runwayLocal, forwardVector } from "./terrain.js";
import { landingGrade } from "./missions.js";

export const KNOTS_TO_MS = 0.514444;
export const METRES_TO_FEET = 3.28084;
export const STALL_SPEED_KNOTS = 54;

export function createPlaneOnRunway(island) {
  const f = forwardVector(island.runwayHeading);
  const startBack = island.runwayLength / 2 - 90;
  return {
    x: island.x - f.x * startBack,
    z: island.z - f.z * startBack,
    y: island.elevation + 3,
    heading: island.runwayHeading,
    pitch: 0,
    roll: 0,
    speedKnots: 0,
    verticalSpeed: 0, // metres per second
    throttle: 0,
    fuel: 100,
    damage: 0,
    airborne: false,
    propAngle: 0,
    gearDown: true,
  };
}

function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// env: { windKnots, windFrom, timeSeconds, targetIsland }
// Returns event strings the main loop turns into score, sound and screens.
export function stepFlight(plane, controls, dt, env) {
  const events = [];
  const wasAirborne = plane.airborne;

  // Throttle lever.
  if (controls.throttleUp) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (controls.throttleDown) plane.throttle = clamp(plane.throttle - dt * 0.7, 0, 1);
  if (plane.fuel <= 0) plane.throttle = 0;

  // Fuel burn follows the lever; a full tank covers about two legs.
  if (plane.throttle > 0.02) {
    plane.fuel = Math.max(0, plane.fuel - dt * (0.10 + plane.throttle * 0.34));
    if (plane.fuel === 0) events.push("fuel-empty");
  }

  // Pitch and roll answer faster with airflow over the wings.
  const authority = clamp(plane.speedKnots / 95, 0.25, 1.15);
  const pitchTarget = controls.pitch * 0.42;
  plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * 2.6 * authority);
  const rollTarget = controls.roll * 0.85;
  plane.roll += (rollTarget - plane.roll) * Math.min(1, dt * 3.2 * authority);

  const stalled = plane.airborne && plane.speedKnots < STALL_SPEED_KNOTS;
  if (stalled) {
    plane.pitch -= dt * 0.55; // nose drops until speed returns
    if (!plane.stallWarned) { events.push("stall"); plane.stallWarned = true; }
  } else if (plane.speedKnots > STALL_SPEED_KNOTS + 9) {
    plane.stallWarned = false;
  }

  // Heading follows bank, like a real wing.
  if (plane.airborne) {
    plane.heading += Math.sin(plane.roll) * dt * 0.62 * authority;
  } else if (plane.speedKnots > 6) {
    plane.heading += controls.roll * dt * 0.35; // nosewheel steering
  }

  // Longitudinal: engine thrust, drag, gravity along the flight path, brake.
  const thrust = plane.throttle * 30;
  const drag = 0.0016 * plane.speedKnots * plane.speedKnots + 1.2;
  const gravityAlongPath = -Math.sin(plane.pitch) * 34;
  let accel = thrust - drag + gravityAlongPath;
  if (controls.brake && !plane.airborne) accel -= 26;
  if (controls.brake && plane.airborne) accel -= 7; // speed brake / slip
  plane.speedKnots = clamp(plane.speedKnots + accel * dt, 0, 215);

  // Vertical: climb from pitch and speed, sink when slow or stalled.
  const speedMs = plane.speedKnots * KNOTS_TO_MS;
  let targetVertical = Math.sin(plane.pitch) * speedMs * 0.92;
  if (plane.airborne && plane.speedKnots < 68) {
    targetVertical -= (68 - plane.speedKnots) * 0.22;
  }
  if (stalled) targetVertical -= 7.5;
  plane.verticalSpeed += (targetVertical - plane.verticalSpeed) * Math.min(1, dt * 2.2);

  // Move, with wind pushing the airframe sideways over the water.
  const f = forwardVector(plane.heading);
  const gust = 1 + Math.sin(env.timeSeconds * 0.9) * 0.22 + Math.sin(env.timeSeconds * 2.7) * 0.1;
  const windMs = env.windKnots * KNOTS_TO_MS * gust;
  const windVec = forwardVector(env.windFrom + Math.PI);
  plane.x += (f.x * speedMs + windVec.x * windMs * (plane.airborne ? 1 : 0.15)) * dt;
  plane.z += (f.z * speedMs + windVec.z * windMs * (plane.airborne ? 1 : 0.15)) * dt;
  plane.y += plane.verticalSpeed * dt;
  plane.propAngle += dt * (4 + plane.throttle * 46 + plane.speedKnots * 0.05);

  // Ground contact: runway, beach, hillside or sea each read differently.
  const ground = terrainHeightAt(plane.x, plane.z);
  const floorY = Math.max(ground, 0) + 3;
  if (plane.y <= floorY) {
    // The cleared apron counts as strip: touching down a wingspan off the
    // paint is a rough arrival, not a crash.
    const islandHere = ISLANDS.find((isle) => isOnRunway(isle, plane.x, plane.z, 30));
    const sinkFpm = plane.verticalSpeed * METRES_TO_FEET * 60;
    if (wasAirborne) {
      if (ground <= 1) {
        events.push(plane.speedKnots > 62 || sinkFpm < -500 ? "crash-sea" : "ditched");
      } else if (!islandHere) {
        events.push(plane.speedKnots > 74 || sinkFpm < -620 ? "crash-terrain" : "rough-landing");
      } else {
        const alignment = Math.abs(angleDifference(plane.heading, islandHere.runwayHeading));
        const aligned = alignment < 0.38 || alignment > Math.PI - 0.38;
        if (!aligned && plane.speedKnots > 55) {
          events.push("crash-runway-angle");
        } else if (sinkFpm < -980 || plane.speedKnots > 132) {
          events.push("crash-hard");
        } else {
          const local = runwayLocal(islandHere, plane.x, plane.z);
          const grade = landingGrade(sinkFpm, plane.speedKnots, Math.abs(local.across));
          events.push(`landed:${islandHere.id}:${grade.label}:${grade.bonus}`);
          if (sinkFpm < -560) {
            plane.damage = clamp(plane.damage + 22, 0, 100);
            events.push("damage:hard-landing");
          }
        }
      }
    }
    plane.y = floorY;
    if (plane.verticalSpeed < 0) plane.verticalSpeed = 0;
    plane.airborne = false;
    if (plane.pitch < 0) plane.pitch = Math.max(plane.pitch, -0.04);
    // Rolling resistance off-strip.
    if (!islandHere && ground > 1) plane.speedKnots = Math.max(0, plane.speedKnots - dt * 16);
  } else if (plane.y > floorY + 4 && plane.speedKnots > 58) {
    if (!wasAirborne) events.push("airborne");
    plane.airborne = true;
  } else if (!plane.airborne && plane.speedKnots > 66 && plane.pitch > 0.05) {
    plane.airborne = true;
    plane.y = floorY + 2;
    plane.verticalSpeed = Math.max(plane.verticalSpeed, 2.2);
    events.push("airborne");
  }

  // Ceiling and world edge keep the sortie inside the archipelago.
  plane.y = Math.min(plane.y, 2400);
  const edge = 19000;
  plane.x = clamp(plane.x, -edge, edge);
  plane.z = clamp(plane.z, -34000, 9000);

  return events;
}

export function headingDegrees(plane) {
  const deg = Math.round(((plane.heading * 180) / Math.PI) % 360);
  return (deg + 360) % 360;
}

export function altitudeFeet(plane) {
  return Math.max(0, Math.round(plane.y * METRES_TO_FEET));
}

export function verticalSpeedFpm(plane) {
  return Math.round(plane.verticalSpeed * METRES_TO_FEET * 60);
}
