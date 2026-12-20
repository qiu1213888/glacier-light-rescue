// Glacier Light Rescue — a polar-night beacon run in a ski plane.
// Take off from the frozen-lake strip, thread eight flare rings in
// order to drop supply pods, then land northbound back on the ice.
import { RescueAudio } from "./audio.js";
import { drawHud, drawOverlay } from "./hud.js";
import { renderScene } from "./render.js";
import { angleDeltaDeg, clamp, seedFromQuery } from "./random.js";
import { buildScenery, isOnRunway, RINGS, terrainHeight } from "./world.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const audio = new RescueAudio();
const params = new URLSearchParams(location.search);
const scenery = buildScenery(seedFromQuery(location.search));

const game = {
  state: "title",
  plane: null,
  nextRing: 0,
  score: 0,
  elapsed: 0,
  message: "",
  messageUntil: 0,
  endNote: "",
  breakdown: [],
  playButton: null,
  groundBelow: 0,
  centreHits: 0,
  alarmAt: 0,
};

function freshPlane() {
  return {
    x: 0, y: terrainHeight(0, -390) + 4, z: -390,
    heading: 0, pitch: 0, bank: 0,
    speed: 0, vy: 0, throttle: 0, fuel: 100,
    onGround: true, airborneOnce: false, liftAt: -99,
  };
}

function reset(state = "title") {
  game.plane = freshPlane();
  game.nextRing = 0;
  game.score = 0;
  game.elapsed = 0;
  game.message = "";
  game.centreHits = 0;
  game.endNote = "";
  game.breakdown = [];
  game.state = state;
}

function say(text, seconds = 2.6) {
  game.message = text;
  game.messageUntil = performance.now() / 1000 + seconds;
}

function startRun() {
  audio.ensure();
  reset("playing");
  say("Full throttle with W — rotate near 62 kt", 3.4);
}

// Screenshot staging: ?shot=cover|takeoff|aurora|final puts the plane
// in a real flying pose so screenshots are honest renders of play.
function stageShot(name) {
  reset("playing");
  const p = game.plane;
  if (name === "takeoff") {
    p.z = -260; p.y = terrainHeight(0, -260) + 4; p.speed = 27; p.throttle = 0.92;
    p.pitch = 3; game.elapsed = 9;
  } else if (name === "aurora") {
    p.x = -1085; p.z = -1140; p.y = 382; p.heading = -13; p.bank = -18; p.pitch = 4;
    p.speed = 58; p.throttle = 0.72; p.onGround = false; p.airborneOnce = true;
    p.fuel = 71; game.nextRing = 6; game.score = 6420; game.elapsed = 214;
    // Ring 7 sits ahead-right; aim the nose at it for the frame.
    const ring = RINGS[6];
    p.heading = Math.atan2(ring.x - p.x, ring.z - p.z) * 180 / Math.PI;
  } else if (name === "final") {
    p.x = 8; p.z = -1050; p.y = 58; p.heading = 0; p.bank = 0; p.pitch = -4;
    p.speed = 34; p.throttle = 0.30; p.onGround = false; p.airborneOnce = true;
    p.fuel = 44; game.nextRing = RINGS.length; game.score = 9180; game.elapsed = 356;
  } else { // cover: climbing away toward beacon 1, strip behind, aurora up
    p.x = -150; p.z = 420; p.y = 190; p.heading = 17; p.bank = -12; p.pitch = 7;
    p.speed = 54; p.throttle = 0.86; p.onGround = false; p.airborneOnce = true;
    p.fuel = 93; game.elapsed = 41;
  }
  p.liftAt = -99;
  game.groundBelow = terrainHeight(p.x, p.z);
}

const keys = new Set();
let drag = null;

function endRun(won, note) {
  const p = game.plane;
  game.state = won ? "won" : "crashed";
  game.endNote = note;
  const timeBonus = won ? Math.max(0, 1800 - Math.round(game.elapsed) * 3) : 0;
  const fuelBonus = won ? Math.round(p.fuel) * 12 : 0;
  if (won) game.score += timeBonus + fuelBonus;
  game.breakdown = [
    [`Beacons answered (${game.nextRing} of ${RINGS.length})`, `${game.nextRing * 1000}`],
    [`Centre threads × ${game.centreHits}`, `${game.centreHits * 250}`],
    ["Time bonus", won ? `${timeBonus}` : "—"],
    ["Fuel remaining bonus", won ? `${fuelBonus}` : "—"],
    ["Final score", game.score.toLocaleString("en-US")],
  ];
  audio.update(0, 0, false);
  if (won) audio.fanfare(); else audio.thump(true);
}

function crash(note) {
  if (game.state !== "playing") return;
  game.plane.throttle = 0;
  endRun(false, note);
}

