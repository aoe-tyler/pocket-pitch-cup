// Players: what one footballer is, how they move, and what a kick is. The decisions
// (when to run, pass, shoot or tackle) live in ai.js and in the human's input; this
// file only carries them out, so both sides play by exactly the same physics.
import { BALL, FORMATION, PITCH, PLAYER } from './config.js';

export function createPlayer(team, slot) {
  const spot = FORMATION[slot];
  const home = homePosition(team, slot);
  return {
    team,
    slot,
    role: spot.role,
    number: spot.number,
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    homeX: home.x,
    homeY: home.y,
    facing: team === 0 ? 0 : Math.PI, // radians; 0 looks toward the right goal
    stamina: 1,
    kickTimer: 0, // seconds until this player may kick again
    tackleTimer: 0, // seconds until this player may tackle again
    stagger: 0, // seconds spent off balance after a failed tackle (or being tackled)
    holdTimer: 0, // a keeper's pause with the ball before clearing it
    celebrate: 0, // seconds of celebration left (a little hop, drawn by render.js)
  };
}

/** The formation spot of `slot` for `team`, mirrored for the team attacking left. */
export function homePosition(team, slot) {
  const spot = FORMATION[slot];
  const x = team === 0 ? spot.x * PITCH.width : PITCH.width - spot.x * PITCH.width;
  return { x, y: spot.y * PITCH.height };
}

/** Put every player back on their formation spot, standing still. */
export function resetPlayer(player) {
  const home = homePosition(player.team, player.slot);
  player.x = home.x;
  player.y = home.y;
  player.homeX = home.x;
  player.homeY = home.y;
  player.vx = 0;
  player.vy = 0;
  player.facing = player.team === 0 ? 0 : Math.PI;
  player.stamina = 1;
  player.kickTimer = 0;
  player.tackleTimer = 0;
  player.stagger = 0;
  player.holdTimer = 0;
  player.celebrate = 0;
}

export function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The goal this team attacks: a point just inside the far mouth. */
export function targetGoal(team) {
  return { x: team === 0 ? PITCH.width : 0, y: PITCH.height / 2 };
}

/** The goal this team defends. */
export function ownGoal(team) {
  return { x: team === 0 ? 0 : PITCH.width, y: PITCH.height / 2 };
}

/**
 * Accelerate a player toward the wish velocity (wx, wy) for `dt` seconds. Sprinting
 * is faster and drains stamina; a staggered player can barely move. Facing follows
 * the run, or the ball when standing over it.
 */
export function movePlayer(player, wx, wy, sprinting, dt) {
  player.kickTimer = Math.max(0, player.kickTimer - dt);
  player.tackleTimer = Math.max(0, player.tackleTimer - dt);
  player.stagger = Math.max(0, player.stagger - dt);
  player.celebrate = Math.max(0, player.celebrate - dt);

  let cap = PLAYER.runSpeed;
  if (sprinting && player.stamina > 0.05) {
    cap = PLAYER.sprintSpeed;
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  } else {
    player.stamina = Math.min(1, player.stamina + PLAYER.staminaRegen * dt);
  }
  if (player.stagger > 0) cap = PLAYER.walkSpeed * 0.35;

  const wishLength = Math.hypot(wx, wy);
  const scale = wishLength > cap ? cap / wishLength : 1;
  const tx = wx * scale;
  const ty = wy * scale;
  const blend = Math.min(1, (PLAYER.acceleration / Math.max(cap, 1)) * dt * 3.2);
  player.vx += (tx - player.vx) * blend;
  player.vy += (ty - player.vy) * blend;
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // Keep everyone on the grass and out of the nets.
  player.x = Math.min(PITCH.width - PLAYER.radius, Math.max(PLAYER.radius, player.x));
  player.y = Math.min(PITCH.height - PLAYER.radius, Math.max(PLAYER.radius, player.y));

  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 24) player.facing = Math.atan2(player.vy, player.vx);
  return speed;
}

/** Park the ball at the carrier's feet, a step ahead of the way they face. */
export function dribbleBall(player, ball) {
  ball.x = player.x + Math.cos(player.facing) * BALL.dribbleGap;
  ball.y = player.y + Math.sin(player.facing) * BALL.dribbleGap;
  ball.vx = player.vx;
  ball.vy = player.vy;
}

/**
 * Kick the ball from `player` toward the point (tx, ty) with `power` (0..1 of the
 * hardest shot). `lift` is flavour only in a top-down game: it stretches the ball's
 * drawn shadow, so a rising shot reads as one. Returns false while on cooldown.
 */
export function kickBall(player, ball, tx, ty, power) {
  if (player.kickTimer > 0 || ball.owner !== player) return false;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const length = Math.hypot(dx, dy) || 1;
  const speed = 330 + power * (BALL.maxSpeed - 330);
  ball.vx = (dx / length) * speed;
  ball.vy = (dy / length) * speed;
  ball.owner = null;
  ball.lastTouch = player.team;
  player.kickTimer = PLAYER.kickCooldown;
  return true;
}

/** Can this player gather or tackle for the ball right now? */
export function canChallenge(player) {
  return player.stagger <= 0 && player.role !== 'GK';
}
