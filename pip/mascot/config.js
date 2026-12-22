// Everything that makes the character this character. Restyle here.
// Highlights and shadows are derived from these colours, so one hex per part is enough.
export const CHARACTER = {
  name: 'Pip',

  shell: '#F6E6CB', // warm cream
  accent: '#3FE0D0', // teal: default eye colour and idle antenna light
  visor: '#1B2A33',
  metal: '#B9A78C', // bolts and antenna stem

  head: { width: 220, height: 184, n: 3.2 }, // superellipse; n 2 = ellipse, higher = boxier
  visorShape: { width: 172, height: 78, radius: 39, y: 4 },
  bolt: { radius: 13 },

  // Signature feature: a short, curled antenna. (0,0) is where it meets the head; up is negative.
  antenna: {
    path: 'M0 8 C0 -8 -15 -8 -14 -20 C-13 -32 7 -32 7 -20 C7 -10 -8 -11 -6 -25 C-5 -35 2 -39 8 -42',
    width: 6,
    light: { x: 11, y: -46, radius: 9 },
  },

  // Named colours that expressions and lights refer to. 'accent' is always available too.
  palette: {
    love: '#FF6F9F',
    wow: '#E9FBFF',
    sleepy: '#8FA8E8',
    thinking: '#B69CFF',
    error: '#FF4D4D',
    dizzy: '#EE8BFF',
    angry: '#FF8038',
    star: '#FFD84A',
    working: '#55B8FF',
    done: '#4BE584',
    sad: '#5C93FF',
    meh: '#A9BCC4',
    focus: '#FFB04D',
  },
};
