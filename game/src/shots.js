// The screenshot scenes behind ?shot=start|play|goal|end. Every scene is the real
// game stepped forward with both teams on the shared autopilot and a seeded
// random generator, so a scene is a frame a real match reaches, and the same
// seed always reaches the same frame.
import { MATCH, PITCH, STEP } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, resetForKickoff, stepMatch } from './match.js';
import { kickBall } from './players.js';

const PLAY_SECONDS = 17.5; // long enough for attacks at both ends, short of the first goal usually
const GOAL_HUNT_SECONDS = 95; // an autopilot match almost always scores inside this
const END_STEP_CAP = 40000; // a full match with celebrations, with room to spare

function run(match, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepMatch(match, STEP, null);
}

/** A staged finish if the hunt fails: a forward through on goal, one swing of the boot. */
function forceGoal(match) {
  resetForKickoff(match, 0);
  match.phase = PHASE_PLAY;
  const forward = match.players.find((p) => p.team === 0 && p.number === 9);
  const keeper = match.players.find((p) => p.team === 1 && p.role === 'GK');
  forward.x = PITCH.width - 185;
  forward.y = PITCH.height / 2 - 36;
  forward.facing = 0;
  keeper.y = PITCH.height / 2 + PITCH.goalWidth / 2 + 34;
  match.ball.owner = forward;
  match.ball.x = forward.x + 24; // at his feet, where dribbleBall would have put it
  match.ball.y = forward.y;
  kickBall(forward, match.ball, PITCH.width, PITCH.height / 2 - 26, 1);
  let waited = 0;
  while (match.phase !== PHASE_GOAL && waited < 1.5) {
    stepMatch(match, STEP, null);
    waited += STEP;
  }
}

/**
 * Set `match` to the named scene. The match must already be on autopilot; main.js
 * paints the frame that results, twice, and flags it ready.
 */
export function stageShot(name, match) {
  if (name === 'play') {
    resetForKickoff(match, 0);
    // Step until the game has opened up and someone is carrying the ball: a live
    // frame, not a scramble against a wall. A goal on the way restarts and we go on.
    let waited = 0;
    while (waited < PLAY_SECONDS + 16) {
      stepMatch(match, STEP, null);
      waited += STEP;
      const owner = match.ball.owner;
      const lively = owner && owner.role !== 'GK' && match.shots[0] + match.shots[1] > 0;
      if (waited > PLAY_SECONDS && match.phase === PHASE_PLAY && lively) break;
    }
    return;
  }
  if (name === 'goal') {
    resetForKickoff(match, 0);
    let hunted = 0;
    while (match.phase !== PHASE_GOAL && hunted < GOAL_HUNT_SECONDS) {
      stepMatch(match, STEP, null);
      hunted += STEP;
    }
    if (match.phase !== PHASE_GOAL) forceGoal(match);
    run(match, 0.85); // a breath into the celebration: confetti up, scorer bouncing
    return;
  }
  if (name === 'end') {
    resetForKickoff(match, 0);
    let steps = 0;
    while (match.phase !== PHASE_FULLTIME && steps < END_STEP_CAP) {
      stepMatch(match, STEP, null);
      steps += 1;
    }
    return;
  }
  // 'start' and anything else: the title over the kickoff formation.
  resetForKickoff(match, 0);
  match.phase = PHASE_TITLE;
}
