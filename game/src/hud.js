// hud.js — lit instrument cluster and screens: compass tape, speed and
// altitude tapes, artificial horizon, fuel/throttle/damage bars, circular
// minimap with the route, mission banner, warnings, title/pause/end cards.

import { ISLANDS, forwardVector } from "./terrain.js";
import { headingDegrees, altitudeFeet, verticalSpeedFpm, STALL_SPEED_KNOTS } from "./flight-model.js";
import { CONTROL_LINES } from "./input.js";
import { scoreBreakdown } from "./missions.js";

const PANEL = "rgba(10,18,30,0.87)";
const PANEL_EDGE = "rgba(140,210,225,0.45)";
const INK = "#eaf6f8";
const AMBER = "#ffc65c";
const CYAN = "#6fe3ff";
const GREEN = "#6effbe";
const RED = "#ff6b5e";

function panel(ctx, x, y, w, h, radius = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 12, color = INK, align = "left", weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

export function drawCompassTape(ctx, width, plane, targetBearing) {
  const tapeW = Math.min(520, width * 0.44);
  const x = width / 2 - tapeW / 2;
  const y = 14;
  panel(ctx, x, y, tapeW, 44, 10);
  const heading = headingDegrees(plane);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, tapeW - 8, 36, 8);
  ctx.clip();
  const firstTick = Math.floor((heading - 70) / 5) * 5;
  for (let tick = firstTick; tick <= heading + 70; tick += 5) {
    const offset = tick - heading;
    const deg = ((tick % 360) + 360) % 360;
    const px = width / 2 + (offset / 70) * (tapeW / 2 - 14);
    if (deg % 30 === 0) {
      const names = { 0: "N", 30: "03", 60: "06", 90: "E", 120: "12", 150: "15", 180: "S", 210: "21", 240: "24", 270: "W", 300: "30", 330: "33" };
      label(ctx, names[deg] || String(deg / 10), px, y + 17, 15, deg % 90 === 0 ? AMBER : INK, "center", 700);
      ctx.fillStyle = INK;
      ctx.fillRect(px - 1, y + 30, 2, 8);
    } else if (deg % 10 === 0) {
      ctx.fillStyle = "rgba(234,246,248,0.6)";
      ctx.fillRect(px - 1, y + 32, 2, 6);
    }
  }
  // Target bearing bug on the tape.
  let rel = ((targetBearing * 180) / Math.PI - heading + 540) % 360 - 180;
  if (Math.abs(rel) <= 70) {
    const px = width / 2 + (rel / 70) * (tapeW / 2 - 14);
    ctx.fillStyle = GREEN;
    ctx.beginPath();
    ctx.moveTo(px - 7, y + 40);
    ctx.lineTo(px + 7, y + 40);
    ctx.lineTo(px, y + 30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Lubber line + digital heading.
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 8, y + 2);
  ctx.lineTo(width / 2 + 8, y + 2);
  ctx.lineTo(width / 2, y + 12);
  ctx.closePath();
  ctx.fill();
  label(ctx, `${String(heading).padStart(3, "0")}°`, width / 2, y + 57, 15, AMBER, "center", 800);
}

function drawTape(ctx, x, y, h, value, step, unit, title, dangerBelow = null) {
  const w = 86;
  panel(ctx, x, y, w, h, 10);
  label(ctx, title, x + w / 2, y + 15, 11, CYAN, "center", 700);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 26, w - 6, h - 52, 6);
  ctx.clip();
  const centreY = y + h / 2 + 4;
  const pxPerUnit = (h - 70) / (step * 4);
  const base = Math.round(value / step) * step;
  for (let i = -3; i <= 3; i++) {
    const tickValue = base + i * step;
    if (tickValue < 0) continue;
    const ty = centreY - (tickValue - value) * pxPerUnit;
    const danger = dangerBelow !== null && tickValue < dangerBelow;
    ctx.fillStyle = danger ? RED : "rgba(234,246,248,0.75)";
    ctx.fillRect(x + w - 18, ty - 1, 12, 2);
    label(ctx, String(tickValue), x + w - 24, ty, 13, danger ? RED : INK, "right", 600);
  }
  ctx.restore();
  // Digital readout box.
  ctx.beginPath();
  ctx.roundRect(x + 8, y + h / 2 - 15, w - 16, 34, 7);
  ctx.fillStyle = "rgba(4,10,18,0.92)";
  ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  label(ctx, `${Math.round(value)}`, x + w / 2, y + h / 2 + 1, 21, AMBER, "center", 800);
  label(ctx, unit, x + w / 2, y + h - 14, 11, CYAN, "center", 700);
}

