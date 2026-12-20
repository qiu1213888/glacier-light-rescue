// Lit instruments: a dashboard of round gauges across the bottom, a
// compass tape with the numeric heading, big altitude / speed / heading
// readouts, a valley minimap and the objective banner.
import { clamp, TAU } from "./random.js";
import { RINGS, RUNWAY } from "./world.js";

const INK = "#eaf6ff";
const AMBER = "#ffb02e";

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = "rgba(5,18,34,.78)"; ctx.fill();
  ctx.strokeStyle = "rgba(140,200,240,.4)"; ctx.lineWidth = 1.4; ctx.stroke();
}

function gauge(ctx, cx, cy, r, frac, label, value, colour = AMBER) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
  ctx.fillStyle = "#0a1e33"; ctx.fill();
  ctx.strokeStyle = "rgba(170,215,250,.65)"; ctx.lineWidth = 2; ctx.stroke();
  const start = Math.PI * 0.75, sweep = Math.PI * 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, r - 5, start, start + sweep);
  ctx.strokeStyle = "rgba(120,170,215,.35)"; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r - 5, start, start + sweep * clamp(frac, 0, 1));
  ctx.strokeStyle = colour; ctx.lineWidth = 4; ctx.stroke();
  for (let i = 0; i <= 8; i++) {
    const a = start + sweep * i / 8;
    ctx.strokeStyle = "rgba(230,245,255,.8)"; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 11), cy + Math.sin(a) * (r - 11));
    ctx.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6));
    ctx.stroke();
  }
  const needle = start + sweep * clamp(frac, 0, 1);
  ctx.strokeStyle = "#fff3cf"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 13), cy + Math.sin(needle) * (r - 13)); ctx.stroke();
  ctx.fillStyle = "#ffd977"; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, TAU); ctx.fill();
  ctx.fillStyle = INK; ctx.textAlign = "center";
  ctx.font = "bold 17px Georgia, serif";
  ctx.fillText(value, cx, cy + r * 0.46);
  ctx.fillStyle = "rgba(190,222,250,.85)";
  ctx.font = "10px Georgia, serif";
  ctx.fillText(label, cx, cy + r + 14);
}

function attitude(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * Math.PI / 180);
  const pitchPx = clamp(plane.pitch, -30, 30) * 1.1;
  ctx.fillStyle = "#1d5f86"; ctx.fillRect(-r - 6, -r - 6 + pitchPx, (r + 6) * 2, r + 6);
  ctx.fillStyle = "#7d5a36"; ctx.fillRect(-r - 6, pitchPx, (r + 6) * 2, r + 6);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
  ctx.strokeStyle = "rgba(170,215,250,.65)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = "#ffd977"; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx - r * 0.2, cy + 6);
  ctx.moveTo(cx + r * 0.62, cy); ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.2, cy + 6);
  ctx.stroke();
  ctx.fillStyle = INK; ctx.textAlign = "center"; ctx.font = "10px Georgia, serif";
  ctx.fillText("ATTITUDE", cx, cy + r + 15);
}

