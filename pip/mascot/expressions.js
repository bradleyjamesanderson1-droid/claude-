// An expression is only eye shapes and a colour (a palette name from config.js).
//   both        options for both eyes
//   left/right  per-eye overrides, as seen on screen
//   mirror      flip the right eye so the pair is symmetrical
//   blink       false where the eyes are already closed or are a symbol
//   spin        degrees per second
// Shapes and their options live in geometry.js.
export const EXPRESSIONS = {
  idle: { color: 'accent', both: { shape: 'oval' } },
  happy: { color: 'accent', blink: false, both: { shape: 'arc', bend: 19, width: 38, weight: 10 } },
  love: { color: 'love', both: { shape: 'heart' } },
  wow: { color: 'wow', both: { shape: 'ring' } },
  sleepy: { color: 'sleepy', blink: false, both: { shape: 'arc', bend: -13, width: 36, weight: 7, y: 8 } },
  thinking: { color: 'thinking', left: { shape: 'oval', rx: 9, ry: 10, x: 9, y: -11 }, right: { shape: 'oval', rx: 14, ry: 16, x: 9, y: -9 } },
  error: { color: 'error', blink: false, both: { shape: 'cross' } },
  dizzy: { color: 'dizzy', blink: false, mirror: true, spin: 260, both: { shape: 'spiral' } },
  angry: { color: 'angry', mirror: true, both: { shape: 'lidded', tilt: 28, cut: -3 } },
  wink: { color: 'accent', blink: false, left: { shape: 'oval' }, right: { shape: 'arc', bend: 11, width: 34, weight: 9 } },
  starstruck: { color: 'star', both: { shape: 'star' } },
  working: { color: 'working', mirror: true, both: { shape: 'chevron' } },
  done: { color: 'done', blink: false, both: { shape: 'tick' } },
  sad: { color: 'sad', mirror: true, both: { shape: 'lidded', tilt: -30, cut: -2, y: 3 } },
  meh: { color: 'meh', blink: false, both: { shape: 'arc', bend: 0, width: 32, weight: 8 } },
  focus: { color: 'focus', both: { shape: 'lidded', rx: 20, ry: 17, cut: 0, y: -5 } },
};
