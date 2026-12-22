// Movements. Each one only nudges the mascot's springs, so they blend and can interrupt each other.
const TAU = Math.PI * 2;
const DANCE_BEAT = 0.42;

// cues: [seconds, fn(m)] run once; during(m, t): every frame; the springs settle afterwards.
export const ACTIONS = {
  hop: { duration: 0.8, cues: [[0, (m) => m.crouch()], [0.13, (m) => m.jump(62)]] },
  spin: {
    duration: 1.2,
    cues: [[0, (m) => m.crouch()], [0.13, (m) => { m.jump(44); m.spring.yaw.target += TAU; }]],
  },
  squish: {
    duration: 1,
    cues: [[0, (m) => (m.spring.squash.target = -0.3)], [0.3, (m) => (m.spring.squash.target = 0)]],
  },
  nod: {
    duration: 1.1,
    during: (m, t) => {
      const wave = t < 0.9 ? Math.sin((t / 0.45) * TAU) : 0;
      m.spring.pitch.target = wave > 0 ? wave : wave * 0.45;
      m.spring.squash.target = -0.07 * Math.max(0, wave);
    },
  },
  dance: {
    duration: DANCE_BEAT * 8,
    cues: Array.from({ length: 8 }, (_, i) => [i * DANCE_BEAT, (m) => {
      const side = i % 2 ? 1 : -1;
      m.spring.x.target = side * 20;
      m.spring.tilt.target = side * 9;
      m.jump(15);
    }]),
  },
  sleep: {
    duration: 6,
    expression: 'sleepy',
    snooze: true,
    during: (m, t) => {
      m.spring.squash.target = -0.06 + Math.sin((t / 2.4) * TAU) * 0.03;
      m.spring.tilt.target = 5;
      m.spring.pitch.target = 0.45;
    },
  },
};

// What each state looks like. `next` is the normal cycle; error can be entered from anywhere.
//   play   action on entry
//   during movement for as long as the state lasts
//   light  colour (palette name), pulses per second (0 = steady), and dimmest brightness
export const STATES = {
  idle: {
    expression: 'idle',
    next: 'thinking',
    light: { color: 'accent', hz: 1, min: 0.35 },
    during: (m, t) => (m.spring.squash.target = Math.sin((t / 3.6) * TAU) * 0.012),
  },
  thinking: {
    expression: 'thinking',
    next: 'working',
    light: { color: 'thinking', hz: 1, min: 0.1 },
    during: (m, t) => {
      m.spring.tilt.target = 4 + Math.sin((t / 3.2) * TAU) * 3;
      m.spring.squash.target = Math.sin((t / 3.2) * TAU) * 0.012;
    },
  },
  working: {
    expression: 'working',
    next: 'done',
    light: { color: 'working', hz: 2, min: 0.25 },
    during: (m, t) => {
      m.spring.squash.target = Math.sin((t / 0.5) * TAU) * 0.028;
      m.spring.tilt.target = Math.sin(t * TAU) * 1.8;
    },
  },
  done: { expression: 'done', next: 'idle', after: 4000, play: 'hop', light: { color: 'done', hz: 0, min: 1 } },
  error: {
    expression: 'error',
    next: 'idle',
    light: { color: 'error', hz: 2, min: 0 },
    during: (m, t) => {
      m.spring.x.target = t < 0.45 ? Math.sin((t / 0.15) * TAU) * 13 : 0;
      m.spring.squash.target = t < 0.45 ? 0 : -0.035;
    },
  },
};