export function drawHud(ctx, game, time) {
  const { width: w, height: h } = ctx.canvas;
  const plane = game.plane;
  const altFt = Math.max(0, Math.round(plane.y * 3.281));
  const knots = Math.round(plane.speed * 1.944);
  const heading = ((Math.round(plane.heading) % 360) + 360) % 360;

  // Compass tape.
  const tapeW = 430, tapeX = w / 2 - tapeW / 2, tapeY = 14;
  panel(ctx, tapeX, tapeY, tapeW, 46, 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(tapeX + 4, tapeY + 4, tapeW - 8, 38, 9); ctx.clip();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (let raw = Math.floor((heading - 70) / 5) * 5; raw <= heading + 70; raw += 5) {
    const deg = ((raw % 360) + 360) % 360;
    const d = raw - heading;
    const x = w / 2 + d * 3.05;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? "#ffd977" : "rgba(190,222,250,.55)";
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, tapeY + 8); ctx.lineTo(x, tapeY + (major ? 22 : 16)); ctx.stroke();
    if (major) {
      const names = { 0: "N", 30: "03", 60: "06", 90: "E", 120: "12", 150: "15", 180: "S", 210: "21", 240: "24", 270: "W", 300: "30", 330: "33" };
      ctx.fillStyle = INK; ctx.font = "bold 15px Georgia, serif";
      ctx.fillText(names[deg], x, tapeY + 33);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, tapeY + 2); ctx.lineTo(w / 2 + 8, tapeY + 2); ctx.lineTo(w / 2, tapeY + 13);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#231300"; ctx.font = "bold 15px Georgia, serif"; ctx.textAlign = "center";
  ctx.beginPath(); ctx.roundRect(w / 2 - 34, tapeY + 44, 68, 24, 7);
  ctx.fillStyle = AMBER; ctx.fill();
  ctx.fillStyle = "#231300";
  ctx.fillText(`${String(heading).padStart(3, "0")}°`, w / 2, tapeY + 57);

  // Big readouts, top left.
  panel(ctx, 16, 14, 212, 104, 13);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  const rows = [
    ["ALT", `${altFt.toLocaleString("en-US")} ft`],
    ["SPD", `${knots} kt`],
    ["HDG", `${String(heading).padStart(3, "0")}°`],
  ];
  rows.forEach(([label, value], i) => {
    ctx.fillStyle = "rgba(160,205,245,.9)"; ctx.font = "bold 13px Georgia, serif";
    ctx.fillText(label, 32, 45 + i * 31);
    ctx.fillStyle = INK; ctx.font = "bold 23px Georgia, serif";
    ctx.fillText(value, 82, 47 + i * 31);
  });

  drawMinimap(ctx, game, w - 118, 104, 92);

  // Objective banner under the compass.
  const objective = game.nextRing < RINGS.length
    ? `Beacon ${game.nextRing + 1} of ${RINGS.length} — ${RINGS[game.nextRing].name}`
    : "All pods away — land northbound on the ice strip";
  ctx.font = "bold 19px Georgia, serif";
  const ow = ctx.measureText(objective).width + 44;
  panel(ctx, w / 2 - ow / 2, 96, ow, 36, 18);
  ctx.fillStyle = "#ffe9bd"; ctx.textAlign = "center";
  ctx.fillText(objective, w / 2, 121);

  // Score, top right under the minimap.
  panel(ctx, w - 228, 210, 212, 52, 12);
  ctx.fillStyle = "rgba(160,205,245,.9)"; ctx.font = "bold 12px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillText("SCORE", w - 210, 231);
  ctx.fillStyle = INK; ctx.font = "bold 24px Georgia, serif"; ctx.textAlign = "right";
  ctx.fillText(game.score.toLocaleString("en-US"), w - 34, 252);
  ctx.textAlign = "left"; ctx.font = "12px Georgia, serif";
  ctx.fillStyle = "rgba(190,222,250,.85)";
  ctx.fillText(`${Math.floor(game.elapsed / 60)}:${String(Math.floor(game.elapsed % 60)).padStart(2, "0")}`, w - 210, 252);

  // Dashboard.
  const dashH = 118, dashY = h - dashH;
  const grad = ctx.createLinearGradient(0, dashY, 0, h);
  grad.addColorStop(0, "rgba(10,28,48,.92)"); grad.addColorStop(1, "rgba(4,13,26,.97)");
  ctx.fillStyle = grad; ctx.fillRect(0, dashY, w, dashH);
  ctx.fillStyle = "rgba(255,205,120,.85)"; ctx.fillRect(0, dashY, w, 2.4);
  const cy = dashY + 56, r = 43;
  const spread = Math.min(150, w / 8.4);
  const startX = w / 2 - spread * 2.5;
  gauge(ctx, startX, cy, r, plane.y / 700, "ALTITUDE FT", String(altFt));
  gauge(ctx, startX + spread, cy, r, knots / 170, "AIRSPEED KT", String(knots),
    knots < 52 && !plane.onGround ? "#ff5a4e" : AMBER);
  attitude(ctx, startX + spread * 2, cy, r, plane);
  const vsi = Math.round(plane.vy * 196.85);
  gauge(ctx, startX + spread * 3, cy, r, 0.5 + clamp(vsi / 2400, -0.5, 0.5),
    "VERT FT/MIN", `${vsi > 0 ? "+" : ""}${vsi}`, "#5fd6ff");
  gauge(ctx, startX + spread * 4, cy, r, plane.fuel / 100, "FUEL %",
    String(Math.max(0, Math.round(plane.fuel))), plane.fuel < 22 ? "#ff5a4e" : "#7fe6a8");
  // Throttle lever.
  const tx = startX + spread * 5;
  ctx.fillStyle = "rgba(190,222,250,.9)"; ctx.font = "10px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("THROTTLE", tx, cy + r + 15);
  ctx.beginPath(); ctx.roundRect(tx - 11, cy - r, 22, r * 2, 9);
  ctx.fillStyle = "#0a1e33"; ctx.fill();
  ctx.strokeStyle = "rgba(170,215,250,.65)"; ctx.stroke();
  const fillH = r * 2 * plane.throttle;
  ctx.beginPath(); ctx.roundRect(tx - 8, cy + r - fillH, 16, fillH, 7);
  ctx.fillStyle = AMBER; ctx.fill();
  ctx.fillStyle = INK; ctx.font = "bold 15px Georgia, serif";
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, tx, cy - r - 8);

  // Warning lamps.
  const warnings = [];
  if (!plane.onGround && knots < 54) warnings.push("STALL");
  if (plane.fuel < 22) warnings.push("FUEL LOW");
  if (!plane.onGround && plane.y - game.groundBelow < 55 && plane.vy < -4) warnings.push("TERRAIN");
  warnings.forEach((text, i) => {
    if (Math.sin(time * 6) < -0.25) return;
    const wx = 26 + i * 128;
    ctx.beginPath(); ctx.roundRect(wx, dashY - 46, 118, 34, 9);
    ctx.fillStyle = "rgba(160,24,18,.92)"; ctx.fill();
    ctx.strokeStyle = "#ffb0a0"; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "bold 16px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText(text, wx + 59, dashY - 24);
  });

  if (game.message && time < game.messageUntil) {
    ctx.font = "bold 30px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(3,12,24,.55)";
    const mw = ctx.measureText(game.message).width + 52;
    ctx.beginPath(); ctx.roundRect(w / 2 - mw / 2, h * 0.30, mw, 52, 16); ctx.fill();
    ctx.fillStyle = "#ffe9bd";
    ctx.fillText(game.message, w / 2, h * 0.30 + 37);
  }
}