function captureRing(ring) {
  const p = game.plane;
  const dist = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
  const centre = dist < ring.radius * 0.42;
  game.nextRing += 1;
  game.score += centre ? 1250 : 1000;
  if (centre) game.centreHits += 1;
  audio.chime(centre);
  say(centre
    ? `Pod away — dead centre on ${ring.name}! +1,250`
    : `Pod away over ${ring.name}. +1,000`, 2.8);
  if (game.nextRing >= RINGS.length) {
    setTimeout(() => { if (game.state === "playing") say("All eight answered — land northbound on the ice", 3.6); }, 2900);
  }
}

function step(dt) {
  if (game.state !== "playing") return;
  const p = game.plane;
  game.elapsed += dt;

  // Controls.
  if (keys.has("KeyW")) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (keys.has("KeyS")) p.throttle = clamp(p.throttle - dt * 0.7, 0, 1);
  let bankTarget = 0, pitchInput = 0;
  if (keys.has("ArrowLeft") || keys.has("KeyA")) bankTarget = -38;
  if (keys.has("ArrowRight") || keys.has("KeyD")) bankTarget = 38;
  if (keys.has("ArrowUp")) pitchInput += 1;
  if (keys.has("ArrowDown")) pitchInput -= 1;
  if (drag) {
    bankTarget = clamp(drag.dx * 0.45, -42, 42);
    pitchInput = clamp(-drag.dy * 0.03, -1, 1);
  }
  p.bank += (bankTarget - p.bank) * Math.min(1, dt * 3.4);
  const pitchTarget = pitchInput * 20 + (p.onGround ? 0 : 1.5);
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * 2.6);

  // Fuel burn and engine.
  if (p.fuel > 0) p.fuel = Math.max(0, p.fuel - dt * (0.10 + p.throttle * 0.34));
  const thrust = p.fuel > 0 ? p.throttle : 0;
  const knots = p.speed * 1.944;

  if (p.onGround) {
    const accel = thrust * 11.5 - p.speed * 0.055 - (keys.has("Space") ? 9 : 0);
    p.speed = Math.max(0, p.speed + accel * dt);
    p.heading += p.bank * dt * clamp(p.speed / 30, 0, 1) * 0.35;
    const rad = p.heading * Math.PI / 180;
    p.x += Math.sin(rad) * p.speed * dt;
    p.z += Math.cos(rad) * p.speed * dt;
    p.y = terrainHeight(p.x, p.z) + 4;
    p.vy = 0;
    if (knots > 60 && pitchInput > 0.25) {
      p.onGround = false;
      p.airborneOnce = true;
      p.liftAt = game.elapsed;
      p.vy = 3.2;
      say("Airborne — climb for beacon 1", 2.4);
    } else if (!isOnRunway(p.x, p.z, 26) && p.speed > 24 && game.elapsed > 2) {
      crash("The skis dug into rough snow off the strip.");
      return;
    }
  } else {
    // Airspeed: thrust against drag, gravity along the flight path.
    const dragForce = 0.0031 * p.speed * p.speed + Math.abs(p.bank) * 0.012;
    p.speed = clamp(p.speed + (thrust * 13.5 - dragForce - Math.sin(p.pitch * Math.PI / 180) * 9.4) * dt, 9, 92);
    const turnRate = Math.tan(p.bank * Math.PI / 180) * 22 / Math.max(24, p.speed);
    p.heading = (p.heading + turnRate * 57.3 * dt + 360) % 360;
    const stall = knots < 52;
    const climb = Math.sin(p.pitch * Math.PI / 180) * p.speed * 0.85
      + (p.speed - 34) * 0.055 - (stall ? (52 - knots) * 0.42 : 0);
    p.vy += (climb - p.vy) * Math.min(1, dt * 2.2);
    const rad = p.heading * Math.PI / 180;
    p.x += Math.sin(rad) * p.speed * dt;
    p.z += Math.cos(rad) * p.speed * dt;
    p.y += p.vy * dt;
    p.y = Math.min(p.y, 1150);
    if (stall && performance.now() / 1000 > game.alarmAt) {
      game.alarmAt = performance.now() / 1000 + 0.85;
      audio.alarm();
    }
  }

  game.groundBelow = terrainHeight(p.x, p.z);

  // Ring capture: crossing near the centre of the active ring.
  if (!p.onGround && game.nextRing < RINGS.length) {
    const ring = RINGS[game.nextRing];
    const dist = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
    if (dist < ring.radius * 0.96) captureRing(ring);
  }

  // Ground contact.
  if (!p.onGround && p.vy <= 0.6 && game.elapsed - p.liftAt > 1.2 && p.y <= game.groundBelow + 4.2) {
    const onStrip = isOnRunway(p.x, p.z, 14);
    const aligned = Math.abs(angleDeltaDeg(p.heading, 0)) < 30;
    if (onStrip && aligned && knots < 84 && p.vy > -8 && Math.abs(p.bank) < 20) {
      p.onGround = true;
      p.y = game.groundBelow + 4;
      p.vy = 0;
      audio.thump(false);
      if (game.nextRing >= RINGS.length) {
        const centreBonus = Math.abs(p.x) < 14 ? 600 : 250;
        game.score += centreBonus;
        endRun(true, Math.abs(p.x) < 14
          ? "A centreline landing. The valley sleeps safe tonight."
          : "Down safe on the ice, a little wide of the centreline.");
      } else {
        say("Touchdown — throttle up and go again", 2.6);
      }
    } else if (onStrip && knots >= 84) {
      crash("Too fast — the ski plane slewed off the ice strip.");
    } else if (onStrip) {
      crash("A heavy arrival: the gear folded on the ice.");
    } else if (game.groundBelow > 240) {
      crash("The ridge rose faster than the little plane could climb.");
    } else {
      crash("Forced down in deep snow, far from the strip.");
    }
    return;
  }

  if (Math.abs(p.x) > 3600 || Math.abs(p.z) > 4200) {
    crash("Lost beyond the valley in the polar dark.");
    return;
  }
  audio.update(p.throttle, knots, true);
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000);
  frame.last = now;
  const time = now / 1000;
  // Gentle title drift so the aurora scene breathes behind the menu.
  if (game.state === "title" || game.state === "help") {
    const p = game.plane;
    p.x = -140 + Math.sin(time * 0.11) * 60;
    p.z = 60; p.y = 235 + Math.sin(time * 0.4) * 9;
    p.heading = 14 + Math.sin(time * 0.09) * 9;
    p.bank = -9 + Math.sin(time * 0.3) * 5;
    p.pitch = 4; p.speed = 52; p.throttle = 0.8; p.onGround = false;
    game.groundBelow = terrainHeight(p.x, p.z);
  }
  step(dt);
  renderScene(ctx, game.plane, scenery, RINGS, game.nextRing, time);
  drawHud(ctx, game, time);
  drawOverlay(ctx, game);
  requestAnimationFrame(frame);
}

