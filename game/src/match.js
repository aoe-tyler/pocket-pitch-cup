// The match itself: the state machine (title, kickoff, play, goal, full time), the
// clock, the score, possession, tackles, keeper saves and restarts. ai.js decides
// what each player wants; this file applies it all under one set of rules.
import { BALL, MATCH, PITCH, PLAYER } from './config.js';
import { BALL_BOUNCED, BALL_GOAL_LEFT, BALL_GOAL_RIGHT, ballSpeed, createBall, placeBallAtCentre, stepBall, stopBall } from './ball.js';
import { canChallenge, createPlayer, distanceBetween, dribbleBall, kickBall, movePlayer, resetPlayer } from './players.js';
import { decideAiPlayer } from './ai.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export function createMatch(rng) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < PLAYER.count; slot += 1) players.push(createPlayer(team, slot));
  }
  const match = {
    rng,
    players,
    ball: createBall(),
    phase: PHASE_TITLE,
    phaseTimer: 0,
    clock: 0, // seconds of play so far
    score: [0, 0],
    shots: [0, 0],
    kickoffTeam: 0,
    lastGoal: null, // { team, number, role } of the latest scorer
    lastKicker: null,
    controlled: null, // the home player the human is steering right now
    events: [], // one-word happenings for main.js to turn into sound
    autopilot: false, // true while a ?shot= scene or the title demo steers team 0 too
  };
  resetForKickoff(match, 0);
  match.phase = PHASE_TITLE;
  return match;
}

/** Everyone back to their spots, the ball on the centre spot with `team` to kick off. */
export function resetForKickoff(match, team) {
  match.kickoffTeam = team;
  for (const player of match.players) resetPlayer(player);
  placeBallAtCentre(match.ball);
  const taker = match.players.find((p) => p.team === team && p.role === 'FWD');
  taker.x = PITCH.width / 2 - (team === 0 ? 20 : -20);
  taker.y = PITCH.height / 2;
  taker.facing = team === 0 ? 0 : Math.PI;
  match.ball.owner = taker;
  match.controlled = team === 0 ? taker : null;
  match.phase = PHASE_KICKOFF;
  match.phaseTimer = MATCH.kickoffSeconds;
}