function drawMinimap(ctx, game, cx, cy, r) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
  ctx.fillStyle = "rgba(6,22,40,.82)"; ctx.fill();
  ctx.strokeStyle = "rgba(140,200,240,.5)"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, TAU); ctx.clip();
  const scale = r / 2500;
  const px = (x) => cx + x * scale, pz = (z) => cy - z * scale;
  // River and strip.
  ctx.strokeStyle = "rgba(80,160,220,.8)"; ctx.lineWidth = 5;
  ctx.beginPath();
  for (let z = -2400; z <= 2400; z += 160) {
    const x = -560 + 210 * Math.sin(z / 760);
    if (z === -2400) ctx.moveTo(px(x), pz(z)); else ctx.lineTo(px(x), pz(z));
  }
  ctx.stroke();
  ctx.fillStyle = "#ffd977";
  ctx.fillRect(px(-RUNWAY.width / 2), pz(RUNWAY.length / 2),
    RUNWAY.width * scale, RUNWAY.length * scale);
  RINGS.forEach((ring, i) => {
    ctx.beginPath(); ctx.arc(px(ring.x), pz(ring.z), i === game.nextRing ? 7 : 5, 0, TAU);
    ctx.fillStyle = i < game.nextRing ? "#52e6a4" : i === game.nextRing ? AMBER : "rgba(170,215,250,.75)";
    ctx.fill();
    ctx.fillStyle = "#0a1e33"; ctx.font = "bold 9px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText(String(i + 1), px(ring.x), pz(ring.z) + 3);
  });
  // Plane arrow.
  const plane = game.plane;
  ctx.save();
  ctx.translate(px(plane.x), pz(plane.z));
  ctx.rotate(plane.heading * Math.PI / 180);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = INK; ctx.font = "bold 13px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("N", cx, cy - r + 16);
}