function togglePause() {
  if (game.state === "playing") { game.state = "paused"; audio.update(0, 0, false); }
  else if (game.state === "paused") game.state = "playing";
}

addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
    event.preventDefault();
  }
  audio.ensure();
  keys.add(event.code);
  if (event.repeat) return;
  if (event.code === "Enter") {
    if (game.state === "title" || game.state === "help" || game.state === "won" || game.state === "crashed") startRun();
  } else if (event.code === "KeyR") {
    if (game.state !== "title") startRun();
  } else if (event.code === "KeyP" || event.code === "Escape") {
    togglePause();
  } else if (event.code === "KeyM") {
    audio.setMuted(!audio.muted);
    say(audio.muted ? "Sound off" : "Sound on", 1.4);
  } else if (event.code === "KeyH") {
    if (game.state === "title") game.state = "help";
    else if (game.state === "help") game.state = "title";
  }
});
addEventListener("keyup", (event) => keys.delete(event.code));
addEventListener("blur", () => { keys.clear(); drag = null; });

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * canvas.width,
    y: (event.clientY - rect.top) / rect.height * canvas.height,
  };
}

canvas.addEventListener("pointerdown", (event) => {
  audio.ensure();
  const pt = canvasPoint(event);
  const btn = game.playButton;
  if (btn && game.state !== "playing" && game.state !== "paused"
    && pt.x >= btn.x && pt.x <= btn.x + btn.w && pt.y >= btn.y && pt.y <= btn.y + btn.h) {
    startRun();
    return;
  }
  if (game.state === "playing") {
    drag = { startX: pt.x, startY: pt.y, dx: 0, dy: 0 };
    canvas.setPointerCapture(event.pointerId);
  }
});
canvas.addEventListener("pointermove", (event) => {
  if (!drag) return;
  const pt = canvasPoint(event);
  drag.dx = pt.x - drag.startX;
  drag.dy = pt.y - drag.startY;
});
const endDrag = () => { drag = null; };
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

reset("title");
const shot = params.get("shot");
if (shot) stageShot(shot);
// Read-only handle for automated checks; not used by the game itself.
window.__glacier = {
  get state() { return game.state; },
  get plane() { return { ...game.plane }; },
  get nextRing() { return game.nextRing; },
  get score() { return game.score; },
  get muted() { return audio.muted; },
};
requestAnimationFrame(frame);
