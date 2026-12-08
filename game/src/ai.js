// The football brain every computer player shares: keepers guard their line, the
// carrier dribbles, passes under pressure and shoots in range, team-mates offer
// support, and defenders press, contain and tackle. It returns wishes only;
// match.js and players.js carry them out, so the human's team-mates and the
// opposition run on exactly the same decisions.
import { BALL, PITCH, PLAYER } from './config.js';
import { ballSpeed } from './ball.js';
import { distanceBetween, ownGoal, targetGoal } from './players.js';

const SHOOT_RANGE = 330; // distance from the far goal inside which a carrier shoots
const PRESS_RANGE = 58; // a defender this close to the carrier tries a tackle
const PASS_RANGE = 54; // a marker this close makes the carrier look for a pass
const SUPPORT_PULL = 0.34; // how far formation spots lean toward the ball's x

/** A decision: a wish velocity, whether to sprint, and at most one act. */
function decide(wx, wy, extra) {
  return { wx, wy, sprint: false, kick: null, tackle: false, ...extra };
}

function toward(from, to, speed) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 4) return { x: 0, y: 0 };
  return { x: (dx / length) * speed, y: (dy / length) * speed };
}

/** The players of one team, optionally without the keeper or one named player. */
export function teammates(players, team, except) {
  return players.filter((p) => p.team === team && p !== except);
}

export function nearestOf(players, point, except) {
  let best = null;
  let bestDistance = Infinity;
  for (const p of players) {
    if (p === except) continue;
    const d = distanceBetween(p, point);
    if (d < bestDistance) {
      bestDistance = d;
      best = p;
    }
  }
  return best;
}

/** How open a receiver is: nearest opponent distance, plus a bonus for being ahead of the ball. */
function openness(receiver, opponents, attackDir) {
  const marker = nearestOf(opponents, receiver, null);
  const space = marker ? distanceBetween(marker, receiver) : 200;
  const forward = (receiver.x - receiver.homeX) * attackDir;
  return space + forward * 0.35;
}