export function drawOverlay(ctx, game) {
  const { width: w, height: h } = ctx.canvas;
  if (game.state === "playing") return;
  ctx.fillStyle = "rgba(2,9,20,.44)"; ctx.fillRect(0, 0, w, h - 118);
  ctx.textAlign = "center";
  if (game.state === "title" || game.state === "help") {
    ctx.fillStyle = "#ffe9bd";
    ctx.font = "bold 58px Georgia, serif";
    ctx.fillText("GLACIER LIGHT RESCUE", w / 2, 196);
    ctx.fillStyle = INK; ctx.font = "italic 21px Georgia, serif";
    ctx.fillText("Eight flares are burning in the aurora dark. Thread each beacon ring,", w / 2, 234);
    ctx.fillText("drop the supply pods, then bring the ski plane home to the ice.", w / 2, 262);
    if (game.state === "help") {
      panel(ctx, w / 2 - 360, 292, 720, 196, 16);
      ctx.fillStyle = INK; ctx.font = "19px Georgia, serif"; ctx.textAlign = "left";
      const lines = [
        "W / S — throttle up and down        ↑ climb · ↓ descend",
        "← → or A / D — bank to turn          Mouse drag — steer",
        "Space — ski brake on the ice          P / Esc — pause",
        "M — mute · H — help · R — restart the rescue",
        "Rotate near 62 kt. Land northbound under 82 kt, gentle sink.",
      ];
      lines.forEach((line, i) => ctx.fillText(line, w / 2 - 322, 332 + i * 34));
      ctx.textAlign = "center";
    }
    // Play button.
    const bw = 250, bh = 58, bx = w / 2 - bw / 2, by = game.state === "help" ? 508 : 316;
    game.playButton = { x: bx, y: by, w: bw, h: bh };
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 16);
    ctx.fillStyle = AMBER; ctx.fill();
    ctx.strokeStyle = "#fff3cf"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#231300"; ctx.font = "bold 27px Georgia, serif";
    ctx.fillText("▶  FLY RESCUE", w / 2, by + 39);
    ctx.fillStyle = "rgba(220,240,255,.9)"; ctx.font = "16px Georgia, serif";
    ctx.fillText("Enter also starts · H for controls", w / 2, by + bh + 30);
  } else if (game.state === "paused") {
    ctx.fillStyle = "#ffe9bd"; ctx.font = "bold 52px Georgia, serif";
    ctx.fillText("PAUSED", w / 2, h * 0.42);
    ctx.fillStyle = INK; ctx.font = "20px Georgia, serif";
    ctx.fillText("P or Esc to resume · R to restart · M to mute", w / 2, h * 0.42 + 44);
  } else if (game.state === "won" || game.state === "crashed") {
    const won = game.state === "won";
    ctx.fillStyle = won ? "#9df2c4" : "#ffb0a0";
    ctx.font = "bold 54px Georgia, serif";
    ctx.fillText(won ? "EVERY FLARE ANSWERED" : "DOWN IN THE SNOW", w / 2, 208);
    ctx.fillStyle = INK; ctx.font = "italic 21px Georgia, serif";
    ctx.fillText(game.endNote, w / 2, 248);
    panel(ctx, w / 2 - 300, 282, 600, 176, 16);
    ctx.font = "20px Georgia, serif"; ctx.textAlign = "left";
    game.breakdown.forEach((line, i) => {
      ctx.fillStyle = "rgba(190,222,250,.92)";
      ctx.fillText(line[0], w / 2 - 262, 322 + i * 34);
      ctx.fillStyle = INK; ctx.textAlign = "right";
      ctx.fillText(line[1], w / 2 + 262, 322 + i * 34);
      ctx.textAlign = "left";
    });
    ctx.textAlign = "center";
    const bw = 270, bh = 56, bx = w / 2 - bw / 2, by = 486;
    game.playButton = { x: bx, y: by, w: bw, h: bh };
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 16);
    ctx.fillStyle = AMBER; ctx.fill();
    ctx.fillStyle = "#231300"; ctx.font = "bold 25px Georgia, serif";
    ctx.fillText("↻  FLY AGAIN (R)", w / 2, by + 38);
  }
}
