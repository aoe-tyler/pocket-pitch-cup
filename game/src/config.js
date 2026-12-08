// Pocket Pitch Cup: every shared constant of the game in one place.
// The pitch is measured in its own units (1050 x 680); render.js scales them to the window.

export const PITCH = {
  width: 1050,
  height: 680,
  goalWidth: 124, // the mouth a ball can cross the line through
  goalDepth: 40, // how far the net box sticks out behind each line
  lineWidth: 3,
};

export const MATCH = {
  durationSeconds: 120, // two real minutes of play...
  minutesShown: 90, // ...shown on the clock as a full 90 minute match
  kickoffSeconds: 1.4, // the pause on the centre spot before play starts
  goalSeconds: 2.8, // how long a goal celebration lasts before the restart
  titleBobSeconds: 2.4,
};

export const BALL = {
  radius: 8,
  friction: 0.9, // velocity lost per second while rolling free (exponential)
  wallBounce: 0.55, // speed kept when the ball rebounds off a wall or post
  maxSpeed: 1150,
  pickupSpeed: 340, // a loose ball moving slower than this can be gathered
  dribbleGap: 24, // how far ahead of the carrier's feet the ball sits
};

export const PLAYER = {
  radius: 13,
  count: 7, // per team, goalkeeper included
  walkSpeed: 168,
  runSpeed: 218,
  sprintSpeed: 272,
  acceleration: 1250,
  staminaDrain: 0.34, // per second while sprinting
  staminaRegen: 0.22, // per second while not sprinting
  tackleRange: 30,
  tackleCooldown: 1.15,
  kickCooldown: 0.55,
};

// Team 0 is the player's team and attacks the right-hand goal; team 1 attacks left.
export const TEAMS = [
  {
    name: 'Crimson Comets',
    short: 'COM',
    jersey: '#d8362c',
    trim: '#ffffff',
    shorts: '#7c1610',
    keeper: '#f2b01e',
  },
  {
    name: 'Azure Waves',
    short: 'WAV',
    jersey: '#2470d8',
    trim: '#ffffff',
    shorts: '#123a75',
    keeper: '#31c453',
  },
];

// Formation homes as fractions of the pitch for the team attacking right; the other
// team's homes are mirrored. Order: keeper, two defenders, two midfielders, two forwards.
export const FORMATION = [
  { role: 'GK', number: 1, x: 0.045, y: 0.5 },
  { role: 'DEF', number: 4, x: 0.27, y: 0.3 },
  { role: 'DEF', number: 5, x: 0.27, y: 0.7 },
  { role: 'MID', number: 7, x: 0.47, y: 0.24 },
  { role: 'MID', number: 8, x: 0.44, y: 0.62 },
  { role: 'FWD', number: 9, x: 0.66, y: 0.4 },
  { role: 'FWD', number: 10, x: 0.63, y: 0.78 },
];

export const STEP = 1 / 60; // the fixed simulation step, in seconds

export const VIEW = {
  hudHeight: 74, // room at the top of the window for the scoreboard
  margin: 16, // grass apron left around the pitch on every other side
};
