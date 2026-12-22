import { Mascot, EXPRESSIONS, OUTFITS, ACTIONS, STATES, CHARACTER, faceIcon } from '../mascot/mascot.js';

const $ = (id) => document.getElementById(id);
const pip = new Mascot($('mascot'));
window.pip = pip; // handy in the console: pip.play('dance')

const title = (s) => s[0].toUpperCase() + s.slice(1);

function buttons(host, table, { label = title, icon, toggle = true, onPick }) {
  for (const name of Object.keys(table)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.name = name;
    b.innerHTML = icon ? icon(name) : '';
    b.append(label(name));
    if (toggle) b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { stopCycle(); onPick(name); });
    host.append(b);
  }
}

buttons($('states'), STATES, { onPick: (s) => pip.setState(s) });
buttons($('expressions'), EXPRESSIONS, { icon: (e) => faceIcon(e), onPick: (e) => pip.setExpression(e) });
buttons($('outfits'), OUTFITS, { label: (o) => OUTFITS[o].label, onPick: (o) => pip.setOutfit(o) });
buttons($('actions'), ACTIONS, { toggle: false, onPick: (a) => pip.play(a) });

// Full cycle: idle -> thinking -> working -> done, which returns to idle by itself.
let timers = [];
function stopCycle() {
  timers.forEach(clearTimeout);
  timers = [];
}
$('cycle').addEventListener('click', () => {
  stopCycle();
  pip.setState('idle');
  timers = [800, 3300, 6300].map((ms) => setTimeout(() => pip.advance(), ms));
});

const slider = $('n');
const showN = () => ($('n-value').textContent = `n = ${Number(slider.value).toFixed(1)}`);
slider.value = CHARACTER.head.n;
slider.addEventListener('input', () => { pip.setN(slider.value); showN(); });
showN();

function sync() {
  const mark = (id, current) => {
    for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.name === current));
  };
  mark('states', pip.state);
  mark('expressions', pip.expression);
  mark('outfits', pip.outfit);
  $('status').textContent = `${CHARACTER.name} is ${pip.action ? `doing: ${pip.action.name}` : { idle: 'idle', error: 'showing an error' }[pip.state] ?? pip.state}`;
}
pip.addEventListener('change', sync);
sync();

const noteMotion = () => ($('motion-note').hidden = !pip.reduced.matches);
pip.reduced.addEventListener('change', noteMotion);
noteMotion();
