// Boot and the one loop. The match advances in fixed 1/60 s steps; the human's
// wishes are folded into the same decision shape the AI returns, so there is one
// rulebook for everyone. ?seed=N fixes the match's randomness; ?shot=start|play|
// goal|end stages a deterministic scene instead of running the loop, paints it
// twice and sets window.__shotReady for the screenshot.
import { PLAYER, STEP } from './config.js';
import { createRandom } from './random.js';
import { createMatch, drainEvents, PHASE_FULLTIME, PHASE_KICKOFF, PHASE_PLAY, PHASE_TITLE, resetForKickoff, stepMatch } from './match.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT, ACTION_TACKLE, createInput } from './input.js';
import { bestPassTarget } from './ai.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { sound } from './audio.js';

const MAX_FRAME = 0.25; // a longer stall (a hidden tab) is dropped, not replayed

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas, (x, y) => renderer.toPitch(x, y));
let match = createMatch(createRandom(seed));
let paused = false;

function announce(message) {
  status.textContent = message;
}

/** Fold the human's input into a decision for the controlled player. */
function humanDecision(actions) {
  const me = match.controlled;
  const decision = { wx: 0, wy: 0, sprint: input.sprinting(), kick: null, tackle: false };
  if (!me) return decision;
  const dir = input.direction();
  decision.wx = dir.x * PLAYER.runSpeed;
  decision.wy = dir.y * PLAYER.runSpeed;
  if (match.ball.owner === me) {
    if (actions & ACTION_SHOOT) {
      const aim = input.mouse();
      const towardGoal = Math.abs(aim.x) < 1 && Math.abs(aim.y) < 1 ? { x: 1050, y: 340 } : aim;
      const distance = Math.hypot(towardGoal.x - me.x, towardGoal.y - me.y);
      decision.kick = { tx: towardGoal.x, ty: towardGoal.y, power: Math.min(1, Math.max(0.45, distance / 640)) };
    } else if (actions & ACTION_PASS) {
      const receiver = bestPassTarget(me, match.players);
      if (receiver) {
        const lead = { x: receiver.x + receiver.vx * 0.3, y: receiver.y + receiver.vy * 0.3 };
        const distance = Math.hypot(lead.x - me.x, lead.y - me.y);
        decision.kick = { tx: lead.x, ty: lead.y, power: Math.min(0.85, Math.max(0.25, distance / 620)) };
      }
    }
  } else if (actions & ACTION_TACKLE) {
    decision.tackle = true;
  }
  return decision;
}

function playSounds() {
  for (const event of drainEvents(match)) {
    if (event === 'kick') sound.kick(0.6);
    else if (event === 'goal') {
      sound.goal();
      sound.whistle(1);
    } else if (event === 'whistle') sound.whistle(1);
    else if (event === 'fulltime') sound.whistle(3);
    else if (event === 'bounce' || event === 'save') sound.bounce();
    else if (event === 'tackle') sound.tackle();
  }
}

function runShot(name) {
  match.autopilot = true;
  stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, 'none', STEP);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function startMatch() {
  match = createMatch(createRandom(Math.floor(Math.random() * 4294967296)));
  match.phase = PHASE_KICKOFF; // a rematch goes straight to the centre spot
  paused = false;
  announce('Kick off. Crimson Comets attack the right-hand goal.');
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += dt;
    const actions = input.takeActions();

    if (match.phase === PHASE_TITLE) {
      if (actions & ACTION_CONFIRM) {
        sound.unlock();
        match.phase = PHASE_KICKOFF;
        announce('Kick off.');
      }
    } else if (match.phase === PHASE_FULLTIME) {
      if (actions & (ACTION_RESTART | ACTION_CONFIRM)) {
        sound.unlock();
        startMatch();
      }
    } else if (actions & ACTION_PAUSE) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Playing.');
    }

    if (!paused && match.phase !== PHASE_TITLE) {
      const decision = humanDecision(actions);
      while (accumulator >= STEP) {
        stepMatch(match, STEP, decision);
        accumulator -= STEP;
        if (match.phase === PHASE_FULLTIME) {
          announce(`Full time. ${match.score[0]} to ${match.score[1]}.`);
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    playSounds();
    const overlay = match.phase === PHASE_TITLE ? 'title' : paused ? 'paused' : 'none';
    renderer.draw(match, overlay, dt);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && match.phase === PHASE_PLAY) paused = true;
  });
  announce('Pocket Pitch Cup. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
