// scene-render.js — pseudo-3D projection of the archipelago: golden-hour
// sky, sun path on the water, layered island domes with beaches, trees,
// houses, lighthouses, runways with threshold markings, glowing courier
// rings, beacon pillar over the target strip, and drifting clouds.

import {
  ISLANDS, TREES, HOUSES, CLOUDS, SUN_GLINTS, LIGHTHOUSES,
  forwardVector, rightVector, runwayEndpoints, terrainHeightAt,
} from "./terrain.js";
import { drawChasePlane, drawCockpitFrame } from "./plane-render.js";

function lerp(a, b, t) { return a + (b - a) * t; }

function mixColor(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function rgb(c, alpha = 1) {
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

// Palette slides from late afternoon to dusk as missions progress.
export function skyPalette(dusk) {
  return {
    zenith: mixColor([58, 118, 186], [24, 32, 78], dusk),
    mid: mixColor([126, 184, 222], [74, 74, 128], dusk),
    horizon: mixColor([253, 205, 140], [244, 122, 82], dusk),
    seaFar: mixColor([52, 128, 168], [34, 58, 104], dusk),
    seaNear: mixColor([24, 92, 128], [16, 38, 74], dusk),
    sun: mixColor([255, 236, 180], [255, 166, 96], dusk),
  };
}

export function createCamera(plane, viewMode) {
  const f = forwardVector(plane.heading);
  if (viewMode === "cockpit") {
    return {
      x: plane.x + f.x * 4, z: plane.z + f.z * 4, y: plane.y + 4.5,
      heading: plane.heading, pitch: plane.pitch * 0.85,
    };
  }
  return {
    x: plane.x - f.x * 46, z: plane.z - f.z * 46, y: plane.y + 7,
    heading: plane.heading, pitch: plane.pitch * 0.5 - 0.21,
  };
}

export function makeProjector(camera, width, height) {
  const f = forwardVector(camera.heading);
  const r = rightVector(camera.heading);
  const focal = height * 1.18;
  const horizonY = height * 0.52 + Math.tan(camera.pitch) * focal * 0.55;
  function toCameraSpace(x, y, z) {
    const dx = x - camera.x;
    const dz = z - camera.z;
    return {
      right: dx * r.x + dz * r.z,
      dy: y - camera.y,
      fwd: dx * f.x + dz * f.z,
    };
  }
  function projectCameraPoint(point) {
    // Pitch the view: raise/lower the world against the camera tilt.
    const up = point.dy + point.fwd * Math.tan(camera.pitch) * 0.45;
    return {
      x: width / 2 + (point.right / point.fwd) * focal,
      y: horizonY - (up / point.fwd) * focal,
      fwd: point.fwd,
      scale: focal / point.fwd,
    };
  }
  function project(x, y, z) {
    const point = toCameraSpace(x, y, z);
    if (point.fwd <= 2) return null;
    return projectCameraPoint(point);
  }
  // Sutherland–Hodgman clip against the near plane, so terrain polygons
  // that pass beside or under the camera never spike across the screen.
  function projectPolygon(points) {
    let clipped = points.map((p) => toCameraSpace(p.x, p.y, p.z));
    const near = 14;
    const output = [];
    for (let i = 0; i < clipped.length; i++) {
      const current = clipped[i];
      const previous = clipped[(i + clipped.length - 1) % clipped.length];
      const currentIn = current.fwd >= near;
      const previousIn = previous.fwd >= near;
      if (currentIn !== previousIn) {
        const t = (near - previous.fwd) / (current.fwd - previous.fwd);
        output.push({
          right: previous.right + (current.right - previous.right) * t,
          dy: previous.dy + (current.dy - previous.dy) * t,
          fwd: near,
        });
      }
      if (currentIn) output.push(current);
    }
    clipped = output;
    return clipped.map(projectCameraPoint);
  }
  return { project, projectPolygon, horizonY, focal };
}

function drawSky(ctx, width, height, palette, camera, dusk, timeSeconds) {
  const grad = ctx.createLinearGradient(0, 0, 0, height * 0.72);
  grad.addColorStop(0, rgb(palette.zenith));
  grad.addColorStop(0.55, rgb(palette.mid));
  grad.addColorStop(1, rgb(palette.horizon));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Sun low in the west-northwest; its screen place follows the heading.
  const sunBearing = -0.02;
  let rel = sunBearing - camera.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  if (Math.abs(rel) < 1.5) {
    const sx = width / 2 + Math.tan(rel) * height * 1.18;
    const sy = height * (0.4 + dusk * 0.13) + Math.tan(camera.pitch) * height * 0.5;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, height * 0.55);
    glow.addColorStop(0, rgb(palette.sun, 0.95));
    glow.addColorStop(0.12, rgb(palette.sun, 0.55));
    glow.addColorStop(1, rgb(palette.sun, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = rgb(mixColor(palette.sun, [255, 255, 255], 0.55));
    ctx.beginPath();
    ctx.arc(sx, sy, height * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  // Early stars as dusk deepens.
  if (dusk > 0.45) {
    ctx.fillStyle = `rgba(255,255,255,${(dusk - 0.45) * 1.4})`;
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 173.3) % width);
      const sy = ((i * 97.7) % (height * 0.42));
      const twinkle = 0.6 + 0.4 * Math.sin(timeSeconds * 2 + i);
      ctx.globalAlpha = twinkle;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

function drawSea(ctx, width, height, palette, horizonY, projector, camera, dusk, timeSeconds) {
  const grad = ctx.createLinearGradient(0, Math.max(0, horizonY), 0, height);
  grad.addColorStop(0, rgb(palette.seaFar));
  grad.addColorStop(1, rgb(palette.seaNear));
  ctx.fillStyle = grad;
  ctx.fillRect(0, Math.max(0, horizonY), width, height);
  // Haze band softens the sea/sky seam.
  const haze = ctx.createLinearGradient(0, horizonY - 26, 0, horizonY + 30);
  haze.addColorStop(0, rgb(palette.horizon, 0));
  haze.addColorStop(0.55, rgb(palette.horizon, 0.42));
  haze.addColorStop(1, rgb(palette.horizon, 0));
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizonY - 26, width, 56);

  // Sun glints: seeded sparkles that shimmer on the swell.
  ctx.strokeStyle = rgb(palette.sun, 0.5);
  ctx.lineWidth = 2;
  for (const glint of SUN_GLINTS) {
    const dx = glint.x - camera.x;
    const dz = glint.z - camera.z;
    if (dx * dx + dz * dz > 9000 * 9000) continue;
    const p = projector.project(glint.x, 0, glint.z);
    if (!p || p.x < -60 || p.x > width + 60 || p.y < horizonY || p.y > height) continue;
    const shimmer = 0.35 + 0.65 * Math.abs(Math.sin(timeSeconds * 1.7 + glint.phase));
    const len = Math.min(46, glint.length * p.scale * 0.6) * shimmer;
    ctx.globalAlpha = 0.16 + shimmer * 0.3 * (1 - dusk * 0.4);
    ctx.beginPath();
    ctx.moveTo(p.x - len / 2, p.y);
    ctx.lineTo(p.x + len / 2, p.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function islandRingPoints(island, fraction, segments) {
  const points = [];
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    // Slightly irregular coastline, deterministic per island.
    const wobble = 1 + 0.07 * Math.sin(angle * 3 + island.id * 1.7) + 0.045 * Math.sin(angle * 5 + island.id);
    const dist = island.radius * fraction * wobble;
    const x = island.x + Math.cos(angle) * dist;
    const z = island.z + Math.sin(angle) * dist;
    points.push({ x, z, y: Math.max(0, terrainHeightAt(x, z)) });
  }
  return points;
}

function drawProjectedPolygon(ctx, projector, points, fill) {
  const projected = projector.projectPolygon(points);
  if (projected.length < 3) return;
  ctx.beginPath();
  projected.forEach((p, i) => {
    const sx = Math.max(-2200, Math.min(3500, p.x));
    const sy = Math.max(-1400, Math.min(2200, p.y));
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function terrainColor(heightFraction, sunFacing, dusk) {
  const stops = [
    [0.0, [242, 220, 168]],  // beach sand
    [0.1, [150, 190, 104]],  // shore grass
    [0.3, [92, 168, 88]],
    [0.55, [58, 142, 76]],
    [0.8, [42, 116, 68]],
    [1.0, [104, 132, 92]],   // rocky crown
  ];
  let color = stops[stops.length - 1][1];
  for (let i = 1; i < stops.length; i++) {
    if (heightFraction <= stops[i][0]) {
      const t = (heightFraction - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
      color = mixColor(stops[i - 1][1], stops[i][1], t);
      break;
    }
  }
  // Sun from the north-west: westward slopes catch the light.
  const light = 0.82 + sunFacing * 0.3;
  const shade = (1 - dusk * 0.4) * light;
  return color.map((v, channel) => {
    let value = v * shade;
    if (channel === 0) value *= 1 + dusk * 0.18; // dusk warmth
    return Math.max(0, Math.min(255, Math.round(value)));
  });
}

// The island is a radial mesh: quads between concentric rings, shaded by
// height and sun aspect, so hills read as solid ground from any altitude.
function drawIsland(ctx, projector, island, dusk, distance) {
  const segments = distance > 11000 ? 20 : distance > 5500 ? 34 : 52;
  const fractions = distance > 11000
    ? [1.07, 0.95, 0.78, 0.55, 0.32, 0.12]
    : [1.07, 0.98, 0.9, 0.8, 0.68, 0.55, 0.42, 0.3, 0.18, 0.08];
  const rings = fractions.map((fraction) => islandRingPoints(island, fraction, segments));
  const centre = { x: island.x, z: island.z, y: Math.max(0, terrainHeightAt(island.x, island.z)) };
  const maxHeight = Math.max(40, island.peak);

  const quads = [];
  for (let ringIndex = 0; ringIndex < rings.length; ringIndex++) {
    const outer = rings[ringIndex];
    const inner = ringIndex + 1 < rings.length ? rings[ringIndex + 1] : null;
    for (let seg = 0; seg < segments; seg++) {
      const next = (seg + 1) % segments;
      const angle = ((seg + 0.5) / segments) * Math.PI * 2;
      const sunFacing = Math.max(0, Math.cos(angle - 2.4));
      if (inner) {
        const avgHeight = (outer[seg].y + inner[seg].y) / 2;
        quads.push({
          points: [outer[seg], outer[next], inner[next], inner[seg]],
          color: terrainColor(avgHeight / maxHeight, sunFacing, dusk),
          depth: ringIndex,
        });
      } else {
        quads.push({
          points: [outer[seg], outer[next], centre],
          color: terrainColor(centre.y / maxHeight, sunFacing, dusk),
          depth: ringIndex,
        });
      }
    }
  }
  // Outer (low) rings first, crown last: painter order within the island.
  for (const quad of quads) {
    drawProjectedPolygon(ctx, projector, quad.points, rgb(quad.color));
  }
}

function drawRunway(ctx, projector, island, isTarget, dusk, timeSeconds) {
  if (!island.runwayLength) return;
  const f = forwardVector(island.runwayHeading);
  const r = rightVector(island.runwayHeading);
  const halfL = island.runwayLength / 2;
  const halfW = island.runwayWidth / 2;
  const y = island.elevation + 1.2;
  const corner = (along, across) => ({
    x: island.x + f.x * along + r.x * across,
    z: island.z + f.z * along + r.z * across,
    y,
  });
  // Cleared apron, asphalt strip, edge lines.
  drawProjectedPolygon(ctx, projector,
    [corner(-halfL - 70, -halfW - 46), corner(halfL + 70, -halfW - 46), corner(halfL + 70, halfW + 46), corner(-halfL - 70, halfW + 46)],
    rgb(mixColor([196, 178, 138], [120, 96, 84], dusk)));
  drawProjectedPolygon(ctx, projector,
    [corner(-halfL, -halfW), corner(halfL, -halfW), corner(halfL, halfW), corner(-halfL, halfW)],
    rgb(mixColor([62, 66, 74], [40, 42, 54], dusk)));

  // Centreline dashes and threshold bars.
  ctx.fillStyle = "rgba(250,246,230,0.92)";
  const dashCount = Math.floor(island.runwayLength / 95);
  for (let i = 0; i < dashCount; i++) {
    const along = -halfL + 60 + i * 95;
    drawProjectedPolygon(ctx, projector,
      [corner(along, -3.2), corner(along + 42, -3.2), corner(along + 42, 3.2), corner(along, 3.2)],
      "rgba(250,246,230,0.92)");
  }
  for (const endSign of [-1, 1]) {
    for (let bar = -2; bar <= 2; bar++) {
      const across = bar * halfW * 0.34;
      const along = endSign * (halfL - 34);
      drawProjectedPolygon(ctx, projector,
        [corner(along - 22, across - 5), corner(along + 22, across - 5), corner(along + 22, across + 5), corner(along - 22, across + 5)],
        "rgba(250,246,230,0.95)");
    }
  }

  // Edge lights: amber dots, brighter at dusk; target strip pulses green.
  const lightCount = Math.floor(island.runwayLength / 130);
  for (let i = 0; i <= lightCount; i++) {
    const along = -halfL + (i / lightCount) * island.runwayLength;
    for (const sideSign of [-1, 1]) {
      const c = corner(along, sideSign * (halfW + 9));
      const p = projector.project(c.x, c.y + 2, c.z);
      if (!p) continue;
      const radius = Math.max(1.4, Math.min(5, p.scale * 2.4));
      const pulse = isTarget ? 0.7 + 0.3 * Math.sin(timeSeconds * 5 + i) : 1;
      ctx.fillStyle = isTarget
        ? `rgba(90,255,170,${0.75 * pulse})`
        : `rgba(255,196,96,${0.35 + dusk * 0.55})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTreesAndHouses(ctx, projector, camera, dusk) {
  const visible = [];
  for (const tree of TREES) {
    const dx = tree.x - camera.x;
    const dz = tree.z - camera.z;
    const distSq = dx * dx + dz * dz;
    if (distSq < 6500 * 6500) visible.push({ kind: "tree", item: tree, distSq });
  }
  for (const house of HOUSES) {
    const dx = house.x - camera.x;
    const dz = house.z - camera.z;
    const distSq = dx * dx + dz * dz;
    if (distSq < 7000 * 7000) visible.push({ kind: "house", item: house, distSq });
  }
  visible.sort((a, b) => b.distSq - a.distSq);
  const shade = 1 - dusk * 0.4;

  for (const entry of visible) {
    const item = entry.item;
    const base = projector.project(item.x, item.y, item.z);
    if (!base || base.x < -80 || base.x > 1400) continue;
    if (entry.kind === "tree") {
      const h = item.size * base.scale;
      if (h < 2.2) continue;
      const w = h * 0.42;
      ctx.fillStyle = `rgba(92,64,40,${0.9})`;
      ctx.fillRect(base.x - w * 0.07, base.y - h * 0.24, w * 0.14, h * 0.24);
      const green = mixColor([34, 104, 58], [72, 150, 72], item.tone).map((v) => Math.round(v * shade));
      ctx.fillStyle = rgb(green);
      for (let tier = 0; tier < 3; tier++) {
        const tierW = w * (1 - tier * 0.26);
        const tierBase = base.y - h * (0.16 + tier * 0.26);
        ctx.beginPath();
        ctx.moveTo(base.x - tierW / 2, tierBase);
        ctx.lineTo(base.x, tierBase - h * 0.42);
        ctx.lineTo(base.x + tierW / 2, tierBase);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      const h = item.size * base.scale;
      if (h < 2.5) continue;
      const w = h * 1.25;
      ctx.fillStyle = rgb(mixColor([244, 232, 208], [196, 168, 150], item.roof).map((v) => Math.round(v * shade)));
      ctx.fillRect(base.x - w / 2, base.y - h * 0.62, w, h * 0.62);
      ctx.fillStyle = rgb(mixColor([196, 84, 52], [140, 60, 48], item.roof).map((v) => Math.round(v * shade)));
      ctx.beginPath();
      ctx.moveTo(base.x - w * 0.62, base.y - h * 0.62);
      ctx.lineTo(base.x, base.y - h * 1.08);
      ctx.lineTo(base.x + w * 0.62, base.y - h * 0.62);
      ctx.closePath();
      ctx.fill();
      if (dusk > 0.35 && h > 7) {
        ctx.fillStyle = `rgba(255,214,130,${0.55 + dusk * 0.4})`;
        ctx.fillRect(base.x - w * 0.16, base.y - h * 0.42, w * 0.32, h * 0.26);
      }
    }
  }
}

function drawLighthouses(ctx, projector, dusk, timeSeconds) {
  for (const light of LIGHTHOUSES) {
    const base = projector.project(light.x, light.y, light.z);
    if (!base) continue;
    const h = 86 * base.scale;
    if (h < 5) continue;
    const w = Math.max(3, h * 0.16);
    for (let band = 0; band < 5; band++) {
      ctx.fillStyle = band % 2 ? "#c94f38" : "#f6ecd8";
      const bandY = base.y - (band / 5) * h;
      const bandW = w * (1 - band * 0.07);
      ctx.fillRect(base.x - bandW / 2, bandY - h / 5, bandW, h / 5 + 1);
    }
    ctx.fillStyle = "#26303a";
    ctx.fillRect(base.x - w * 0.42, base.y - h - h * 0.1, w * 0.84, h * 0.1);
    // Rotating beam, strongest at dusk.
    const beamAngle = timeSeconds * 0.7 + light.islandId;
    const beamLen = h * (2.2 + dusk * 3.4);
    const bx = base.x + Math.cos(beamAngle) * beamLen;
    const by = base.y - h + Math.sin(beamAngle) * beamLen * 0.22;
    const beamGrad = ctx.createLinearGradient(base.x, base.y - h, bx, by);
    beamGrad.addColorStop(0, `rgba(255,240,190,${0.34 + dusk * 0.4})`);
    beamGrad.addColorStop(1, "rgba(255,240,190,0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - h);
    ctx.lineTo(bx, by - h * 0.16);
    ctx.lineTo(bx, by + h * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath();
    ctx.arc(base.x, base.y - h - h * 0.04, Math.max(2, h * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawClouds(ctx, projector, camera, dusk, timeSeconds, behindPlane) {
  const sorted = CLOUDS
    .map((cloud) => {
      const driftX = cloud.x + Math.sin(timeSeconds * 0.01 + cloud.seed) * 120;
      const dx = driftX - camera.x;
      const dz = cloud.z - camera.z;
      return { cloud, driftX, distSq: dx * dx + dz * dz };
    })
    .filter((entry) => entry.distSq < 16000 * 16000)
    .sort((a, b) => b.distSq - a.distSq);

  for (const entry of sorted) {
    const { cloud } = entry;
    const p = projector.project(entry.driftX, cloud.y, cloud.z);
    if (!p || p.x < -500 || p.x > 1800 || p.y < -260 || p.y > 980) continue;
    const w = cloud.size * p.scale * 0.72;
    if (w < 26) continue;
    const near = entry.distSq < 900 * 900;
    if (behindPlane === near) continue; // near clouds wash over the plane last
    const warm = mixColor([255, 244, 228], [236, 168, 150], dusk);
    const shadow = mixColor([196, 208, 226], [110, 104, 150], dusk);
    for (let i = 0; i < cloud.puffs; i++) {
      const off = (i / (cloud.puffs - 1) - 0.5) * w * 0.72;
      const puffR = w * (0.2 + 0.1 * Math.sin(cloud.seed + i * 2.1));
      const puffY = p.y + Math.sin(cloud.seed * 3 + i) * w * 0.045;
      ctx.fillStyle = rgb(shadow, near ? 0.42 : 0.6);
      ctx.beginPath();
      ctx.ellipse(p.x + off, puffY + puffR * 0.4, puffR * 1.18, puffR * 0.66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgb(warm, near ? 0.5 : 0.85);
      ctx.beginPath();
      ctx.ellipse(p.x + off, puffY, puffR * 1.22, puffR * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(p.x + off - puffR * 0.3, puffY - puffR * 0.42, puffR * 0.72, puffR * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRing(ctx, projector, ring, timeSeconds, isNext) {
  const segments = 42;
  const f = forwardVector(ring.facing);
  const r = rightVector(ring.facing);
  const pulse = 1 + Math.sin(timeSeconds * 3.4 + ring.index) * 0.035;
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const across = Math.cos(angle) * ring.radius * pulse;
    const up = Math.sin(angle) * ring.radius * pulse;
    const p = projector.project(
      ring.x + r.x * across,
      ring.y + up,
      ring.z + r.z * across,
    );
    if (!p) return;
    points.push(p);
  }
  const centre = projector.project(ring.x, ring.y, ring.z);
  if (!centre) return;
  const depthFade = Math.max(0.25, Math.min(1, 2600 / centre.fwd));

  // Halo, bright rim, inner sparkle ticks.
  for (const pass of [
    { width: 17, style: `rgba(255,166,66,${0.20 * depthFade})` },
    { width: 8, style: ring.taken ? "rgba(120,200,160,0.35)" : `rgba(255,190,80,${0.95 * depthFade})` },
    { width: 3, style: ring.taken ? "rgba(180,240,205,0.4)" : `rgba(255,246,214,${depthFade})` },
  ]) {
    ctx.strokeStyle = pass.style;
    ctx.lineWidth = pass.width * Math.max(0.4, Math.min(1.6, centre.scale * 1.4));
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }
  if (!ring.taken && isNext) {
    ctx.fillStyle = `rgba(255,220,140,${0.9 * depthFade})`;
    for (let i = 0; i < 8; i++) {
      const angle = timeSeconds * 1.6 + (i / 8) * Math.PI * 2;
      const idx = Math.floor(((angle % (Math.PI * 2)) / (Math.PI * 2)) * segments);
      const p = points[Math.abs(idx) % segments];
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  void f;
}

function drawTargetBeacon(ctx, projector, island, dusk, timeSeconds) {
  const base = projector.project(island.x, island.elevation, island.z);
  const top = projector.project(island.x, island.elevation + 900, island.z);
  if (!base || !top) return;
  const widthPx = Math.max(5, Math.min(42, base.scale * 26));
  const grad = ctx.createLinearGradient(0, top.y, 0, base.y);
  grad.addColorStop(0, "rgba(110,255,190,0)");
  grad.addColorStop(1, `rgba(110,255,190,${0.16 + dusk * 0.22 + Math.sin(timeSeconds * 2.4) * 0.05})`);
  ctx.fillStyle = grad;
  ctx.fillRect(base.x - widthPx / 2, top.y, widthPx, base.y - top.y);
  // Bouncing marker chevron over the strip.
  const bounce = Math.sin(timeSeconds * 3) * 7;
  const my = top.y + 130 * Math.min(1, base.scale) + bounce;
  ctx.fillStyle = "rgba(110,255,190,0.95)";
  ctx.beginPath();
  ctx.moveTo(base.x - 15, my);
  ctx.lineTo(base.x + 15, my);
  ctx.lineTo(base.x, my + 20);
  ctx.closePath();
  ctx.fill();
}

function drawPlaneShadow(ctx, projector, plane) {
  const ground = Math.max(0, terrainHeightAt(plane.x, plane.z));
  const heightAbove = plane.y - ground;
  if (heightAbove > 700) return;
  const p = projector.project(plane.x + 26, ground + 1, plane.z + 10);
  if (!p) return;
  const size = Math.max(6, Math.min(90, p.scale * 30)) * (1 - heightAbove / 1400);
  ctx.fillStyle = `rgba(10,30,40,${0.32 * (1 - heightAbove / 760)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, size * 1.7, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawScene(ctx, state, width, height) {
  const { plane, mission, rings, dusk, timeSeconds, viewMode } = state;
  const palette = skyPalette(dusk);
  const camera = createCamera(plane, viewMode);
  const projector = makeProjector(camera, width, height);

  drawSky(ctx, width, height, palette, camera, dusk, timeSeconds);
  drawSea(ctx, width, height, palette, projector.horizonY, projector, camera, dusk, timeSeconds);
  drawClouds(ctx, projector, camera, dusk, timeSeconds, true);

  // Islands far to near, each with its strip.
  const targetIsland = ISLANDS[mission.to];
  const ordered = ISLANDS
    .map((island) => ({
      island,
      dist: Math.hypot(island.x - camera.x, island.z - camera.z),
    }))
    .sort((a, b) => b.dist - a.dist);
  for (const entry of ordered) {
    if (entry.dist > 19000) continue;
    drawIsland(ctx, projector, entry.island, dusk, entry.dist);
    drawRunway(ctx, projector, entry.island, entry.island.id === targetIsland.id, dusk, timeSeconds);
  }
  drawTreesAndHouses(ctx, projector, camera, dusk);
  drawLighthouses(ctx, projector, dusk, timeSeconds);
  drawTargetBeacon(ctx, projector, targetIsland, dusk, timeSeconds);

  const nextRing = rings.find((ring) => !ring.taken);
  const orderedRings = [...rings].sort((a, b) =>
    Math.hypot(b.x - camera.x, b.z - camera.z) - Math.hypot(a.x - camera.x, a.z - camera.z));
  for (const ring of orderedRings) {
    drawRing(ctx, projector, ring, timeSeconds, ring === nextRing);
  }

  drawPlaneShadow(ctx, projector, plane);

  if (viewMode === "cockpit") {
    drawCockpitFrame(ctx, width, height, plane, timeSeconds);
  } else {
    const planeScreen = projector.project(plane.x, plane.y, plane.z);
    const px = planeScreen ? planeScreen.x : width / 2;
    const py = planeScreen ? planeScreen.y : height * 0.58;
    const scale = Math.max(0.72, Math.min(1.25, height / 720)) * 1.02;
    drawChasePlane(ctx, px, py, scale, plane, timeSeconds);
  }

  drawClouds(ctx, projector, camera, dusk, timeSeconds, false);

  // Gentle vignette to seat the HUD.
  const vignette = ctx.createRadialGradient(width / 2, height / 2, height * 0.42, width / 2, height / 2, height * 0.95);
  vignette.addColorStop(0, "rgba(8,12,24,0)");
  vignette.addColorStop(1, "rgba(8,12,24,0.34)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}