/** The match clock as it is shown: the play so far stretched over 90 minutes. */
export function clockText(match) {
  const shown = Math.min(MATCH.minutesShown, (match.clock / MATCH.durationSeconds) * MATCH.minutesShown);
  const minutes = Math.floor(shown);
  const seconds = Math.floor((shown - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function drainEvents(match) {
  const out = match.events;
  match.events = [];
  return out;
}

/** Which home player the human steers: the carrier, else the nearest to the ball. */
export function updateControlled(match) {
  const ball = match.ball;
  if (ball.owner && ball.owner.team === 0) {
    match.controlled = ball.owner;
    return match.controlled;
  }
  let best = null;
  let bestDistance = Infinity;
  for (const p of match.players) {
    if (p.team !== 0 || p.role === 'GK') continue;
    const d = distanceBetween(p, ball);
    if (d < bestDistance) {
      bestDistance = d;
      best = p;
    }
  }
  // Stick with the current player unless the new one is clearly closer: no flicker.
  if (match.controlled && match.controlled.team === 0 && match.controlled.role !== 'GK') {
    if (distanceBetween(match.controlled, ball) < bestDistance + 34) return match.controlled;
  }
  match.controlled = best;
  return best;
}

function applyKick(match, player, kick) {
  const wasShot = Math.abs(kick.tx - (player.team === 0 ? PITCH.width : 0)) < 6 && kick.power > 0.5;
  if (kickBall(player, match.ball, kick.tx, kick.ty, kick.power)) {
    match.lastKicker = player;
    if (wasShot) match.shots[player.team] += 1;
    match.events.push('kick');
  }
}

function resolveTackle(match, tackler) {
  const carrier = match.ball.owner;
  if (!carrier || carrier.team === tackler.team || tackler.tackleTimer > 0) return;
  if (distanceBetween(tackler, carrier) > PLAYER.tackleRange + PLAYER.radius) return;
  tackler.tackleTimer = PLAYER.tackleCooldown;
  const toCarrier = Math.atan2(carrier.y - tackler.y, carrier.x - tackler.x);
  let turn = Math.abs(toCarrier - tackler.facing) % (Math.PI * 2);
  if (turn > Math.PI) turn = Math.PI * 2 - turn;
  const fromFront = turn < Math.PI / 2;
  if (match.rng.chance(fromFront ? 0.66 : 0.36)) {
    match.ball.owner = tackler;
    carrier.stagger = 0.5;
    match.events.push('tackle');
  } else {
    tackler.stagger = 0.55;
    match.events.push('tackle-miss');
  }
}

/** A fast loose ball meeting the keeper: caught, or parried away with a scatter. */
function keeperSave(match, keeper) {
  const ball = match.ball;
  if (ball.owner || keeper.role !== 'GK') return;
  if (distanceBetween(keeper, ball) > PLAYER.radius + BALL.radius + 9) return;
  const towardOwnGoal = keeper.team === 0 ? ball.vx < -60 : ball.vx > 60;
  if (!towardOwnGoal || ballSpeed(ball) < 130) return;
  if (match.rng.chance(0.58)) {
    ball.owner = keeper;
    keeper.holdTimer = 0.8;
    match.events.push('save');
  } else {
    ball.vx = -ball.vx * 0.35;
    ball.vy += match.rng.scatter(160);
    match.events.push('save');
  }
}

function onGoal(match, scoringTeam) {
  match.score[scoringTeam] += 1;
  const scorer = match.lastKicker && match.lastKicker.team === scoringTeam ? match.lastKicker : null;
  match.lastGoal = { team: scoringTeam, number: scorer ? scorer.number : 9 };
  if (scorer) scorer.celebrate = MATCH.goalSeconds;
  for (const p of match.players) {
    if (p.team === scoringTeam && p !== scorer) p.celebrate = MATCH.goalSeconds * 0.6;
  }
  stopBall(match.ball);
  match.phase = PHASE_GOAL;
  match.phaseTimer = MATCH.goalSeconds;
  match.events.push('goal');
}

function stepPlay(match, dt, humanDecision) {
  const { players, ball } = match;
  const ctx = { players, ball, rng: match.rng };
  const decisions = new Map();
  for (const player of players) {
    if (!match.autopilot && player === match.controlled && player.team === 0) {
      decisions.set(player, humanDecision ?? { wx: 0, wy: 0, sprint: false, kick: null, tackle: false });
    } else {
      decisions.set(player, decideAiPlayer(player, ctx));
    }
  }
  for (const player of players) {
    const d = decisions.get(player);
    if (d.kick) applyKick(match, player, d.kick);
    if (d.tackle) resolveTackle(match, player);
  }
  for (const player of players) {
    const d = decisions.get(player);
    movePlayer(player, d.wx, d.wy, d.sprint, dt);
    if (ball.owner === player && player.role === 'GK') player.holdTimer = Math.max(0, player.holdTimer - dt);
  }
  separatePlayers(players);

  if (ball.owner) {
    dribbleBall(ball.owner, ball);
    ball.x = Math.min(PITCH.width - BALL.radius, Math.max(BALL.radius, ball.x));
    ball.y = Math.min(PITCH.height - BALL.radius, Math.max(BALL.radius, ball.y));
  } else {
    for (const player of players) keeperSave(match, player);
    if (!ball.owner) {
      const events = stepBall(ball, dt);
      // The left net is team 0's own: a ball in it scores for team 1, and the other way round.
      if (events & BALL_GOAL_LEFT) return onGoal(match, 1);
      if (events & BALL_GOAL_RIGHT) return onGoal(match, 0);
      if (events & BALL_BOUNCED) match.events.push('bounce');
      gatherLooseBall(match);
    } else {
      dribbleBall(ball.owner, ball);
    }
  }

  match.clock += dt;
  if (match.clock >= MATCH.durationSeconds) {
    stopBall(ball);
    match.phase = PHASE_FULLTIME;
    match.phaseTimer = 0;
    const winner = match.score[0] === match.score[1] ? -1 : match.score[0] > match.score[1] ? 0 : 1;
    for (const p of match.players) if (p.team === winner) p.celebrate = 3;
    match.events.push('fulltime');
  }
}

/** Two players may not stand inside each other: ease overlapping pairs apart. */
function separatePlayers(players) {
  const min = PLAYER.radius * 2 - 2;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < min) {
        const push = ((min - d) / 2) * 0.6;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
  }
}

/** A slow loose ball at a player's feet becomes theirs (keepers gather, too). */
function gatherLooseBall(match) {
  const ball = match.ball;
  if (ball.owner || ballSpeed(ball) > BALL.pickupSpeed) return;
  let best = null;
  let bestDistance = PLAYER.radius + BALL.radius + 7;
  for (const p of match.players) {
    if (!canChallenge(p) && p.role !== 'GK') continue;
    const d = distanceBetween(p, ball);
    if (d < bestDistance) {
      bestDistance = d;
      best = p;
    }
  }
  if (best) {
    ball.owner = best;
    if (best.role === 'GK') best.holdTimer = 0.8;
  }
}

/**
 * Advance the whole match by one fixed step. `humanDecision` is the decision shape
 * ai.js returns, built by main.js from the input for the controlled player; it is
 * ignored while autopilot steers team 0 (title demo and screenshot scenes).
 */
export function stepMatch(match, dt, humanDecision) {
  if (match.phase === PHASE_KICKOFF) {
    match.phaseTimer -= dt;
    if (match.ball.owner) dribbleBall(match.ball.owner, match.ball);
    if (match.phaseTimer <= 0) {
      match.phase = PHASE_PLAY;
      match.events.push('whistle');
    }
    return;
  }
  if (match.phase === PHASE_GOAL) {
    match.phaseTimer -= dt;
    for (const p of match.players) {
      p.celebrate = Math.max(0, p.celebrate - dt);
      p.vx = 0;
      p.vy = 0;
    }
    if (match.phaseTimer <= 0) resetForKickoff(match, 1 - match.lastGoal.team);
    return;
  }
  if (match.phase === PHASE_PLAY) {
    if (!match.autopilot) updateControlled(match);
    stepPlay(match, dt, humanDecision);
  }
  // Title and full time are still pictures: nothing moves but the renderer's bob.
}
