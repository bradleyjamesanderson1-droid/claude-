import { CHARACTER } from './config.js';
import { EXPRESSIONS } from './expressions.js';
import { OUTFITS } from './outfits.js';
import { ACTIONS, STATES } from './motion.js';
import { Spring, loop } from './spring.js';
import { eyeOutline, halfWidthAt, hexToRgb, lerp, mix, rgb, superellipse, toPath } from './geometry.js';

export { CHARACTER, EXPRESSIONS, OUTFITS, ACTIONS, STATES, Spring };

const TAU = Math.PI * 2;
const EYE_X = 38; // distance of each eye from the visor's centre
const BLINK = 0.18; // seconds
const GRAVITY = 2400;
const VIEW = { x: -190, y: -272, width: 380, height: 408 };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
let instances = 0;

function lookup(table, name, kind) {
  if (!Object.hasOwn(table, name)) throw new Error(`Unknown ${kind} "${name}". Use one of: ${Object.keys(table).join(', ')}`);
  return table[name];
}

function eyesFor(name, character) {
  const e = lookup(EXPRESSIONS, name, 'expression');
  return {
    color: hexToRgb(e.color === 'accent' ? character.accent : character.palette[e.color]),
    outlines: [
      eyeOutline({ ...e.both, ...e.left }),
      eyeOutline({ ...e.both, ...e.right, mirror: Boolean(e.mirror) }),
    ],
  };
}

// A still visor-and-eyes picture, for buttons and lists. Returns SVG markup.
export function faceIcon(name, character = CHARACTER) {
  const { color, outlines } = eyesFor(name, character);
  const v = character.visorShape;
  const eyes = outlines.map((o, i) => `<path transform="translate(${i ? EYE_X : -EYE_X})" d="${toPath(o)}"/>`).join('');
  return `<svg viewBox="${-v.width / 2} ${-v.height / 2} ${v.width} ${v.height}" aria-hidden="true">
    <rect x="${-v.width / 2}" y="${-v.height / 2}" width="${v.width}" height="${v.height}" rx="${v.radius}" fill="${character.visor}"/>
    <g fill="${rgb(color)}">${eyes}</g></svg>`;
}