export function drawArtificialHorizon(ctx, cx, cy, radius, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchOffset = plane.pitch * radius * 1.5;
  const sky = ctx.createLinearGradient(0, -radius, 0, pitchOffset);
  sky.addColorStop(0, "#3f8fd2");
  sky.addColorStop(1, "#9fd4ec");
  ctx.fillStyle = sky;
  ctx.fillRect(-radius * 1.6, -radius * 1.6, radius * 3.2, radius * 1.6 + pitchOffset);
  const ground = ctx.createLinearGradient(0, pitchOffset, 0, radius);
  ground.addColorStop(0, "#a9743f");
  ground.addColorStop(1, "#6e4525");
  ctx.fillStyle = ground;
  ctx.fillRect(-radius * 1.6, pitchOffset, radius * 3.2, radius * 1.6);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-radius * 1.6, pitchOffset - 1.5, radius * 3.2, 3);
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 2;
  for (const rung of [-20, -10, 10, 20]) {
    const ry = pitchOffset - rung * radius * 0.026;
    const half = rung % 20 === 0 ? radius * 0.34 : radius * 0.2;
    ctx.beginPath();
    ctx.moveTo(-half, ry);
    ctx.lineTo(half, ry);
    ctx.stroke();
  }
  ctx.restore();
  // Bezel, fixed aircraft symbol, bank pointer.
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(10,16,24,0.95)";
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.52, cy);
  ctx.lineTo(cx - radius * 0.16, cy);
  ctx.lineTo(cx - radius * 0.16, cy + radius * 0.12);
  ctx.moveTo(cx + radius * 0.52, cy);
  ctx.lineTo(cx + radius * 0.16, cy);
  ctx.lineTo(cx + radius * 0.16, cy + radius * 0.12);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
  ctx.fill();
  const bankAngle = -Math.PI / 2 - plane.roll;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(bankAngle) * (radius - 9), cy + Math.sin(bankAngle) * (radius - 9));
  ctx.lineTo(cx + Math.cos(bankAngle - 0.12) * (radius + 2), cy + Math.sin(bankAngle - 0.12) * (radius + 2));
  ctx.lineTo(cx + Math.cos(bankAngle + 0.12) * (radius + 2), cy + Math.sin(bankAngle + 0.12) * (radius + 2));
  ctx.closePath();
  ctx.fill();
}

function drawBar(ctx, x, y, w, fraction, color, title, valueText) {
  label(ctx, title, x, y - 9, 11, CYAN, "left", 700);
  label(ctx, valueText, x + w, y - 9, 12, INK, "right", 700);
  ctx.beginPath();
  ctx.roundRect(x, y, w, 13, 6);
  ctx.fillStyle = "rgba(4,10,18,0.85)";
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const fillW = Math.max(0, Math.min(1, fraction)) * (w - 4);
  if (fillW > 2) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, fillW, 9, 4);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

