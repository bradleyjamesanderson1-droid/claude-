// Damped spring. Call step(dt) once per animation frame (dt in seconds).
export class Spring {
  constructor({ value = 0, stiffness = 170, damping = 18, mass = 1 } = {}) {
    Object.assign(this, { value, target: value, velocity: 0, stiffness, damping, mass });
  }

  step(dt) {
    // Small fixed sub-steps keep stiff springs stable at any frame rate.
    const steps = Math.max(1, Math.ceil(dt * 240));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const force = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
      this.velocity += (force / this.mass) * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }

  snap(value = this.target) {
    this.value = this.target = value;
    this.velocity = 0;
  }
}

// requestAnimationFrame loop. Returns a stop function. dt is capped so that a
// background tab resumes smoothly instead of jumping.
export function loop(fn) {
  let last = performance.now();
  let id = requestAnimationFrame(function frame(now) {
    const dt = Math.min(Math.max((now - last) / 1000, 0), 1 / 20);
    last = now;
    id = requestAnimationFrame(frame);
    fn(dt);
  });
  return () => cancelAnimationFrame(id);
}
