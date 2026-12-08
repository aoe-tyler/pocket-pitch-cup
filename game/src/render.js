// The renderer: fits the pitch into the window under the scoreboard, rings it with
// crowd and advertising boards, and paints players, ball, confetti and every
// overlay (title, goal, pause, full time). Everything is drawn from the match
// state each frame; nothing here changes the game.
import { PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { clockText, PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY, PHASE_TITLE } from './match.js';
import { drawPitch } from './pitch.js';
import { createRandom } from './random.js';

const SKIN_TONES = ['#f2c79b', '#d9a06b', '#a96f3f', '#7a4a28', '#e8b98a', '#c68863', '#8d5a3b'];
const CROWD_COLORS = ['#e8e3d8', '#c94f43', '#3e6fb4', '#e5b83c', '#7a9e57', '#d8d3c8', '#8a93a6', '#b4703e'];
const BOARDS = [
  ['#12406e', 'POCKET COLA'],
  ['#7c1610', 'TURBO BOOTS'],
  ['#14532d', 'MEADOW BANK'],
  ['#3b2d6e', 'PIXEL AIR'],
  ['#8a5a00', 'NOODLE No.9'],
  ['#0e5566', 'OTTER WATER'],
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowdRng = createRandom(20261207);
  const confettiRng = createRandom(99);
  let view = { scale: 1, ox: 0, oy: 0, width: 0, height: 0, dpr: 1 };
  let time = 0;
  let confetti = [];
  let confettiForGoals = 0;
  let crowd = []; // the crowd's dots, placed once per resize so the sea stays still

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ringX = 54;
    const ringTop = 34;
    const ringBottom = 40;
    const scale = Math.min(
      (width - ringX * 2) / PITCH.width,
      (height - VIEW.hudHeight - ringTop - ringBottom) / PITCH.height,
    );
    view = {
      scale,
      ox: (width - PITCH.width * scale) / 2,
      oy: VIEW.hudHeight + ringTop + (height - VIEW.hudHeight - ringTop - ringBottom - PITCH.height * scale) / 2,
      width,
      height,
      dpr,
    };
    placeCrowd();
  }

  /** Scatter the crowd's dots through the ring around the pitch, once per layout. */
  function placeCrowd() {
    crowd = [];
    const px0 = view.ox - 46;
    const py0 = view.oy - 28;
    const px1 = view.ox + PITCH.width * view.scale + 46;
    const py1 = view.oy + PITCH.height * view.scale + 34;
    for (let y = py0; y < py1; y += 11) {
      for (let x = px0 + ((y / 11) % 2) * 5; x < px1; x += 11) {
        const insidePitch = x > view.ox - 14 && x < view.ox + PITCH.width * view.scale + 14 && y > view.oy - 14 && y < view.oy + PITCH.height * view.scale + 14;
        if (insidePitch) continue;
        crowd.push({ x, y, color: CROWD_COLORS[Math.floor(crowdRng.next() * CROWD_COLORS.length)] });
      }
    }
  }
  resize();
  window.addEventListener('resize', resize);

  /** Convert a client (mouse) point to pitch coordinates. */
  function toPitch(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.ox) / view.scale,
      y: (clientY - rect.top - view.oy) / view.scale,
    };
  }

  function drawCrowd() {
    const { width, height } = view;
    ctx.fillStyle = '#17283c';
    ctx.fillRect(0, 0, width, height);
    // The crowd: a still sea of dots in the ring between the boards and the edge.
    for (const dot of crowd) {
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** The advertising boards, painted over the grass apron once the pitch is down. */
  function drawBoards() {
    const boardH = 17;
    const bx0 = view.ox - 12;
    const bx1 = view.ox + PITCH.width * view.scale + 12;
    const byTop = view.oy - boardH - 3;
    const byBottom = view.oy + PITCH.height * view.scale + 3;
    let index = 0;
    for (let x = bx0; x < bx1; x += 118) {
      const [color, label] = BOARDS[index % BOARDS.length];
      index += 1;
      for (const by of [byTop, byBottom]) {
        ctx.fillStyle = color;
        ctx.fillRect(x, by, 116, boardH);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = '700 10px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + 58, by + boardH / 2 + 0.5);
      }
    }
  }

  function drawPlayer(player, match) {
    const team = TEAMS[player.team];
    const hop = player.celebrate > 0 ? Math.abs(Math.sin(time * 11 + player.slot)) * 7 : 0;
    const x = player.x;
    const y = player.y - hop;
    ctx.fillStyle = 'rgba(10, 30, 16, 0.28)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + PLAYER.radius * 0.82, PLAYER.radius * 0.95, PLAYER.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    if (match.controlled === player && match.phase === PHASE_PLAY) {
      ctx.strokeStyle = '#ffd83d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(x, y, PLAYER.radius + 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd83d';
      const bob = Math.sin(time * 5) * 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y - PLAYER.radius - 13 + bob);
      ctx.lineTo(x - 5.5, y - PLAYER.radius - 20 + bob);
      ctx.lineTo(x + 5.5, y - PLAYER.radius - 20 + bob);
      ctx.closePath();
      ctx.fill();
    }

    const jersey = player.role === 'GK' ? team.keeper : team.jersey;
    ctx.fillStyle = jersey;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, PLAYER.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = team.shorts;
    ctx.fillRect(x - PLAYER.radius, y + PLAYER.radius * 0.34, PLAYER.radius * 2, PLAYER.radius);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x - PLAYER.radius, y - PLAYER.radius, PLAYER.radius * 2, 3.4);
    ctx.restore();
    ctx.strokeStyle = 'rgba(12, 24, 16, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Head, a step toward the way the player faces.
    ctx.fillStyle = SKIN_TONES[player.slot % SKIN_TONES.length];
    ctx.beginPath();
    ctx.arc(x + Math.cos(player.facing) * 3.4, y + Math.sin(player.facing) * 3.4, 5.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 10.5px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), x, y - 1.5);

    if (match.controlled === player && match.phase === PHASE_PLAY) {
      ctx.fillStyle = 'rgba(10, 16, 26, 0.55)';
      ctx.fillRect(x - 14, y - PLAYER.radius - 9, 28, 4);
      ctx.fillStyle = player.stamina > 0.3 ? '#7dd069' : '#e2543e';
      ctx.fillRect(x - 14, y - PLAYER.radius - 9, 28 * player.stamina, 4);
    }
  }

  function drawBall(ball) {
    ctx.fillStyle = 'rgba(10, 30, 16, 0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x + ball.vx * 0.012, ball.y + 7 + ball.vy * 0.012, 8, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7f7f2';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 24, 30, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#22262e';
    for (let i = 0; i < 5; i += 1) {
      const a = ball.spin + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 4.6, ball.y + Math.sin(a) * 4.6, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function spawnConfetti(team) {
    const goalX = team === 0 ? PITCH.width : 0;
    confetti = [];
    for (let i = 0; i < 110; i += 1) {
      confetti.push({
        x: goalX + confettiRng.scatter(30),
        y: PITCH.height / 2 + confettiRng.scatter(120),
        vx: confettiRng.scatter(160) + (team === 0 ? -60 : 60),
        vy: confettiRng.range(-190, -30),
        rot: confettiRng.range(0, Math.PI),
        vr: confettiRng.scatter(7),
        color: [TEAMS[team].jersey, '#ffffff', '#ffd83d', TEAMS[1 - team].jersey][i % 4],
        life: confettiRng.range(1.4, 2.6),
      });
    }
  }

  function drawConfetti(dt) {
    for (const bit of confetti) {
      bit.life -= dt;
      if (bit.life <= 0) continue;
      bit.vy += 300 * dt;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.rot += bit.vr * dt;
      ctx.save();
      ctx.translate(bit.x, bit.y);
      ctx.rotate(bit.rot);
      ctx.fillStyle = bit.color;
      ctx.fillRect(-3.4, -2, 6.8, 4);
      ctx.restore();
    }
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawScoreboard(match) {
    const { width } = view;
    const w = Math.min(600, width - 24);
    const x = (width - w) / 2;
    const y = 9;
    const h = 54;
    ctx.fillStyle = 'rgba(9, 15, 26, 0.92)';
    roundedRect(x, y, w, h, 13);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const mid = width / 2;
    ctx.textBaseline = 'middle';
    // Team chips and names.
    for (const side of [0, 1]) {
      const team = TEAMS[side];
      const chipX = side === 0 ? x + 16 : x + w - 16 - 44;
      ctx.fillStyle = team.jersey;
      roundedRect(chipX, y + 12, 44, 30, 7);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 14px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(team.short, chipX + 22, y + h / 2 + 1);
      ctx.font = '600 12.5px Arial, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.textAlign = side === 0 ? 'left' : 'right';
      ctx.fillText(team.name, side === 0 ? chipX + 52 : chipX - 8, y + h / 2 + 1);
    }
    // The score and the clock.
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 27px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${match.score[0]} – ${match.score[1]}`, mid - 26, y + h / 2 + 1);
    ctx.fillStyle = '#ffd83d';
    ctx.font = '700 19px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(clockText(match), mid + 34, y + h / 2 + 1);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '600 10px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('POCKET PITCH CUP', x + 2, y + h + 12);
  }

  function drawHint() {
    ctx.fillStyle = 'rgba(255,255,255,0.66)';
    ctx.font = '600 12.5px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('WASD / arrows move · Space pass · J or click shoot · K tackle · Shift sprint · P pause', view.width / 2, view.height - 10);
  }

  function panel(width, height) {
    const x = (view.width - width) / 2;
    const y = (view.height - height) / 2;
    ctx.fillStyle = 'rgba(7, 14, 24, 0.88)';
    roundedRect(x, y, width, height, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    return { x, y };
  }

  function drawTitle(match) {
    ctx.fillStyle = 'rgba(5, 16, 9, 0.42)';
    ctx.fillRect(0, 0, view.width, view.height);
    const { x, y } = panel(620, 300);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd83d';
    ctx.font = '900 55px Arial, sans-serif';
    ctx.fillText('POCKET PITCH CUP', x + 310, y + 74);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 21px Arial, sans-serif';
    ctx.fillText(`${TEAMS[0].name}  vs  ${TEAMS[1].name}`, x + 310, y + 116);
    ctx.font = '500 15.5px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Ninety minutes in two real ones. Most goals wins — simple as that.', x + 310, y + 148);
    ctx.fillText('Move WASD · Pass Space · Shoot J or click at the goal · Tackle K · Sprint Shift', x + 310, y + 184);
    ctx.fillText('You steer the gold-ringed Comet nearest the ball. Keep an eye on his stamina bar.', x + 310, y + 210);
    if (Math.sin(time * 4) > -0.25) {
      ctx.fillStyle = '#7dd069';
      ctx.font = '800 19px Arial, sans-serif';
      ctx.fillText('Press ENTER or click to kick off', x + 310, y + 258);
    }
  }

  function drawGoalBanner(match) {
    const goal = match.lastGoal;
    if (!goal) return;
    const team = TEAMS[goal.team];
    ctx.textAlign = 'center';
    ctx.font = '900 84px Arial, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(7, 14, 24, 0.75)';
    const cx = view.width / 2;
    const cy = view.height * 0.4;
    ctx.strokeText('GOAL!', cx, cy);
    ctx.fillStyle = team.jersey;
    ctx.fillText('GOAL!', cx, cy);
    ctx.font = '800 24px Arial, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(`No. ${goal.number} for the ${team.name}!`, cx, cy + 44);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`No. ${goal.number} for the ${team.name}!`, cx, cy + 44);
  }

  function drawFullTime(match) {
    ctx.fillStyle = 'rgba(5, 16, 9, 0.45)';
    ctx.fillRect(0, 0, view.width, view.height);
    const { x, y } = panel(560, 268);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd83d';
    ctx.font = '900 40px Arial, sans-serif';
    ctx.fillText('FULL TIME', x + 280, y + 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 58px Arial, sans-serif';
    ctx.fillText(`${TEAMS[0].short} ${match.score[0]} – ${match.score[1]} ${TEAMS[1].short}`, x + 280, y + 128);
    ctx.font = '700 19px Arial, sans-serif';
    const [a, b] = match.score;
    const verdict = a === b ? 'Honours even — a draw.' : `${TEAMS[a > b ? 0 : 1].name} take the cup!`;
    ctx.fillText(verdict, x + 280, y + 168);
    ctx.font = '500 15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(`Shots: ${TEAMS[0].short} ${match.shots[0]} — ${match.shots[1]} ${TEAMS[1].short}`, x + 280, y + 200);
    if (Math.sin(time * 4) > -0.25) {
      ctx.fillStyle = '#7dd069';
      ctx.font = '800 17px Arial, sans-serif';
      ctx.fillText('Press R for a rematch', x + 280, y + 238);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5, 16, 9, 0.4)';
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 46px Arial, sans-serif';
    ctx.fillText('PAUSED', view.width / 2, view.height / 2);
    ctx.font = '600 16px Arial, sans-serif';
    ctx.fillText('Press P to play on', view.width / 2, view.height / 2 + 34);
  }

  /** Paint one frame. `overlay` is 'title', 'paused' or 'none' (main.js decides). */
  function draw(match, overlay, dt) {
    time += dt;
    const totalGoals = match.score[0] + match.score[1];
    if (totalGoals !== confettiForGoals) {
      confettiForGoals = totalGoals;
      if (match.phase === PHASE_GOAL && match.lastGoal) spawnConfetti(match.lastGoal.team);
    }
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    drawCrowd();
    ctx.save();
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);
    drawPitch(ctx);
    const order = [...match.players].sort((a, b) => a.y - b.y);
    for (const player of order) drawPlayer(player, match);
    drawBall(match.ball);
    if (confetti.length > 0) drawConfetti(dt);
    ctx.restore();
    drawBoards();

    drawScoreboard(match);
    if (match.phase === PHASE_PLAY || match.phase === PHASE_KICKOFF) drawHint();
    if (overlay === 'title' || match.phase === PHASE_TITLE) drawTitle(match);
    else if (match.phase === PHASE_GOAL) drawGoalBanner(match);
    else if (match.phase === PHASE_FULLTIME) drawFullTime(match);
    else if (overlay === 'paused') drawPaused();
  }

  return { draw, toPitch, resize };
}