export function drawMinimap(ctx, cx, cy, radius, state) {
  const { plane, mission, rings } = state;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(8,34,56,0.78)";
  ctx.fill();
  ctx.clip();
  // Range rings.
  ctx.strokeStyle = "rgba(111,227,255,0.28)";
  ctx.lineWidth = 1;
  for (const rr of [0.38, 0.7, 1]) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  const scale = radius / 9200; // metres to pixels, centred on the plane
  const toMap = (x, z) => [cx + (x - plane.x) * scale, cy + (z - plane.z) * scale];
  // Route line departure -> rings -> target.
  const from = ISLANDS[mission.from];
  const to = ISLANDS[mission.to];
  ctx.strokeStyle = "rgba(255,198,92,0.75)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  let [mx, my] = toMap(from.x, from.z);
  ctx.moveTo(mx, my);
  for (const ring of rings) {
    [mx, my] = toMap(ring.x, ring.z);
    ctx.lineTo(mx, my);
  }
  [mx, my] = toMap(to.x, to.z);
  ctx.lineTo(mx, my);
  ctx.stroke();
  ctx.setLineDash([]);
  // Islands.
  for (const island of ISLANDS) {
    const [ix, iy] = toMap(island.x, island.z);
    const ir = Math.max(3, island.radius * scale);
    if (Math.hypot(ix - cx, iy - cy) > radius + ir) continue;
    ctx.fillStyle = island.id === mission.to ? "#57d98d" : "#7fae6d";
    ctx.beginPath();
    ctx.ellipse(ix, iy, ir, ir * 0.82, island.id, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(246,226,178,0.8)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (island.runwayLength) {
      const f = forwardVector(island.runwayHeading);
      ctx.strokeStyle = "#eaf6f8";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ix - f.x * ir * 0.5, iy - f.z * ir * 0.5);
      ctx.lineTo(ix + f.x * ir * 0.5, iy + f.z * ir * 0.5);
      ctx.stroke();
    }
  }
  // Rings.
  for (const ring of rings) {
    const [rx, ry] = toMap(ring.x, ring.z);
    ctx.strokeStyle = ring.taken ? "rgba(140,220,180,0.5)" : AMBER;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(rx, ry, 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Target pulse.
  const [tx, ty] = toMap(to.x, to.z);
  const pulse = 9 + Math.sin(state.timeSeconds * 4) * 3;
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(tx, ty, pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, "N", cx, cy - radius + 13, 13, AMBER, "center", 800);
  // Own-ship arrow.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.heading);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#12303e";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(8, 9);
  ctx.lineTo(0, 4);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, state, width, height) {
  const { plane, mission, missionIndex } = state;
  const target = ISLANDS[mission.to];
  const dx = target.x - plane.x;
  const dz = target.z - plane.z;
  const distanceKm = Math.hypot(dx, dz) / 1000;
  const targetBearing = Math.atan2(dx, -dz);

  drawCompassTape(ctx, width, plane, targetBearing);

  // Mission banner, top-left.
  panel(ctx, 16, 14, 318, 86, 12);
  label(ctx, `DELIVERY ${missionIndex + 1} OF 5`, 32, 34, 12, CYAN, "left", 800);
  label(ctx, `${mission.cargo} → ${target.name}`, 32, 57, 18, INK, "left", 800);
  label(ctx, `${distanceKm.toFixed(1)} km · wind ${mission.wind} kt · reward ${mission.reward}`, 32, 81, 13, AMBER, "left", 600);

  // Score + rings, top-right under the minimap.
  drawMinimap(ctx, width - 104, 118, 88, state);
  panel(ctx, width - 212, 216, 196, 58, 12);
  label(ctx, "SCORE", width - 196, 234, 11, CYAN, "left", 800);
  label(ctx, String(state.totalScore), width - 32, 236, 22, AMBER, "right", 800);
  const ringsDone = state.rings.filter((r) => r.taken).length;
  label(ctx, `rings ${ringsDone}/3 · cargo intact ${100 - Math.round(plane.damage)}%`, width - 196, 258, 12.5, INK, "left", 600);

  // Speed and altitude tapes flanking the view.
  const tapeY = height * 0.4;
  const tapeH = Math.min(252, height * 0.36);
  drawTape(ctx, 18, tapeY, tapeH, plane.speedKnots, 20, "KNOTS", "AIRSPEED", STALL_SPEED_KNOTS);
  drawTape(ctx, width - 104, tapeY, tapeH, altitudeFeet(plane), 200, "FEET", "ALTITUDE");

  // Bottom instrument cluster.
  const clusterW = 470;
  const clusterX = width / 2 - clusterW / 2;
  const clusterY = height - 148;
  panel(ctx, clusterX, clusterY, clusterW, 134, 16);
  drawArtificialHorizon(ctx, clusterX + 86, clusterY + 67, 56, plane);

  const vsi = verticalSpeedFpm(plane);
  label(ctx, "VERT SPEED", clusterX + 168, clusterY + 26, 11, CYAN, "left", 700);
  label(ctx, `${vsi >= 0 ? "+" : ""}${vsi} fpm`, clusterX + 168, clusterY + 48, 19, vsi < -700 ? RED : INK, "left", 800);
  label(ctx, plane.airborne ? "AIRBORNE" : "ON GROUND", clusterX + 168, clusterY + 74, 12, plane.airborne ? GREEN : AMBER, "left", 800);
  label(ctx, `HDG ${String(headingDegrees(plane)).padStart(3, "0")}°`, clusterX + 168, clusterY + 98, 14, INK, "left", 700);

  const barX = clusterX + 292;
  const barW = 158;
  drawBar(ctx, barX, clusterY + 30, barW, plane.throttle, AMBER, "THROTTLE", `${Math.round(plane.throttle * 100)}%`);
  const fuelColor = plane.fuel < 18 ? RED : plane.fuel < 38 ? AMBER : GREEN;
  drawBar(ctx, barX, clusterY + 70, barW, plane.fuel / 100, fuelColor, "FUEL", `${Math.round(plane.fuel)}%`);
  drawBar(ctx, barX, clusterY + 110, barW, 1 - plane.damage / 100, plane.damage > 55 ? RED : CYAN, "AIRFRAME", `${100 - Math.round(plane.damage)}%`);

  // Warnings, centre-top under the compass.
  const warnings = [];
  if (plane.airborne && plane.speedKnots < STALL_SPEED_KNOTS + 6) warnings.push(["⚠ STALL — nose down, add power", RED]);
  if (plane.fuel < 18 && plane.fuel > 0) warnings.push(["⚠ LOW FUEL — land and refuel", AMBER]);
  if (plane.fuel <= 0) warnings.push(["⚠ ENGINE OUT — glide to a strip", RED]);
  if (plane.damage > 55) warnings.push(["⚠ AIRFRAME DAMAGED", RED]);
  warnings.forEach(([text, color], i) => {
    const w = 360;
    const wy = 92 + i * 38;
    panel(ctx, width / 2 - w / 2, wy, w, 32, 9);
    label(ctx, text, width / 2, wy + 16, 15, color, "center", 800);
  });

  // Transient message (ring threaded, touchdown grade...).
  if (state.message && state.timeSeconds < state.messageUntil) {
    const alpha = Math.min(1, (state.messageUntil - state.timeSeconds) / 0.6);
    ctx.globalAlpha = alpha;
    label(ctx, state.message, width / 2, height * 0.215, 24, AMBER, "center", 900);
    ctx.globalAlpha = 1;
  }

  // Controls reminder, bottom-left.
  label(ctx, "W/S throttle · ↑↓ pitch · ←→ bank · Space brake · C camera · P pause", 18, height - 18, 12.5, "rgba(234,246,248,0.82)", "left", 600);
}

function dimScreen(ctx, width, height, alpha = 0.52) {
  ctx.fillStyle = `rgba(6,12,24,${alpha})`;
  ctx.fillRect(0, 0, width, height);
}

function card(ctx, width, height, w, h) {
  const x = width / 2 - w / 2;
  const y = height / 2 - h / 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 20);
  ctx.fillStyle = "rgba(10,20,36,0.92)";
  ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y };
}

