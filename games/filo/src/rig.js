// The same human skeleton and gait as the big game, for places that are not
// the big game: the ten worlds and the old pictures.
import { V } from './util.js';
import { makeFilo, FiloAnim } from './filo.js';

const nop = () => {};
export class Rig {
  constructor(foot = nop) {
    const g = this.g = { time: 0, sound: { foot }, world: {}, fx: { dust: nop }, ui: {}, cells: 5, burst: { t: 0 }, shake: nop, fighting: false, frozen: true, input: {} };
    this.m = makeFilo(); this.p = { g, m: this.m, vel: V(), pos: V(), n: V(0, 1, 0), yaw: Math.PI / 2, grounded: true, squash: 1, accel: 0, idle: 0, landT: 0, landK: 0, flip: 0, flipK: 0, flipD: 0.5, whirl: 0, slam: 0, dash: 0, lift: 0, whole: 0, throwT: 0, hurtT: 0, pose: 0, charge: 0, skid: 0, ripT: 0, maxCells: 5, surface: () => 'dirt' }; this.anim = new FiloAnim(this.p);
  }
  step(dt, sp, o) { const p = this.p; this.g.time += dt; p.accel = (sp - Math.abs(p.vel.x)) / Math.max(dt, 1e-3) * 0.4; p.vel.set(sp, o?.vy || 0, 0); if (o) Object.assign(p, o); this.anim.update(dt, sp > 0.3 ? 1 : 0); this.m.root.position.set(0, 0, 0); this.m.root.updateMatrixWorld(true); return this.m; }
}
