// The ball: a free-rolling circle with friction, wall rebounds and a goal mouth in
// each end wall. While a player owns it, players.js parks it at their feet instead.
import { BALL, PITCH } from './config.js';

export const BALL_FREE = 0;
export const BALL_GOAL_LEFT = 1; // crossed the left line inside the mouth: team 0's net, so team 1 scores
export const BALL_GOAL_RIGHT = 2; // crossed the right line inside the mouth: team 1's net, so team 0 scores
export const BALL_BOUNCED = 4; // hit a wall or a post this step (render and sound like to know)

export function createBall() {
  return {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    vx: 0,
    vy: 0,
    owner: null, // the player dribbling it, or null while it rolls free
    spin: 0, // visual rotation, advanced by its own travel
    lastTouch: -1, // team that touched it last (only flavour, for now)
  };
}

export function placeBallAtCentre(ball) {
  ball.x = PITCH.width / 2;
  ball.y = PITCH.height / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
}

/** The y range of a goal mouth, shared by the physics here and the posts in pitch.js. */
export function goalMouth() {
  const half = PITCH.goalWidth / 2;
  return { top: PITCH.height / 2 - half, bottom: PITCH.height / 2 + half };
}

/** Speed of the ball, in pitch units a second. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/**
 * Move a free ball for `dt` seconds. Returns BALL_FREE, a goal event, a bounce, or a
 * mix. A ball that crosses a line inside the mouth keeps going into the net and
 * decelerates hard; anywhere else the walls turn it back, posts included.
 */
export function stepBall(ball, dt) {
  let events = BALL_FREE;
  const decay = Math.exp(-BALL.friction * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += ballSpeed(ball) * dt * 0.06;

  const mouth = goalMouth();
  const inMouth = ball.y > mouth.top + BALL.radius * 0.4 && ball.y < mouth.bottom - BALL.radius * 0.4;

  // Top and bottom walls always bounce.
  if (ball.y < BALL.radius) {
    ball.y = BALL.radius;
    ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
    events |= BALL_BOUNCED;
  } else if (ball.y > PITCH.height - BALL.radius) {
    ball.y = PITCH.height - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
    events |= BALL_BOUNCED;
  }

  // End walls: a goal inside the mouth, a rebound (or a post) anywhere else.
  if (ball.x < BALL.radius) {
    if (inMouth && ball.x < -BALL.radius * 0.5) {
      events |= BALL_GOAL_LEFT;
      ball.x = Math.max(ball.x, -PITCH.goalDepth + BALL.radius);
      ball.vx *= 0.6;
    } else if (!inMouth) {
      ball.x = BALL.radius;
      ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
      events |= BALL_BOUNCED;
    }
  } else if (ball.x > PITCH.width - BALL.radius) {
    if (inMouth && ball.x > PITCH.width + BALL.radius * 0.5) {
      events |= BALL_GOAL_RIGHT;
      ball.x = Math.min(ball.x, PITCH.width + PITCH.goalDepth - BALL.radius);
      ball.vx *= 0.6;
    } else if (!inMouth) {
      ball.x = PITCH.width - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
      events |= BALL_BOUNCED;
    }
  }

  // The posts themselves: a ball clipping a post's y at the line spins away.
  if (Math.abs(ball.x - BALL.radius) < 1 && (Math.abs(ball.y - mouth.top) < BALL.radius || Math.abs(ball.y - mouth.bottom) < BALL.radius)) {
    ball.vy = -ball.vy * BALL.wallBounce;
    events |= BALL_BOUNCED;
  }
  return events;
}

/** Stop the ball dead (the whistle has gone: a goal, or full time). */
export function stopBall(ball) {
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
}