export function drawTitleScreen(ctx, state, width, height) {
  dimScreen(ctx, width, height, 0.34);
  const { x, y } = card(ctx, width, height, 640, 520);
  label(ctx, "✈  SKY COURIER", width / 2, y + 58, 46, AMBER, "center", 900);
  label(ctx, "Golden-hour parcel flights across the Saffron Archipelago", width / 2, y + 98, 16, INK, "center", 600);
  label(ctx, "Five deliveries before dark. Thread the rings, mind the fuel,", width / 2, y + 132, 15, INK, "center", 500);
  label(ctx, "land gently on ever-shorter strips in rising wind.", width / 2, y + 154, 15, INK, "center", 500);
  CONTROL_LINES.forEach(([keys, what], i) => {
    label(ctx, keys, x + 150, y + 202 + i * 30, 15, CYAN, "right", 800);
    label(ctx, what, x + 172, y + 202 + i * 30, 15, INK, "left", 500);
  });
  const pulse = 0.72 + 0.28 * Math.sin(state.timeSeconds * 4);
  ctx.globalAlpha = pulse;
  label(ctx, "Press ENTER or click to start delivery 1", width / 2, y + 462, 19, GREEN, "center", 900);
  ctx.globalAlpha = 1;
}

export function drawPauseScreen(ctx, width, height) {
  dimScreen(ctx, width, height, 0.45);
  const { y } = card(ctx, width, height, 480, 300);
  label(ctx, "PAUSED", width / 2, y + 62, 38, AMBER, "center", 900);
  CONTROL_LINES.forEach(([keys, what], i) => {
    label(ctx, `${keys} — ${what}`, width / 2, y + 118 + i * 25, 14.5, INK, "center", 600);
  });
}

