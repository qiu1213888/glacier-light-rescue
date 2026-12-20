// Chase-view renderer. The camera rides behind and above the ski plane;
// the snowfield is a projected height-field mesh, so ridges, the frozen
// river, the lake strip and the glacier shoulder all occlude honestly.
import { clamp, lerp, TAU } from "./random.js";
import { isOnRunway, riverCentreX, RUNWAY, terrainHeight } from "./world.js";

export function makeCamera(plane, width, height) {
  const heading = plane.heading * Math.PI / 180;
  const pitch = plane.pitch * Math.PI / 180;
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const rx = Math.cos(heading), rz = -Math.sin(heading);
  const cam = {
    x: plane.x - fx * 58, y: plane.y + 19 - plane.pitch * 0.35, z: plane.z - fz * 58,
    fx, fz, rx, rz, pitch, width, height,
    focal: height * 1.12, horizon: height * 0.405 + plane.pitch * 4.2,
    bank: plane.bank,
  };
  cam.project = (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const side = dx * rx + dz * rz;
    const ahead = dx * fx + dz * fz;
    if (ahead < 8) return null;
    const up = dy - ahead * Math.sin(pitch) * 0.55;
    return {
      x: width / 2 + (side / ahead) * cam.focal,
      y: cam.horizon - (up / ahead) * cam.focal,
      ahead, scale: cam.focal / ahead,
    };
  };
  return cam;
}

