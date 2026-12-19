// plane-render.js — the courier aircraft, drawn as a built machine: tapered
// fuselage, high wing with struts, tail feathers, spinning prop disc, fixed
// gear, cream-and-teal livery with a parcel stripe. Chase and cockpit views.

function roundedPath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
}

export function drawChasePlane(ctx, cx, cy, scale, plane, timeSeconds) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  ctx.scale(scale, scale);
  const bob = Math.sin(timeSeconds * 7) * 0.6;
  ctx.translate(0, bob);

  // Soft contact shadow handled by the scene; here: airframe only.
  // Tailplane first (behind fuselage from chase view).
  ctx.fillStyle = "#175e63";
  roundedPath(ctx, [[-58, 26], [-14, 14], [14, 14], [58, 26], [52, 36], [-52, 36]]);
  ctx.fill();
  ctx.fillStyle = "#f4e3c2";
  roundedPath(ctx, [[-58, 26], [-14, 14], [-10, 20], [-50, 33]]);
  ctx.fill();
  roundedPath(ctx, [[58, 26], [14, 14], [10, 20], [50, 33]]);
  ctx.fill();

  // Vertical fin with rudder stripe.
  ctx.fillStyle = "#1b7a80";
  roundedPath(ctx, [[-5, 18], [0, -34], [7, -36], [11, 18]]);
  ctx.fill();
  ctx.fillStyle = "#e4572e";
  roundedPath(ctx, [[0, -34], [7, -36], [8, -14], [1, -13]]);
  ctx.fill();

  // Main wing: long high wing, slight dihedral, teal tips.
  const wingGrad = ctx.createLinearGradient(-170, 0, 170, 0);
  wingGrad.addColorStop(0, "#14666d");
  wingGrad.addColorStop(0.5, "#f7ead0");
  wingGrad.addColorStop(1, "#14666d");
  ctx.fillStyle = wingGrad;
  roundedPath(ctx, [[-172, -6], [-24, -20], [24, -20], [172, -6], [166, 8], [24, -2], [-24, -2], [-166, 8]]);
  ctx.fill();
  ctx.strokeStyle = "rgba(20,40,50,0.35)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Aileron hinge lines + parcel roundels on the wing.
  ctx.strokeStyle = "rgba(20,60,66,0.5)";
  ctx.lineWidth = 1.2;
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 66, -13);
    ctx.lineTo(sx * 158, -2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx * 118, -6, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#e4572e";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx * 118, -6, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "#f7ead0";
    ctx.fill();
  }

  // Wing struts down to the fuselage.
  ctx.strokeStyle = "#0f4a50";
  ctx.lineWidth = 3;
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 74, -5);
    ctx.lineTo(sx * 15, 20);
    ctx.stroke();
  }

  // Fuselage: cream body tapering to the tail, teal cheatline.
  const bodyGrad = ctx.createLinearGradient(0, -34, 0, 44);
  bodyGrad.addColorStop(0, "#fff6e0");
  bodyGrad.addColorStop(0.55, "#f1ddba");
  bodyGrad.addColorStop(1, "#c9a876");
  ctx.fillStyle = bodyGrad;
  roundedPath(ctx, [[-17, -26], [17, -26], [21, 8], [13, 38], [0, 46], [-13, 38], [-21, 8]]);
  ctx.fill();
  ctx.strokeStyle = "rgba(90,60,30,0.4)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#17737a";
  roundedPath(ctx, [[-20, 12], [20, 12], [16, 24], [-16, 24]]);
  ctx.fill();
  ctx.fillStyle = "#e4572e";
  ctx.fillRect(-19, 24, 38, 4);

  // Cabin glass with a warm interior hint and pilot silhouette.
  const glassGrad = ctx.createLinearGradient(0, -30, 0, -2);
  glassGrad.addColorStop(0, "#bfe6ef");
  glassGrad.addColorStop(1, "#3d7d96");
  ctx.fillStyle = glassGrad;
  roundedPath(ctx, [[-14, -28], [14, -28], [16, -4], [-16, -4]]);
  ctx.fill();
  ctx.fillStyle = "rgba(40,30,24,0.85)";
  ctx.beginPath();
  ctx.arc(0, -13, 6.5, 0, Math.PI * 2);
  ctx.fill();
  roundedPath(ctx, [[-7, -2], [7, -2], [5, -9], [-5, -9]]);
  ctx.fill();
  ctx.fillStyle = "#e4572e"; // scarf
  roundedPath(ctx, [[-6, -8], [6, -8], [9, -3], [-3, -4]]);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-11, -26);
  ctx.lineTo(-4, -7);
  ctx.stroke();

  // Engine cowling ring at the nose (seen over the cabin from behind).
  ctx.fillStyle = "#175e63";
  ctx.beginPath();
  ctx.ellipse(0, -34, 15, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Propeller disc: translucent blur + two blades caught mid-spin.
  const propAlpha = 0.10 + plane.throttle * 0.16;
  ctx.fillStyle = `rgba(230,240,245,${propAlpha})`;
  ctx.beginPath();
  ctx.ellipse(0, -38, 62, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(240,248,250,${propAlpha + 0.12})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -38, 62, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(0, -38);
  ctx.rotate(Math.sin(plane.propAngle) * 0.14);
  ctx.fillStyle = "rgba(46,34,24,0.88)";
  roundedPath(ctx, [[-60, -3], [-8, -5], [8, -5], [60, -3], [58, 3], [-58, 3]]);
  ctx.fill();
  ctx.fillStyle = "#e8c96a";
  ctx.fillRect(-60, -3, 7, 6);
  ctx.fillRect(53, -3, 7, 6);
  ctx.restore();
  ctx.fillStyle = "#2b2b30";
  ctx.beginPath();
  ctx.arc(0, -38, 5, 0, Math.PI * 2);
  ctx.fill();

  // Fixed gear: legs, spats and wheels, tailwheel.
  ctx.strokeStyle = "#24424a";
  ctx.lineWidth = 5;
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 13, 34);
    ctx.lineTo(sx * 30, 58);
    ctx.stroke();
    ctx.fillStyle = "#17737a";
    roundedPath(ctx, [[sx * 30 - 9, 52], [sx * 30 + 9, 52], [sx * 30 + 7, 68], [sx * 30 - 7, 68]]);
    ctx.fill();
    ctx.fillStyle = "#1d1d22";
    ctx.beginPath();
    ctx.ellipse(sx * 30, 70, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d8d2c4";
    ctx.beginPath();
    ctx.arc(sx * 30, 70, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#1d1d22";
  ctx.beginPath();
  ctx.arc(0, 50, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Navigation lights: red port, green starboard, blinking strobe.
  const blink = Math.sin(timeSeconds * 6) > 0.72;
  ctx.fillStyle = "#ff4444";
  ctx.beginPath(); ctx.arc(-170, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#37e08b";
  ctx.beginPath(); ctx.arc(170, 0, 4, 0, Math.PI * 2); ctx.fill();
  if (blink) {
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath(); ctx.arc(0, -38, 5, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

// Cockpit view: glareshield, nose and prop ahead, wing roots at the edges.
export function drawCockpitFrame(ctx, width, height, plane, timeSeconds) {
  const horizonDip = plane.pitch * height * 0.12;
  ctx.save();
  ctx.translate(width / 2, height * 0.62 + horizonDip);
  ctx.rotate(plane.roll * 0.9);

  // Wing roots sweeping in from both lower corners.
  ctx.fillStyle = "#14666d";
  roundedPath(ctx, [[-width * 0.62, height * 0.34], [-width * 0.13, height * 0.1], [-width * 0.1, height * 0.2], [-width * 0.55, height * 0.46]]);
  ctx.fill();
  roundedPath(ctx, [[width * 0.62, height * 0.34], [width * 0.13, height * 0.1], [width * 0.1, height * 0.2], [width * 0.55, height * 0.46]]);
  ctx.fill();
  ctx.fillStyle = "#f7ead0";
  roundedPath(ctx, [[-width * 0.5, height * 0.33], [-width * 0.14, height * 0.13], [-width * 0.12, height * 0.18], [-width * 0.44, height * 0.4]]);
  ctx.fill();
  roundedPath(ctx, [[width * 0.5, height * 0.33], [width * 0.14, height * 0.13], [width * 0.12, height * 0.18], [width * 0.44, height * 0.4]]);
  ctx.fill();

  // Engine cowling nose.
  const noseGrad = ctx.createLinearGradient(0, -height * 0.05, 0, height * 0.3);
  noseGrad.addColorStop(0, "#1b7a80");
  noseGrad.addColorStop(1, "#0d3f45");
  ctx.fillStyle = noseGrad;
  roundedPath(ctx, [[-width * 0.058, height * 0.3], [-width * 0.04, height * 0.03], [0, 0], [width * 0.04, height * 0.03], [width * 0.058, height * 0.3]]);
  ctx.fill();
  ctx.fillStyle = "#e4572e";
  ctx.fillRect(-width * 0.046, height * 0.13, width * 0.092, 6);

  // Prop disc ahead of the nose.
  const propAlpha = 0.08 + plane.throttle * 0.15;
  ctx.fillStyle = `rgba(235,245,248,${propAlpha})`;
  ctx.beginPath();
  ctx.ellipse(0, -height * 0.04, width * 0.17, height * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(0, -height * 0.04);
  ctx.rotate(plane.propAngle % Math.PI);
  ctx.fillStyle = "rgba(46,34,24,0.26)";
  roundedPath(ctx, [[-5, -height * 0.19], [5, -height * 0.19], [3, height * 0.19], [-3, height * 0.19]]);
  ctx.fill();
  ctx.rotate(Math.PI / 2);
  roundedPath(ctx, [[-5, -height * 0.19], [5, -height * 0.19], [3, height * 0.19], [-3, height * 0.19]]);
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // Glareshield / dashboard shelf across the bottom (instruments in hud.js).
  const dashGrad = ctx.createLinearGradient(0, height * 0.8, 0, height);
  dashGrad.addColorStop(0, "#23262e");
  dashGrad.addColorStop(1, "#101216");
  ctx.fillStyle = dashGrad;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height * 0.86);
  ctx.quadraticCurveTo(width / 2, height * 0.76, width, height * 0.86);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(232,201,106,0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.86);
  ctx.quadraticCurveTo(width / 2, height * 0.76, width, height * 0.86);
  ctx.stroke();

  // Windscreen posts.
  ctx.strokeStyle = "rgba(20,26,32,0.85)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(width * 0.06, height * 0.88);
  ctx.lineTo(width * 0.2, 0);
  ctx.moveTo(width * 0.94, height * 0.88);
  ctx.lineTo(width * 0.8, 0);
  ctx.stroke();
}