export class Mascot extends EventTarget {
  // Events: 'change' whenever the state, expression, outfit or action changes.
  constructor(container, { character = CHARACTER, state = 'idle', outfit = 'none', followPointer = true } = {}) {
    super();
    this.character = character;
    this.n = character.head.n;
    this.id = `mascot${++instances}`;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');

    this.spring = {
      x: new Spring({ stiffness: 260, damping: 20 }),
      tilt: new Spring({ stiffness: 200, damping: 17 }),
      squash: new Spring({ stiffness: 420, damping: 17 }), // + is tall, - is flat
      yaw: new Spring({ stiffness: 75, damping: 15 }), // turn of the head, radians
      pitch: new Spring({ stiffness: 480, damping: 30 }),
      lookX: new Spring({ stiffness: 120, damping: 20 }),
      lookY: new Spring({ stiffness: 120, damping: 20 }),
      lagTilt: new Spring({ stiffness: 90, damping: 9 }), // follows the head, late
      lagRise: new Spring({ stiffness: 160, damping: 11 }),
      face: new Spring({ stiffness: 300, damping: 23 }), // 0 = old eyes, 1 = new eyes
      outfit: new Spring({ value: 1, stiffness: 320, damping: 17 }),
    };
    this.rise = { height: 0, velocity: 0 };
    this.time = 0;
    this.stateTime = 0;
    this.blinkIn = 2;
    this.eyeSpin = 0;
    this.flash = 0;

    this.#build(container);
    this.state = state;
    this.expression = STATES[state]?.expression;
    this.#aim(this.expression);
    this.spring.face.snap(1);
    this.lightColor = this.#stateLight().color;
    this.setOutfit(outfit);
    this.setState(state);

    if (followPointer) this.#followPointer();
    this.stop = loop((dt) => this.#frame(dt));
  }

  // ---- Public API ----------------------------------------------------------

  // Any state can be set from any other, because real events can skip steps.
  // advance() walks the normal cycle: idle -> thinking -> working -> done -> idle.
  setState(name) {
    const state = lookup(STATES, name, 'state');
    if (this.state === name && this.stateSet && !state.after && name !== 'error') return this;
    this.stateSet = true;
    clearTimeout(this.stateTimer);
    this.#endAction();
    this.state = name;
    this.stateTime = 0;
    this.#rest();
    this.setExpression(state.expression);
    if (state.play) this.play(state.play);
    if (state.after) this.stateTimer = setTimeout(() => this.setState(state.next), state.after);
    this.#changed();
    return this;
  }

  advance() {
    return this.setState(STATES[this.state].next);
  }

  // Lasts until the next setState() or setExpression().
  setExpression(name) {
    lookup(EXPRESSIONS, name, 'expression');
    this.expression = name;
    if (this.action?.expression) this.#endAction();
    else this.#show(name);
    this.#changed();
    return this;
  }

  setOutfit(name) {
    const outfit = lookup(OUTFITS, name, 'outfit');
    if (this.outfit !== name && this.outfit) {
      this.spring.outfit.value = this.reduced.matches ? 1 : 0.6;
      this.spring.outfit.target = 1;
    }
    this.outfit = name;
    const g = this.#outfitGeometry();
    this.el.outfitFront.innerHTML = outfit.front?.(g) ?? '';
    this.el.outfitBack.innerHTML = outfit.back?.(g) ?? '';
    for (const side of this.sides) for (const el of [side.behind, side.before]) el.innerHTML = outfit.side?.(g) ?? this.boltMarkup;
    const hidden = outfit.antenna === 'hide';
    this.el.antenna.style.display = hidden ? 'none' : '';
    this.antennaRaise = typeof outfit.antenna === 'number' ? outfit.antenna : 0;
    this.lamps = [...this.svg.querySelectorAll('[data-lamp]')];
    this.#changed();
    return this;
  }

  play(name) {
    const action = lookup(ACTIONS, name, 'action');
    this.#endAction();
    this.#rest();
    // With reduced motion, acknowledge with the light (and eyes) instead of moving.
    if (this.reduced.matches) this.flash = 1;
    this.action = { ...action, name, time: 0, cues: [...(action.cues ?? [])] };
    if (action.expression) this.#show(action.expression);
    this.#changed();
    return this;
  }

  // Head squareness. 2 is an ellipse; higher is boxier.
  setN(n) {
    this.n = clamp(Number(n) || CHARACTER.head.n, 1.2, 12);
    const { width, height } = this.character.head;
    const d = toPath(superellipse(width / 2, height / 2, this.n));
    this.svg.querySelectorAll('[data-head]').forEach((el) => el.setAttribute('d', d));
    if (this.outfit) this.setOutfit(this.outfit);
    return this;
  }

  // Look towards a point on the page; no arguments looks straight ahead.
  lookAt(clientX, clientY) {
    if (clientX === undefined) {
      this.gaze = null;
      return this;
    }
    const box = this.svg.getBoundingClientRect();
    const scale = box.width / VIEW.width || 1;
    const dx = (clientX - (box.left - VIEW.x * scale)) / scale;
    const dy = (clientY - (box.top - VIEW.y * scale)) / scale;
    const reach = Math.max(Math.hypot(dx, dy), 160);
    this.gaze = [dx / reach, dy / reach];
    return this;
  }

  destroy() {
    this.stop();
    clearTimeout(this.stateTimer);
    this.unfollow?.();
    this.svg.remove();
  }

  // ---- Used by motion.js ---------------------------------------------------

  crouch() {
    this.spring.squash.target = -0.16;
  }

  jump(height) {
    this.spring.squash.target = 0;
    this.spring.squash.velocity = 2.2;
    this.rise.velocity = Math.sqrt(2 * GRAVITY * height);
  }

  // ---- Internals -----------------------------------------------------------

  #changed() {
    const label = `${this.character.name}, ${this.state}, looking ${this.action?.expression ?? this.expression}`;
    this.svg.setAttribute('aria-label', label);
    this.dispatchEvent(new CustomEvent('change'));
  }