function sky(ctx, cam, scenery, time) {
  const { width: w, height: h } = cam;
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  grad.addColorStop(0, "#030b1d"); grad.addColorStop(0.42, "#082642");
  grad.addColorStop(0.78, "#155e6b"); grad.addColorStop(1, "#2b7f7d");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);

  const heading = Math.atan2(cam.fx, cam.fz);
  for (const star of scenery.stars) {
    let rel = star.a - heading;
    while (rel > Math.PI) rel -= TAU;
    while (rel < -Math.PI) rel += TAU;
    if (Math.abs(rel) > 1.15) continue;
    const x = w / 2 + Math.tan(rel) * cam.focal;
    const y = cam.horizon - star.e * h * 0.62;
    if (y < -4 || y > cam.horizon) continue;
    ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(time * 0.7 + star.tw));
    ctx.fillStyle = "#dff2ff";
    ctx.beginPath(); ctx.arc(x, y, star.s, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Aurora curtains: three translucent ribbons breathing over the ridge.
  const bands = [
    { base: 0.10, amp: 34, col: "rgba(64,255,178,", a: 0.30, ph: 0 },
    { base: 0.17, amp: 46, col: "rgba(38,220,255,", a: 0.20, ph: 2.1 },
    { base: 0.05, amp: 26, col: "rgba(178,120,255,", a: 0.16, ph: 4.0 },
  ];
  for (const band of bands) {
    ctx.beginPath();
    for (let x = -40; x <= w + 40; x += 32) {
      const sway = Math.sin(x / 310 + time * 0.22 + band.ph) * band.amp
        + Math.sin(x / 117 - time * 0.13 + band.ph) * band.amp * 0.35;
      const y = h * band.base + sway + (x / w) * h * 0.05;
      if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = w + 40; x >= -40; x -= 32) {
      const sway = Math.sin(x / 310 + time * 0.22 + band.ph) * band.amp;
      ctx.lineTo(x, h * band.base + sway + h * 0.20 + 26 * Math.sin(x / 190 + band.ph));
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, h * band.base - 30, 0, h * band.base + h * 0.24);
    g.addColorStop(0, band.col + band.a + ")");
    g.addColorStop(1, band.col + "0)");
    ctx.fillStyle = g; ctx.fill();
  }

  // Moon, fixed in the north-east sky.
  let rel = 0.72 - heading;
  while (rel > Math.PI) rel -= TAU;
  while (rel < -Math.PI) rel += TAU;
  if (Math.abs(rel) < 1.05) {
    const mx = w / 2 + Math.tan(rel) * cam.focal, my = h * 0.13;
    const glow = ctx.createRadialGradient(mx, my, 4, mx, my, 74);
    glow.addColorStop(0, "rgba(235,246,255,.85)");
    glow.addColorStop(0.32, "rgba(190,220,255,.28)");
    glow.addColorStop(1, "rgba(190,220,255,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(mx, my, 74, 0, TAU); ctx.fill();
    ctx.fillStyle = "#f4f9ff"; ctx.beginPath(); ctx.arc(mx, my, 21, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(170,195,220,.5)";
    ctx.beginPath(); ctx.arc(mx - 7, my + 4, 4.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 6, my - 7, 3.2, 0, TAU); ctx.fill();
  }
}

function groundColour(x, z, h, ahead) {
  const fog = clamp(1 - ahead / 3300, 0.07, 1);
  let r, g, b;
  if (isOnRunway(x, z, 3)) { r = 148; g = 178; b = 205; }
  else if (Math.abs(x - riverCentreX(z)) < 62 && h < 90) { r = 52; g = 116; b = 158; }
  else {
    const stops = [[0, 198, 220, 239], [140, 178, 206, 231], [340, 152, 188, 224],
      [600, 130, 170, 212], [980, 232, 242, 252]];
    let i = 0;
    while (i < stops.length - 2 && h > stops[i + 1][0]) i++;
    const t = clamp((h - stops[i][0]) / (stops[i + 1][0] - stops[i][0]), 0, 1);
    r = lerp(stops[i][1], stops[i + 1][1], t);
    g = lerp(stops[i][2], stops[i + 1][2], t);
    b = lerp(stops[i][3], stops[i + 1][3], t);
  }
  const shade = 0.95 + 0.05 * Math.sin(x / 97 + z / 131);
  r = lerp(28, r * shade, fog); g = lerp(66, g * shade, fog); b = lerp(96, b * shade, fog);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function ground(ctx, cam) {
  const rows = [];
  for (let i = 0; i <= 34; i++) rows.push(30 * Math.pow(1.16, i));
  const cols = [];
  for (let i = -20; i <= 20; i++) cols.push(i / 20);
  const grid = rows.map((ahead) => cols.map((sideFrac) => {
    const side = sideFrac * (ahead * 1.38 + 80);
    const x = cam.x + cam.fx * ahead + cam.rx * side;
    const z = cam.z + cam.fz * ahead + cam.rz * side;
    const h = terrainHeight(x, z);
    return { x, z, h, ahead, p: cam.project(x, h, z) };
  }));
  for (let r = grid.length - 2; r >= 0; r--) {
    for (let c = 0; c < cols.length - 1; c++) {
      const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const mx = (a.x + d.x) / 2, mz = (a.z + d.z) / 2, mh = (a.h + d.h) / 2;
      ctx.fillStyle = groundColour(mx, mz, mh, a.ahead);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d.p.x, d.p.y); ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath(); ctx.fill();
    }
  }
  // Runway paint and edge lamps, drawn on the mesh so they sit on the ice.
  const corners = [
    [-RUNWAY.width / 2, -RUNWAY.length / 2], [RUNWAY.width / 2, -RUNWAY.length / 2],
    [RUNWAY.width / 2, RUNWAY.length / 2], [-RUNWAY.width / 2, RUNWAY.length / 2],
  ].map(([x, z]) => cam.project(x, terrainHeight(x, z) + 1.2, z));
  if (corners.every(Boolean)) {
    ctx.beginPath();
    corners.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = "rgba(43,78,116,.94)"; ctx.fill();
    ctx.strokeStyle = "rgba(255,214,120,.95)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = "rgba(240,250,255,.92)";
    for (let z = -RUNWAY.length / 2 + 40; z < RUNWAY.length / 2 - 20; z += 92) {
      const p1 = cam.project(0, 3.4, z), p2 = cam.project(0, 3.4, z + 46);
      if (!p1 || !p2) continue;
      ctx.lineWidth = clamp(p1.scale * 3.2, 1, 7);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }
  }
}

function pine(ctx, p, s, tone) {
  const trunk = s * 0.16;
  ctx.fillStyle = "#3a2a20";
  ctx.fillRect(p.x - s * 0.03, p.y - trunk, s * 0.06, trunk);
  const greens = ["#0d3b34", "#11473c", "#0a322e"];
  ctx.fillStyle = greens[Math.min(2, (tone * 3) | 0)];
  for (let i = 0; i < 3; i++) {
    const wHalf = s * (0.34 - i * 0.085);
    const baseY = p.y - trunk - i * s * 0.24;
    ctx.beginPath();
    ctx.moveTo(p.x - wHalf, baseY); ctx.lineTo(p.x + wHalf, baseY);
    ctx.lineTo(p.x, baseY - s * 0.42); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "rgba(235,246,255,.75)";
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.09, p.y - s * 0.86); ctx.lineTo(p.x + s * 0.09, p.y - s * 0.86);
  ctx.lineTo(p.x, p.y - s * 1.02); ctx.closePath(); ctx.fill();
}

function cabin(ctx, p, s) {
  const wHalf = s * 0.62, wallH = s * 0.42;
  ctx.fillStyle = "#5a3b28";
  ctx.fillRect(p.x - wHalf, p.y - wallH, wHalf * 2, wallH);
  ctx.fillStyle = "#e8f2fb";
  ctx.beginPath();
  ctx.moveTo(p.x - wHalf * 1.18, p.y - wallH); ctx.lineTo(p.x + wHalf * 1.18, p.y - wallH);
  ctx.lineTo(p.x, p.y - wallH - s * 0.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd977";
  const win = Math.max(2, s * 0.13);
  ctx.fillRect(p.x - wHalf * 0.55, p.y - wallH * 0.72, win, win);
  ctx.fillRect(p.x + wHalf * 0.3, p.y - wallH * 0.72, win, win);
  ctx.fillStyle = "rgba(255,190,90,.28)";
  ctx.beginPath(); ctx.arc(p.x, p.y - wallH * 0.55, s * 0.75, 0, TAU); ctx.fill();
}

function scenery(ctx, cam, data, time) {
  const items = [];
  for (const tree of data.pines) {
    const p = cam.project(tree.x, tree.h, tree.z);
    if (p && p.ahead < 2600 && p.x > -80 && p.x < cam.width + 80) {
      items.push({ p, draw: () => pine(ctx, p, clamp(tree.s * p.scale, 2, 150), tree.tone) });
    }
  }
  for (const hut of data.cabins) {
    const p = cam.project(hut.x, hut.h, hut.z);
    if (p && p.ahead < 2600) {
      items.push({ p, draw: () => cabin(ctx, p, clamp(hut.s * p.scale, 3, 170)) });
    }
  }
  for (const lamp of data.lamps) {
    const p = cam.project(lamp.x, terrainHeight(lamp.x, lamp.z) + 3, lamp.z);
    if (p && p.ahead < 2400) {
      items.push({ p, draw: () => {
        const r = clamp(2.6 * p.scale, 1.4, 7);
        ctx.fillStyle = "rgba(255,205,110,.32)";
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, TAU); ctx.fill();
        ctx.fillStyle = "#ffe2a0";
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
      } });
    }
  }
  items.sort((a, b) => b.p.ahead - a.p.ahead);
  for (const item of items) item.draw();
  void time;
}

function ring(ctx, cam, target, index, active, done, time) {
  const centre = cam.project(target.x, target.y, target.z);
  if (!centre) return null;
  // Circle axes: horizontal across the course line, plus world up.
  const ax = -target.nz, az = target.nx;
  const pts = [];
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * TAU;
    const off = Math.cos(a) * target.radius, up = Math.sin(a) * target.radius;
    const p = cam.project(target.x + ax * off, target.y + up, target.z + az * off);
    if (!p) return centre;
    pts.push(p);
  }
  const pulse = active ? 1 + 0.05 * Math.sin(time * 4.2) : 1;
  ctx.save();
  ctx.translate(centre.x, centre.y); ctx.scale(pulse, pulse); ctx.translate(-centre.x, -centre.y);
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  if (done) {
    ctx.strokeStyle = "rgba(110,255,190,.55)"; ctx.lineWidth = 3; ctx.stroke();
  } else if (active) {
    ctx.strokeStyle = "rgba(255,170,40,.35)";
    ctx.lineWidth = clamp(centre.scale * 15, 5, 26); ctx.stroke();
    ctx.strokeStyle = "#ffb02e";
    ctx.lineWidth = clamp(centre.scale * 6.5, 3, 13); ctx.stroke();
    ctx.strokeStyle = "#fff3cf"; ctx.lineWidth = 2; ctx.stroke();
    // Flare column to the stranded party below.
    const foot = cam.project(target.x, terrainHeight(target.x, target.z), target.z);
    if (foot) {
      ctx.strokeStyle = "rgba(255,120,70,.5)"; ctx.lineWidth = 3;
      ctx.setLineDash([7, 9]); ctx.lineDashOffset = -time * 42;
      ctx.beginPath(); ctx.moveTo(centre.x, centre.y + target.radius * centre.scale);
      ctx.lineTo(foot.x, foot.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#ff9a5c";
      ctx.beginPath(); ctx.arc(foot.x, foot.y, clamp(5 * foot.scale, 2, 9), 0, TAU); ctx.fill();
    }
    const labelR = clamp(15 * centre.scale + 9, 13, 30);
    ctx.fillStyle = "#ffb02e";
    ctx.beginPath(); ctx.arc(centre.x, centre.y - target.radius * centre.scale - labelR * 0.4, labelR, 0, TAU); ctx.fill();
    ctx.fillStyle = "#231300";
    ctx.font = `bold ${labelR * 1.15}px Georgia, serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(index + 1), centre.x, centre.y - target.radius * centre.scale - labelR * 0.36);
  } else {
    ctx.strokeStyle = "rgba(160,215,255,.42)"; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.restore();
  return centre;
}

export function drawPlane(ctx, plane, time, width, height) {
  const cx = width / 2;
  const cy = height * 0.585 - plane.pitch * 2.1;
  const s = clamp(width / 1280, 0.62, 1.25);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank * Math.PI / 180 * 0.82);
  ctx.scale(s, s);
  // Shadowless night glow from the landing light.
  const glow = ctx.createRadialGradient(0, 10, 8, 0, 10, 230);
  glow.addColorStop(0, "rgba(255,225,160,.20)"); glow.addColorStop(1, "rgba(255,225,160,0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 10, 230, 0, TAU); ctx.fill();

  // Main wing (high-wing rescue monoplane) with red tips.
  ctx.fillStyle = "#e8eef4";
  ctx.beginPath();
  ctx.moveTo(-252, -38); ctx.lineTo(-58, -58); ctx.lineTo(58, -58); ctx.lineTo(252, -38);
  ctx.lineTo(238, -16); ctx.lineTo(52, -34); ctx.lineTo(-52, -34); ctx.lineTo(-238, -16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c9332e";
  ctx.beginPath(); ctx.moveTo(-252, -38); ctx.lineTo(-196, -44); ctx.lineTo(-190, -22); ctx.lineTo(-238, -16); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(252, -38); ctx.lineTo(196, -44); ctx.lineTo(190, -22); ctx.lineTo(238, -16); ctx.closePath(); ctx.fill();
  // Wing struts.
  ctx.strokeStyle = "#9fb2c4"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-150, -30); ctx.lineTo(-38, 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(150, -30); ctx.lineTo(38, 26); ctx.stroke();
  // Navigation lights.
  const blink = Math.sin(time * 5.2) > 0.55;
  ctx.fillStyle = "#ff4444"; ctx.beginPath(); ctx.arc(-248, -27, 6, 0, TAU); ctx.fill();
  ctx.fillStyle = "#37e08b"; ctx.beginPath(); ctx.arc(248, -27, 6, 0, TAU); ctx.fill();
  if (blink) {
    ctx.fillStyle = "rgba(255,255,255,.95)";
    ctx.beginPath(); ctx.arc(-248, -27, 11, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(248, -27, 11, 0, TAU); ctx.fill();
  }
  // Fuselage, seen from behind and slightly above.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, "#b9c9d8"); body.addColorStop(0.5, "#f2f6fa"); body.addColorStop(1, "#a9bccf");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-40, -52); ctx.quadraticCurveTo(0, -70, 40, -52);
  ctx.lineTo(34, 44); ctx.quadraticCurveTo(0, 66, -34, 44);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c9332e";
  ctx.fillRect(-37, 6, 74, 15);
  // Rescue cross on the tail cone.
  ctx.fillStyle = "#ffffff"; ctx.fillRect(-13, -30, 26, 26);
  ctx.fillStyle = "#c9332e";
  ctx.fillRect(-4, -27, 8, 20); ctx.fillRect(-10, -21, 20, 8);
  // Cabin windows glowing amber.
  ctx.fillStyle = "#ffd977";
  ctx.beginPath(); ctx.roundRect(-31, -50, 24, 17, 5); ctx.fill();
  ctx.beginPath(); ctx.roundRect(7, -50, 24, 17, 5); ctx.fill();
  ctx.fillStyle = "rgba(90,50,10,.55)";
  ctx.fillRect(-20, -50, 4, 17); ctx.fillRect(17, -50, 4, 17);
  // Tailplane and fin.
  ctx.fillStyle = "#dbe5ef";
  ctx.beginPath();
  ctx.moveTo(-104, 52); ctx.lineTo(-24, 40); ctx.lineTo(24, 40); ctx.lineTo(104, 52);
  ctx.lineTo(92, 66); ctx.lineTo(-92, 66); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c9332e";
  ctx.beginPath();
  ctx.moveTo(-9, 44); ctx.lineTo(9, 44); ctx.lineTo(7, -6); ctx.quadraticCurveTo(0, -20, -7, -6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 13px Georgia, serif";
  ctx.textAlign = "center"; ctx.fillText("R-7", 0, 30);
  // Skis and legs.
  ctx.strokeStyle = "#7e93a8"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-30, 52); ctx.lineTo(-58, 96); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(30, 52); ctx.lineTo(58, 96); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6, 60); ctx.lineTo(0, 92); ctx.stroke();
  ctx.fillStyle = "#31465c";
  for (const sx of [-58, 58]) {
    ctx.beginPath(); ctx.roundRect(sx - 42, 94, 88, 9, 5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(sx + 44, 94); ctx.quadraticCurveTo(sx + 62, 88, sx + 58, 78);
    ctx.lineTo(sx + 44, 86); ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.roundRect(-26, 92, 54, 7, 4); ctx.fill();
  // Propeller blur hinted at the nose edges.
  ctx.strokeStyle = `rgba(220,235,250,${0.10 + plane.throttle * 0.16})`;
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.ellipse(0, -34, 118, 20, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}

export function renderScene(ctx, plane, sceneryData, rings, nextRing, time) {
  const { width, height } = ctx.canvas;
  const cam = makeCamera(plane, width, height);
  ctx.save();
  // Roll the whole world a little against the bank for feel.
  ctx.translate(width / 2, height * 0.52);
  ctx.rotate(plane.bank * Math.PI / 180 * 0.16);
  ctx.translate(-width / 2, -height * 0.52);
  sky(ctx, cam, sceneryData, time);
  ground(ctx, cam);
  scenery(ctx, cam, sceneryData, time);
  const centres = rings.map((target, i) =>
    ring(ctx, cam, target, i, i === nextRing, i < nextRing, time));
  ctx.restore();
  drawPlane(ctx, plane, time, width, height);
  return { cam, nextCentre: nextRing < rings.length ? centres[nextRing] : null };
}