/** The team-mate a carrier should pass to: the most open one, weighted toward goal. */
export function bestPassTarget(carrier, players) {
  const attackDir = carrier.team === 0 ? 1 : -1;
  const opponents = teammates(players, 1 - carrier.team, null);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates(players, carrier.team, carrier)) {
    if (mate.role === 'GK') continue;
    const score = openness(mate, opponents, attackDir) - distanceBetween(mate, carrier) * 0.12;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Where a shot should go: the far corner of the mouth, with a little scatter. */
function shotTarget(shooter, rng) {
  const goal = targetGoal(shooter.team);
  const corner = rng.chance(0.5) ? -1 : 1;
  return {
    x: goal.x,
    y: PITCH.height / 2 + corner * (PITCH.goalWidth / 2 - 9) + rng.scatter(10),
  };
}

/** The keeper: guard the line, track the ball, rush a loose ball close in, clear a held one. */
function decideKeeper(keeper, ctx) {
  const { ball, rng } = ctx;
  const lineX = keeper.team === 0 ? PLAYER.radius + 14 : PITCH.width - PLAYER.radius - 14;
  if (ball.owner === keeper) {
    // Aim a long clearance at the far wing and let it go once match.js's hold ends.
    const wingY = rng.chance(0.5) ? PITCH.height * 0.18 : PITCH.height * 0.82;
    return decide(0, 0, {
      kick: keeper.holdTimer <= 0 ? { tx: PITCH.width / 2 + (keeper.team === 0 ? 220 : -220), ty: wingY, power: 0.95 } : null,
    });
  }
  const loose = ball.owner === null;
  if (loose && distanceBetween(keeper, ball) < 95 && ballSpeed(ball) < BALL.pickupSpeed + 60) {
    const run = toward(keeper, ball, PLAYER.runSpeed);
    return decide(run.x, run.y, { sprint: true });
  }
  const guardY = Math.min(
    PITCH.height / 2 + PITCH.goalWidth / 2 + 26,
    Math.max(PITCH.height / 2 - PITCH.goalWidth / 2 - 26, ball.y),
  );
  // A keeper reads the game a half-step late: he tracks the ball, but not at full pace.
  const wish = toward(keeper, { x: lineX, y: guardY }, PLAYER.walkSpeed + 52);
  return decide(wish.x, wish.y, {});
}

/** The carrier: dribble at the goal, bend away from trouble, pass or shoot on cue. */
function decideCarrier(carrier, ctx) {
  const { players, ball, rng } = ctx;
  const goal = targetGoal(carrier.team);
  const opponents = teammates(players, 1 - carrier.team, null);
  const marker = nearestOf(opponents, carrier, null);
  const markerDistance = marker ? distanceBetween(marker, carrier) : Infinity;
  const goalDistance = distanceBetween(carrier, goal);

  if (goalDistance < SHOOT_RANGE && carrier.kickTimer <= 0) {
    const target = shotTarget(carrier, rng);
    return decide(0, 0, { kick: { tx: target.x, ty: target.y, power: Math.min(1, 0.55 + goalDistance / 620) } });
  }
  if (markerDistance < PASS_RANGE && carrier.kickTimer <= 0) {
    const receiver = bestPassTarget(carrier, players);
    if (receiver) {
      const lead = { x: receiver.x + receiver.vx * 0.32, y: receiver.y + receiver.vy * 0.32 };
      const power = Math.min(0.85, distanceBetween(carrier, lead) / 620);
      return decide(0, 0, { kick: { tx: lead.x, ty: lead.y, power } });
    }
  }
  // Dribble: mostly at the goal, veering away from the nearest marker.
  let tx = goal.x;
  let ty = goal.y + Math.sin(carrier.x * 0.01 + carrier.slot) * 60;
  if (marker && markerDistance < 130) {
    ty += (carrier.y < marker.y ? -1 : 1) * 120;
    tx = carrier.x + (goal.x - carrier.x) * 0.5;
  }
  const wish = toward(carrier, { x: tx, y: ty }, PLAYER.runSpeed);
  // Sprint into open grass; save the legs only while a marker is right on top of him.
  return decide(wish.x, wish.y, { sprint: markerDistance > 60 });
}

/** A team-mate of the carrier: lean toward the ball, keep width, forwards run in behind. */
function decideSupport(player, ctx) {
  const { ball } = ctx;
  const pull = (ball.x - PITCH.width / 2) * SUPPORT_PULL;
  let tx = player.homeX + pull;
  let ty = player.homeY + (ball.y - PITCH.height / 2) * 0.12;
  if (player.role === 'FWD') tx += (player.team === 0 ? 1 : -1) * 46;
  if (distanceBetween(player, ball.owner) < 90) ty += player.y < ball.y ? -52 : 52; // never crowd the carrier
  const wish = toward(player, { x: tx, y: ty }, PLAYER.walkSpeed + 30);
  return decide(wish.x, wish.y, {});
}

/** A defender: the nearest presses, the next contains, the rest fall back into shape. */
function decideDefender(player, ctx) {
  const { players, ball } = ctx;
  const carrier = ball.owner;
  const mine = teammates(players, player.team, null).filter((p) => p.role !== 'GK');
  const byDistance = [...mine].sort((a, b) => distanceBetween(a, ball) - distanceBetween(b, ball));
  const presser = byDistance[0];
  const container = byDistance[1];

  if (player === presser && carrier) {
    const intercept = { x: carrier.x + carrier.vx * 0.22, y: carrier.y + carrier.vy * 0.22 };
    const wish = toward(player, intercept, PLAYER.runSpeed);
    return decide(wish.x, wish.y, {
      sprint: distanceBetween(player, carrier) > 70,
      tackle: distanceBetween(player, carrier) < PRESS_RANGE && player.tackleTimer <= 0,
    });
  }
  if (player === container && carrier) {
    const goal = ownGoal(player.team);
    const spot = { x: (carrier.x + goal.x) / 2.6 + goal.x * 0.32, y: (carrier.y + goal.y) / 2 };
    const wish = toward(player, spot, PLAYER.runSpeed);
    return decide(wish.x, wish.y, {});
  }
  const pull = (ball.x - PITCH.width / 2) * SUPPORT_PULL * 0.8;
  const wish = toward(player, { x: player.homeX + pull, y: player.homeY + (ball.y - PITCH.height / 2) * 0.1 }, PLAYER.walkSpeed + 26);
  return decide(wish.x, wish.y, {});
}

/** A loose ball: the two nearest of each side chase it, everyone else holds shape. */
function decideLoose(player, ctx) {
  const { players, ball } = ctx;
  const mine = teammates(players, player.team, null).filter((p) => p.role !== 'GK');
  const byDistance = [...mine].sort((a, b) => distanceBetween(a, ball) - distanceBetween(b, ball));
  if (player === byDistance[0] || player === byDistance[1]) {
    const meet = { x: ball.x + ball.vx * 0.18, y: ball.y + ball.vy * 0.18 };
    const wish = toward(player, meet, PLAYER.runSpeed);
    return decide(wish.x, wish.y, { sprint: distanceBetween(player, ball) > 120 });
  }
  return decideSupport(player, { ...ctx, ball: { ...ball, owner: player } });
}

/**
 * The one entry point: what `player` wants to do this step, given the whole match.
 * `ctx` is { players, ball, rng }.
 */
export function decideAiPlayer(player, ctx) {
  if (player.role === 'GK') return decideKeeper(player, ctx);
  const { ball } = ctx;
  if (ball.owner === player) return decideCarrier(player, ctx);
  if (ball.owner && ball.owner.team === player.team) return decideSupport(player, ctx);
  if (ball.owner) return decideDefender(player, ctx);
  return decideLoose(player, ctx);
}