export function drawDeliveryScreen(ctx, state, width, height) {
  dimScreen(ctx, width, height, 0.4);
  const { y } = card(ctx, width, height, 560, 360);
  label(ctx, "📦 DELIVERED!", width / 2, y + 58, 38, GREEN, "center", 900);
  label(ctx, state.lastDeliveryText, width / 2, y + 104, 17, INK, "center", 600);
  label(ctx, state.lastLandingText, width / 2, y + 136, 16, AMBER, "center", 700);
  label(ctx, `Score ${state.totalScore} · fuel topped up · airframe patched`, width / 2, y + 182, 15, INK, "center", 600);
  label(ctx, state.nextMissionText, width / 2, y + 224, 15, CYAN, "center", 600);
  label(ctx, "Press ENTER for the next delivery", width / 2, y + 296, 18, GREEN, "center", 900);
}

export function drawCrashScreen(ctx, state, width, height) {
  dimScreen(ctx, width, height, 0.55);
  const { y } = card(ctx, width, height, 580, 340);
  label(ctx, "💥 SORTIE LOST", width / 2, y + 60, 38, RED, "center", 900);
  label(ctx, state.crashCause, width / 2, y + 112, 17, INK, "center", 600);
  label(ctx, `Deliveries completed: ${state.deliveriesDone} of 5 · Score ${state.totalScore}`, width / 2, y + 156, 15, AMBER, "center", 700);
  label(ctx, "The cargo office sends a fresh plane to the last strip.", width / 2, y + 196, 14.5, INK, "center", 500);
  label(ctx, "Press ENTER or R to fly the leg again", width / 2, y + 272, 18, GREEN, "center", 900);
}

export function drawVictoryScreen(ctx, state, width, height) {
  dimScreen(ctx, width, height, 0.42);
  const { x, y } = card(ctx, width, height, 600, 500);
  label(ctx, "🏆 ALL DELIVERIES DONE", width / 2, y + 56, 36, AMBER, "center", 900);
  label(ctx, "The lighthouse lens is lit before full dark. Fine flying, courier.", width / 2, y + 98, 15.5, INK, "center", 600);
  scoreBreakdown(state).forEach(([name, value], i) => {
    label(ctx, name, x + 110, y + 152 + i * 36, 16, INK, "left", 600);
    label(ctx, String(value), x + 490, y + 152 + i * 36, 16, value < 0 ? RED : CYAN, "right", 800);
  });
  ctx.strokeStyle = PANEL_EDGE;
  ctx.beginPath();
  ctx.moveTo(x + 100, y + 152 + 5 * 36 - 14);
  ctx.lineTo(x + 500, y + 152 + 5 * 36 - 14);
  ctx.stroke();
  label(ctx, "TOTAL", x + 110, y + 152 + 5 * 36 + 16, 19, AMBER, "left", 900);
  label(ctx, String(state.totalScore), x + 490, y + 152 + 5 * 36 + 16, 24, AMBER, "right", 900);
  label(ctx, "Press ENTER to fly the route again", width / 2, y + 452, 17, GREEN, "center", 900);
}