  #rest() {
    for (const key of ['x', 'tilt', 'squash', 'pitch']) this.spring[key].target = 0;
  }

  #endAction() {
    const ended = this.action;
    this.action = null;
    if (!ended) return;
    this.#rest();
    if (ended.expression) this.#show(this.expression);
  }

  #show(name) {
    if (this.shown === name) return;
    this.#aim(name);
    if (this.reduced.matches) this.spring.face.snap(1);
  }

  #aim(name) {
    // Start from whatever is on screen now, so interrupted transitions stay smooth.
    this.eyesTo = eyesFor(name, this.character);
    this.eyesFrom = this.eyesNow ?? this.eyesTo;
    this.shown = name;
    this.eyesSettled = false;
    this.spring.face.value = 0;
    this.spring.face.velocity = 0;
    this.spring.face.target = 1;
  }

  #stateLight() {
    const { color, hz, min } = STATES[this.state].light;
    return { color: hexToRgb(color === 'accent' ? this.character.accent : this.character.palette[color]), hz, min };
  }

  #followPointer() {
    const move = (e) => this.lookAt(e.clientX, e.clientY);
    const rest = (e) => { if (e.type !== 'pointerup' || e.pointerType !== 'mouse') this.lookAt(); };
    const events = [['pointermove', move], ['pointerdown', move], ['pointerup', rest], ['pointercancel', rest], ['blur', rest]];
    events.forEach(([type, fn]) => addEventListener(type, fn, { passive: true }));
    document.documentElement.addEventListener('pointerleave', rest);
    this.unfollow = () => {
      events.forEach(([type, fn]) => removeEventListener(type, fn));
      document.documentElement.removeEventListener('pointerleave', rest);
    };
  }

  #lamp(x, y, r) {
    return `<g transform="translate(${x} ${y})">
      <g data-lamp><circle r="${r * 2.5}" fill="currentColor" opacity=".55" filter="url(#${this.id}-halo)"/></g>
      <circle r="${r}" fill="${mix(this.character.visor, '#FFFFFF', 0.35)}"/>
      <g data-lamp><circle r="${r}" fill="currentColor"/><circle r="${r * 0.45}" fill="#fff" opacity=".75"/></g>
      <circle cx="${-r * 0.3}" cy="${-r * 0.35}" r="${r * 0.24}" fill="#fff" opacity=".8"/>
    </g>`;
  }

  #outfitGeometry() {
    const a = this.character.head.width / 2;
    const b = this.character.head.height / 2;
    return {
      id: this.id,
      top: -b,
      width: (y) => halfWidthAt(a, b, this.n, y),
      // Line hugging the top half of the head, `gap` units away from it
      arch: (gap) =>
        'M' + superellipse(a + gap - 4, b + gap, this.n, 120).slice(60).concat([[a + gap - 4, 0]]).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L'),
      lamp: (...args) => this.#lamp(...args),
    };
  }

  #build(container) {
    const c = this.character;
    const id = this.id;
    const v = c.visorShape;
    const left = -v.width / 2;
    const top = v.y - v.height / 2;
    const a = c.antenna;
    const floor = c.head.height / 2;
    const visorRect = (extra) => `<rect x="${left}" y="${top}" width="${v.width}" height="${v.height}" rx="${v.radius}" ${extra}/>`;

    const r = c.bolt.radius;
    this.boltMarkup = `<circle r="${r}" fill="${c.metal}" stroke="${mix(c.metal, '#3A2A18', 0.3)}" stroke-width="1.5"/>
      <circle cx="-2" cy="-3" r="${r * 0.55}" fill="#fff" opacity=".35"/>`;

    container.insertAdjacentHTML('beforeend', `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}" role="img" style="display:block;width:100%;height:100%;overflow:visible">
  <defs>
    <radialGradient id="${id}-shell" cx=".36" cy=".2" r=".95">
      <stop offset="0" stop-color="${mix(c.shell, '#FFFFFF', 0.72)}"/>
      <stop offset=".5" stop-color="${c.shell}"/>
      <stop offset="1" stop-color="${mix(c.shell, '#8A5A2B', 0.34)}"/>
    </radialGradient>
    <linearGradient id="${id}-visor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${mix(c.visor, '#000000', 0.25)}"/>
      <stop offset="1" stop-color="${mix(c.visor, '#FFFFFF', 0.1)}"/>
    </linearGradient>
    <linearGradient id="${id}-gloss" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <filter id="${id}-soft" x="-30%" y="-150%" width="160%" height="400%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="${id}-halo" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="${id}-glow" filterUnits="userSpaceOnUse" x="${left - 20}" y="${top - 20}" width="${v.width + 40}" height="${v.height + 40}">
      <feGaussianBlur stdDeviation="5" result="b"/>
      <feComponentTransfer in="b" result="g"><feFuncA type="linear" slope=".75"/></feComponentTransfer>
      <feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <clipPath id="${id}-head"><path data-head/></clipPath>
    <clipPath id="${id}-glass">${visorRect('')}</clipPath>
  </defs>

  <ellipse data-part="shadow" cx="0" cy="${floor + 8}" rx="88" ry="11" fill="#2B3A42" filter="url(#${id}-soft)"/>

  <g data-part="body">
    <g data-part="outfitBack"></g>
    <g data-part="antenna">
      <path d="${a.path}" fill="none" stroke="${mix(c.metal, '#3A2A18', 0.3)}" stroke-width="${a.width + 2}" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${a.path}" fill="none" stroke="${mix(c.metal, '#FFFFFF', 0.12)}" stroke-width="${a.width - 1}" stroke-linecap="round" stroke-linejoin="round"/>
      ${this.#lamp(a.light.x, a.light.y, a.light.radius)}
    </g>
    <g data-side="-1"></g><g data-side="1"></g>
    <path data-head fill="url(#${id}-shell)" stroke="${mix(c.shell, '#8A5A2B', 0.4)}" stroke-width="1.5"/>
    <g clip-path="url(#${id}-head)">
      <ellipse cx="-34" cy="${-floor + 16}" rx="50" ry="10" fill="#fff" opacity=".55" filter="url(#${id}-halo)"/>
      <g data-part="face">
        ${visorRect(`fill="none" stroke="${mix(c.shell, '#8A5A2B', 0.45)}" stroke-width="7" opacity=".45"`)}
        ${visorRect(`fill="url(#${id}-visor)"`)}
        <g clip-path="url(#${id}-glass)">
          <path d="M${left} ${top} H${-left} V${top + 14} Q0 ${top + 34} ${left} ${top + 40} Z" fill="url(#${id}-gloss)"/>
          <g data-part="eyes" filter="url(#${id}-glow)" stroke-width="2.5" stroke-linejoin="round">
            <g><path/></g><g><path/></g>
          </g>
        </g>
      </g>
    </g>
    <g data-side="-1"></g><g data-side="1"></g>
    <g data-part="outfitFront"></g>
  </g>
  <g data-part="zzz" fill="none" stroke="${c.palette.sleepy}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
    ${'<path d="M-6 -7 H6 L-6 7 H6" opacity="0"/>'.repeat(3)}
  </g>
</svg>`);

    this.svg = container.lastElementChild;
    this.el = Object.fromEntries([...this.svg.querySelectorAll('[data-part]')].map((el) => [el.dataset.part, el]));
    this.eyes = [...this.el.eyes.children];
    const sides = [...this.svg.querySelectorAll('[data-side]')];
    this.sides = [0, 1].map((i) => ({ dir: i ? 1 : -1, behind: sides[i], before: sides[i + 2] }));
    this.setN(this.n);
  }

  #frame(dt) {
    this.time += dt;
    this.stateTime += dt;
    const still = this.reduced.matches;

    if (this.action) this.#runAction(dt, still);
    else if (!still) STATES[this.state].during?.(this, this.stateTime);

    this.#simulate(dt, still);
    this.#drawBody();
    this.#drawEyes(dt, still);
    this.#drawLight(dt, still);
    this.#drawSnooze(still);
  }

  #runAction(dt, still) {
    const action = this.action;
    action.time += dt;
    if (!still) {
      while (action.cues.length && action.cues[0][0] <= action.time) action.cues.shift()[1](this);
      action.during?.(this, action.time);
    }
    if (action.time >= action.duration) {
      this.#endAction();
      this.stateTime = 0;
      if (this.state === 'error') this.stateTime = 1; // don't repeat the entry shake
      this.#changed();
    }
  }

  #simulate(dt, still) {
    const s = this.spring;
    const rise = this.rise;

    if (still) {
      this.#rest();
      s.yaw.target = Math.round(s.yaw.target / TAU) * TAU;
      Object.values(s).forEach((spring) => spring.snap());
      s.lookX.snap(0);
      s.lookY.snap(0);
      s.lagTilt.snap(0);
      s.lagRise.snap(0);
      rise.height = rise.velocity = 0;
      return;
    }

    if (rise.height > 0 || rise.velocity > 0) {
      rise.height += rise.velocity * dt - (GRAVITY * dt * dt) / 2;
      rise.velocity -= GRAVITY * dt;
      if (rise.height <= 0) {
        s.squash.velocity = clamp(rise.velocity / 110, -5.5, 0); // land: squash, then spring back tall
        rise.height = rise.velocity = 0;
      }
    }

    const gaze = this.gaze && this.state === 'idle' && !this.action?.expression ? this.gaze : [0, 0];
    [s.lookX.target, s.lookY.target] = gaze;
    s.lagTilt.target = s.tilt.value + s.x.value * 0.5 + s.lookX.value * 3;
    s.lagRise.target = rise.height + s.squash.value * 90 - s.pitch.value * 8;
    Object.values(s).forEach((spring) => spring.step(dt));
  }

  #drawBody() {
    const s = this.spring;
    const { head, bolt } = this.character;
    const floor = head.height / 2;
    const squash = clamp(s.squash.value, -0.4, 0.22);
    const tall = 1 + squash;
    const wide = 1 / Math.sqrt(tall) ** 1.4; // roughly keeps the volume
    const x = s.x.value;
    const height = this.rise.height;

    this.el.body.setAttribute('transform',
      `translate(${x} ${floor - height}) rotate(${s.tilt.value}) scale(${wide} ${tall}) translate(0 ${-floor})`);

    const lift = clamp(height / 80, 0, 1);
    this.el.shadow.setAttribute('transform', `translate(${x * 0.9} 0) scale(${wide * (1 - lift * 0.4)} 1)`);
    this.el.shadow.setAttribute('opacity', 0.34 * (1 - lift * 0.65));

    // The head is round, so turning it only moves what is attached to it.
    const cos = Math.cos(s.yaw.value);
    const sin = Math.sin(s.yaw.value);
    const faceX = sin * (head.width / 2) * 0.95 + s.lookX.value * 5;
    this.el.face.style.display = cos > 0.02 ? '' : 'none';
    this.el.face.setAttribute('transform',
      `translate(${faceX} ${s.pitch.value * 19 + s.lookY.value * 4}) scale(${Math.max(cos, 0.02)} 1)`);

    const worn = OUTFITS[this.outfit];
    for (const { dir, behind, before } of this.sides) {
      const depth = -sin * dir;
      const inFront = depth > (worn.side ? -0.05 : 0.05);
      behind.style.display = inFront ? 'none' : '';
      before.style.display = inFront ? '' : 'none';
      const sideX = cos * dir * (head.width / 2 + (worn.side ? 5 : bolt.radius * 0.35));
      (inFront ? before : behind).setAttribute('transform', `translate(${sideX} 0) scale(${worn.side ? 1 + Math.abs(sin) * 0.6 : 1} 1)`);
    }

    const turn = worn.turns ? Math.sign(cos || 1) * Math.max(Math.abs(cos), 0.14) : 1;
    const pop = s.outfit.value;
    const wear = `translate(0 ${-floor}) scale(${turn * pop} ${pop}) translate(0 ${floor})`;
    this.el.outfitFront.setAttribute('transform', wear);
    this.el.outfitBack.setAttribute('transform', wear);

    const bend = clamp((s.lagTilt.value - s.lagTilt.target) * 1.5, -30, 30);
    const stretch = clamp(1 + (s.lagRise.value - s.lagRise.target) * -0.006, 0.72, 1.25);
    this.el.antenna.setAttribute('transform',
      `translate(0 ${-floor - this.antennaRaise}) rotate(${bend}) scale(${Math.sign(cos || 1) * Math.max(Math.abs(cos), 0.25)} ${stretch})`);
  }

  #drawEyes(dt, still) {
    const s = this.spring;
    const spec = EXPRESSIONS[this.shown];
    const t = s.face.value;

    if (!this.eyesNow || !this.eyesSettled) {
      const { eyesFrom: from, eyesTo: to } = this;
      this.eyesNow = {
        color: from.color.map((v, i) => lerp(v, to.color[i], clamp(t, 0, 1))),
        outlines: from.outlines.map((o, k) => o.map(([x, y], i) => [lerp(x, to.outlines[k][i][0], t), lerp(y, to.outlines[k][i][1], t)])),
      };
      const color = rgb(this.eyesNow.color);
      this.eyes.forEach((eye, i) => {
        eye.firstElementChild.setAttribute('d', toPath(this.eyesNow.outlines[i]));
        eye.firstElementChild.setAttribute('fill', color);
        eye.firstElementChild.setAttribute('stroke', color);
      });
    }
    this.eyesSettled = Math.abs(t - 1) < 0.001 && Math.abs(s.face.velocity) < 0.01;

    // Spinning eyes unwind to upright when the expression ends.
    if (spec.spin && !still) this.eyeSpin = (this.eyeSpin + spec.spin * dt) % 360;
    else {
      if (this.eyeSpin > 180) this.eyeSpin -= 360;
      this.eyeSpin *= Math.exp(-dt * 14);
    }

    // Blink about every two seconds.
    this.blinkIn -= dt;
    if (this.blinkIn <= -BLINK) this.blinkIn = 2 + (Math.random() - 0.5) * 0.8 - BLINK;
    const closing = this.blinkIn < 0 && spec.blink !== false ? Math.sin((-this.blinkIn / BLINK) * Math.PI) : 0;
    const open = 1 - closing * 0.92;

    const lookX = s.lookX.value * 9;
    const lookY = s.lookY.value * 7;
    this.eyes.forEach((eye, i) => {
      const side = i ? 1 : -1;
      eye.setAttribute('transform',
        `translate(${side * EYE_X + lookX} ${this.character.visorShape.y + lookY}) scale(1 ${open}) rotate(${this.eyeSpin * side})`);
    });
  }

  #drawLight(dt, still) {
    const light = this.#stateLight();
    const ease = still ? 1 : 1 - Math.exp(-dt * 12);
    this.lightColor = this.lightColor.map((v, i) => lerp(v, light.color[i], ease));
    const wave = still || !light.hz ? 1 : 0.5 + 0.5 * Math.cos(this.stateTime * light.hz * TAU);
    this.flash = Math.max(0, this.flash - dt * 1.6);
    const level = still ? 0.8 - 0.6 * Math.sin(this.flash * Math.PI) : lerp(light.min, 1, wave);
    const color = rgb(this.lightColor);
    for (const lamp of this.lamps) {
      lamp.style.color = color;
      lamp.setAttribute('opacity', level.toFixed(3));
    }
  }

  #drawSnooze(still) {
    const t = this.action?.snooze && !still ? this.action.time : null;
    [...this.el.zzz.children].forEach((z, i) => {
      const age = t === null ? -1 : t - 0.5 - i * 0.65;
      if (age < 0) return z.setAttribute('opacity', 0);
      const p = (age % 1.95) / 1.95;
      z.setAttribute('opacity', Math.sin(p * Math.PI) * clamp((this.action.duration - t) * 2, 0, 1));
      z.setAttribute('transform', `translate(${92 + p * 38 + Math.sin(p * 7) * 5} ${-96 - p * 78}) scale(${0.7 + p * 0.8})`);
    });
  }
}
