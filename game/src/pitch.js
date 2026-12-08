// The pitch, drawn in pitch coordinates (render.js sets the transform): striped
// grass, every line a real football pitch has, and a netted goal at each end.
import { PITCH } from './config.js';
import { goalMouth } from './ball.js';

const GRASS_LIGHT = '#46a758';
const GRASS_DARK = '#3c9950';
const LINE = 'rgba(255, 255, 255, 0.92)';

const BOX_DEPTH = 148; // penalty box
const BOX_WIDTH = 392;
const SMALL_DEPTH = 54; // six-yard box
const SMALL_WIDTH = 196;
const PENALTY_SPOT = 104;
const CENTRE_CIRCLE = 92;

/** Alternating mowing stripes across the playing surface and a step of apron. */
function drawGrass(ctx) {
  const stripe = PITCH.width / 14;
  const apron = 18; // just enough grass past the lines for the boards to stand on
  for (let i = 0; i < 16; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? GRASS_LIGHT : GRASS_DARK;
    ctx.fillRect(-PITCH.goalDepth - apron + i * stripe, -apron, stripe, PITCH.height + apron * 2);
  }
}

function lineRect(ctx, x, y, w, h) {
  ctx.strokeRect(x, y, w, h);
}

/** One goal: white posts and a net that reads as a net, behind the line at `side`. */
function drawGoal(ctx, side) {
  const mouth = goalMouth();
  const dir = side === 0 ? -1 : 1;
  const lineX = side === 0 ? 0 : PITCH.width;
  const backX = lineX + dir * PITCH.goalDepth;

  ctx.save();
  ctx.beginPath();
  ctx.rect(Math.min(lineX, backX), mouth.top, PITCH.goalDepth, mouth.bottom - mouth.top);
  ctx.clip();
  ctx.fillStyle = 'rgba(240, 244, 248, 0.85)';
  ctx.fillRect(Math.min(lineX, backX), mouth.top, PITCH.goalDepth, mouth.bottom - mouth.top);
  ctx.strokeStyle = 'rgba(90, 105, 120, 0.55)';
  ctx.lineWidth = 1.2;
  for (let d = -PITCH.goalWidth; d < PITCH.goalDepth + PITCH.goalWidth; d += 9) {
    ctx.beginPath();
    ctx.moveTo(lineX + d * 0.2, mouth.top);
    ctx.lineTo(backX + d * 0.2 + dir * 6, mouth.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lineX + d * 0.2, mouth.bottom);
    ctx.lineTo(backX + d * 0.2 + dir * 6, mouth.top);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  for (const postY of [mouth.top, mouth.bottom]) {
    ctx.beginPath();
    ctx.arc(lineX, postY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 30, 40, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.strokeStyle = '#f4f7fa';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(lineX, mouth.top);
  ctx.lineTo(backX, mouth.top);
  ctx.lineTo(backX, mouth.bottom);
  ctx.lineTo(lineX, mouth.bottom);
  ctx.stroke();
}

/** The whole pitch: grass, lines, boxes, spots, arcs and both goals. */
export function drawPitch(ctx) {
  drawGrass(ctx);
  const { width: w, height: h } = PITCH;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = PITCH.lineWidth;
  ctx.fillStyle = LINE;

  lineRect(ctx, 0, 0, w, h); // the boundary
  ctx.beginPath(); // halfway line
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();
  ctx.beginPath(); // centre circle and spot
  ctx.arc(w / 2, h / 2, CENTRE_CIRCLE, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 4.5, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [0, 1]) {
    const dir = side === 0 ? 1 : -1;
    const lineX = side === 0 ? 0 : w;
    // Penalty box and six-yard box, opening into the pitch.
    lineRect(ctx, Math.min(lineX, lineX + dir * BOX_DEPTH), h / 2 - BOX_WIDTH / 2, BOX_DEPTH, BOX_WIDTH);
    lineRect(ctx, Math.min(lineX, lineX + dir * SMALL_DEPTH), h / 2 - SMALL_WIDTH / 2, SMALL_DEPTH, SMALL_WIDTH);
    ctx.beginPath(); // penalty spot
    ctx.arc(lineX + dir * PENALTY_SPOT, h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath(); // the D: the arc of the centre circle's cousin outside the box
    const spotX = lineX + dir * PENALTY_SPOT;
    const a = Math.acos((BOX_DEPTH - PENALTY_SPOT) / CENTRE_CIRCLE);
    ctx.arc(spotX, h / 2, CENTRE_CIRCLE, side === 0 ? -a : Math.PI - a, side === 0 ? a : Math.PI + a, false);
    ctx.stroke();
  }

  // Corner arcs.
  for (const [cx, cy, from] of [[0, 0, 0], [w, 0, Math.PI / 2], [w, h, Math.PI], [0, h, -Math.PI / 2]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 15, from, from + Math.PI / 2);
    ctx.stroke();
  }

  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
}
