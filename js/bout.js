/* One bout of sumo: movement, contact and the rules. Nothing here draws. */
const Sumo = (() => {
  const FEEL = {
    size: 28, ring: 168, small: 92,            // wrestler radius, starting ring, smallest ring
    tap: .16, fill: .85, strain: .95,          // a press shorter than tap is a sidestep; then time to full charge, then time before he tires
    push: 198, power: 270, step: 290, lean: .62,          // slowest charge, extra at full charge, sidestep speed, and how far (radians) a thumb can pull the aim off the target
    drag: 2.1, glide: .95, loose: 1.550, plant: 2.700,   // polished boards: how fast he slows on his feet, charging, knocked loose, and digging in for a sidestep
    bounce: .34,                               // liveliness of a hit
    lip: 24, scramble: 520, topple: 520,       // the last strip before the edge: how hard he can scramble back, and how hard he tips once his weight is over it
    walk: 46, reach: 152, rest: .75, first: 9, every: 5, bite: 14
  };
  const turn = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

  class Bout {
    constructor() {
      this.t = 0; this.live = false; this.R = this.goal = FEEL.ring; this.next = FEEL.first; this.events = []; this.loser = null;
      // Man 0 belongs to the near end of the phone, man 1 to the far end
      this.men = [1, -1].map((s) => ({ x: 0, y: 76 * s, vx: 0, vy: 0, a: -s * Math.PI / 2, mode: 'idle', held: 0, c: 0, down: false, timer: 0, rest: 0, side: 1, lean: 0, tip: 0 }));
    }
    say(kind, more) { this.events.push({ kind, ...more }); }
    press(i) { const m = this.men[i]; m.down = true; if (this.live && m.mode === 'idle') this.wind(m); }
    // Always locked on to the other man; lean (-1 to 1) pulls the aim to one side of him
  aim(i, lean) { this.men[i].lean = Math.max(-1, Math.min(1, lean)); }
  wind(m) { m.mode = 'charge'; m.held = 0; m.c = 0; }
    release(i) {
      const m = this.men[i]; m.down = false; if (!this.live || m.mode !== 'charge') return;
      if (m.held < FEEL.tap) { m.mode = 'idle'; m.c = 0; if (m.rest <= 0) this.dodge(i); return; }
      const v = FEEL.push + FEEL.power * m.c; m.vx = m.vx * .3 + Math.cos(m.a) * v; m.vy = m.vy * .3 + Math.sin(m.a) * v;
      m.mode = 'lunge'; m.timer = .3 + .16 * m.c; this.say('lunge', { i, c: m.c }); m.was = m.c; m.c = 0;
    }
    dodge(i) {
      const m = this.men[i], o = this.men[1 - i], a = Math.atan2(o.y - m.y, o.x - m.x), nx = -Math.sin(a), ny = Math.cos(a);
      // To the side the thumb flicked, or else the roomier side of the ring
      const lean = -(m.x * nx + m.y * ny), s = Math.abs(m.lean) > .3 ? Math.sign(m.lean) : Math.abs(lean) > 6 ? Math.sign(lean) : (m.side = -m.side);
      let vx = nx * s, vy = ny * s;
      // Teetering on the edge, a tap throws his weight back towards the middle instead
      if (m.tip > .12) { const r = Math.hypot(m.x, m.y) || 1; vx = vx * .45 - m.x / r; vy = vy * .45 - m.y / r; const l = Math.hypot(vx, vy); vx /= l; vy /= l; this.say('save', { i }); }
      m.vx = m.vx * .15 + vx * FEEL.step; m.vy = m.vy * .15 + vy * FEEL.step; m.mode = 'step'; m.timer = .2; m.rest = FEEL.rest; this.say('step', { i });
    }
    go() { this.live = true; for (const m of this.men) if (m.down) this.wind(m); }
    step(dt) {
      this.t += this.live ? dt : 0;
      if (this.live && this.loser === null && this.t > this.next - 1.300 && !this.warned && this.goal > FEEL.small) { this.warned = true; this.say('warn'); }
      if (this.live && this.t > this.next && this.goal > FEEL.small) { this.goal = Math.max(FEEL.small, this.goal - FEEL.bite); this.next += FEEL.every; this.warned = false; this.say('shrink'); }
      if (this.R > this.goal) this.R = Math.max(this.goal, this.R - 26 * dt);
      this.men.forEach((m, i) => {
        const o = this.men[1 - i], away = Math.hypot(o.x - m.x, o.y - m.y), aim = Math.atan2(o.y - m.y, o.x - m.x);
        m.rest -= dt;
        // Over the edge: he keeps the speed he left with, rolls off the rim, and only slows once he is down on the baize
        if (m.mode === 'out') { m.fall += dt; const r = Math.hypot(m.x, m.y) || 1, air = Math.max(0, 1 - m.fall / .4); m.vx += m.x / r * FEEL.topple * air * dt; m.vy += m.y / r * FEEL.topple * air * dt; const k = Math.exp(-(1 + 6 * (1 - air)) * dt); m.vx *= k; m.vy *= k; m.x += m.vx * dt; m.y += m.vy * dt; return; }
        if (m.timer > 0 && (m.timer -= dt) <= 0) { m.mode = 'idle'; if (m.down && this.live) this.wind(m); }
        const swivel = m.mode === 'idle' ? 7 : m.mode === 'charge' ? 3 : m.mode === 'step' ? 5 : 0, d = turn(m.a, m.mode === 'charge' ? aim + m.lean * FEEL.lean : aim); m.a += Math.sign(d) * Math.min(Math.abs(d), swivel * dt);
        if (m.mode === 'charge') {
          m.held += dt; const c = Math.max(0, Math.min(1, (m.held - FEEL.tap) / FEEL.fill)); if (c === 1 && m.c < 1) this.say('full', { i }); m.c = c;
          if (m.held > FEEL.tap + FEEL.fill + FEEL.strain) { m.mode = 'tired'; m.timer = .9; m.c = 0; this.say('tired', { i }); }
        }
        if (this.live && m.mode === 'idle' && this.loser === null) {
// Left alone, he squares up at charging distance, drifts back to the middle and prowls sideways
          const r = Math.hypot(m.x, m.y) || 1, near = Math.min(FEEL.reach, this.goal * 1.05), off = Math.max(-1, Math.min(1, (away - near) / 30)) * (away < near ? .35 : 1), home = Math.max(0, r - near / 2 - 6) / 40;
          const wx = Math.cos(aim) * off * 1.5 - Math.sin(aim) * .45 - m.x / r * home, wy = Math.sin(aim) * off * 1.5 + Math.cos(aim) * .45 - m.y / r * home, w = Math.max(1, Math.hypot(wx, wy) / 1.7);
          m.vx += wx / w * FEEL.walk * FEEL.drag * dt; m.vy += wy / w * FEEL.walk * FEEL.drag * dt;
        }
        const k = Math.exp(-(m.mode === 'lunge' ? FEEL.glide : m.mode === 'reel' || m.mode === 'tired' ? FEEL.loose : m.mode === 'step' ? FEEL.plant : FEEL.drag) * dt); m.vx *= k; m.vy *= k; m.x += m.vx * dt; m.y += m.vy * dt;
      });
      this.contact(); this.edge(dt);
    }
    contact() {
      const [a, b] = this.men; if (a.mode === 'out' || b.mode === 'out') return;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, gap = FEEL.size * 2 - d; if (gap <= 0) return;
      const nx = dx / d, ny = dy / d; a.x -= nx * gap / 2; a.y -= ny * gap / 2; b.x += nx * gap / 2; b.y += ny * gap / 2;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rel <= 0) return;
      const heavy = (m) => m.mode === 'charge' ? 1.2 : m.mode === 'lunge' ? 1.25 + .4 * (m.was || 0) : m.mode === 'tired' ? .8 : 1, ma = heavy(a), mb = heavy(b), j = rel * (1 + (rel > 90 ? FEEL.bounce : 0)) / (1 / ma + 1 / mb);
      a.vx -= j / ma * nx; a.vy -= j / ma * ny; b.vx += j / mb * nx; b.vy += j / mb * ny;
      if (rel < 90) return;
      const la = a.mode === 'lunge', lb = b.mode === 'lunge';
      this.say('hit', { force: rel, x: a.x + nx * FEEL.size, y: a.y + ny * FEEL.size, a: Math.atan2(ny, nx), both: la && lb });
      const reel = (m) => { m.mode = 'reel'; m.c = 0; m.timer = .2 + rel / 1500; };
      if (la && lb) { reel(a); reel(b); } else { if (!la && rel > 170) reel(a); if (!lb && rel > 170) reel(b); for (const m of this.men) if (m.mode === 'lunge') { m.mode = 'recover'; m.timer = .2; } }
    }
    /* No wall at the edge. As a man's weight nears it he scrambles, less and less able to, until past the balance point he tips over.
       Everything is a push rather than a stop, so he always slides through it in one movement. */
    edge(dt) {
      this.men.forEach((m, i) => {
        if (m.mode === 'out') return; const r = Math.hypot(m.x, m.y) || 1, nx = m.x / r, ny = m.y / r, was = m.tip;
        m.tip = Math.max(0, Math.min(1, (r - this.R + FEEL.lip) / FEEL.lip)); if (!m.tip) return;
        const feet = m.mode === 'idle' || m.mode === 'step' ? 1 : m.mode === 'charge' || m.mode === 'recover' ? .7 : .25, push = m.tip * (1 - m.tip) * 4 * FEEL.scramble * feet * (m.tip < .8 ? 1 : 0) - Math.max(0, m.tip - .72) / .28 * FEEL.topple * .6;
        m.vx -= nx * push * dt; m.vy -= ny * push * dt;
        if (was < .3 && m.tip >= .3) this.say('grip', { i, x: nx * this.R, y: ny * this.R });
        if (r > this.R + 3) { m.mode = 'out'; m.fall = 0; m.c = 0; const v = m.vx * nx + m.vy * ny; if (this.loser === null) { this.loser = i; const w = this.men[1 - i]; w.down = false; if (w.mode === 'charge' || w.mode === 'tired') { w.mode = 'idle'; w.timer = 0; w.c = 0; } this.say('out', { i, x: m.x, y: m.y, speed: v }); } }
      });
    }
  }

  /* The computer: sees what a person sees, a moment late, and makes mistakes */
  class Rival {
    constructor(i, skill = .6) { this.i = i; this.skill = skill; this.wait = .3; this.seen = ''; }
    think(b, dt) {
      const m = b.men[this.i], o = b.men[1 - this.i], sk = this.skill; if (!b.live || b.loser !== null) return;
      if (this.let !== undefined && (this.let -= dt) <= 0) { this.let = undefined; if (m.down) b.release(this.i); this.wait = .15 + Math.random() * (.9 - .5 * sk); }
      if (o.mode !== this.seen) { this.seen = o.mode; if (o.mode === 'lunge' && o.was > .3 && Math.random() < .35 + .45 * sk) this.duck = .05 + Math.random() * (.2 - .13 * sk); if (o.mode === 'charge' && Math.random() < .3 * sk) this.poke = .2 + Math.random() * .3; }
      if (this.duck !== undefined && (this.duck -= dt) <= 0) { this.duck = undefined; if (m.down) { if (m.held < Sumo.FEEL.tap || m.c > .3) b.release(this.i); } else if (m.mode === 'idle') { b.press(this.i); b.release(this.i); } }
      if (this.poke !== undefined && (this.poke -= dt) <= 0) { this.poke = undefined; if (!m.down) this.start(b, .3 + Math.random() * .2); }
      // Feels himself going and throws his weight back, if he is quick enough
      if (m.tip > .3 && !this.felt) { this.felt = true; if (Math.random() < .25 + .6 * sk) this.duck = .05 + Math.random() * (.22 - .14 * sk); } if (m.tip < .1) this.felt = false;
      if (m.down && this.let === undefined) this.let = .25 + Math.random() * .7;
      if (!m.down && (this.wait -= dt) <= 0) {
        // A good one goes hard when the other man is caught off balance or has his back to the edge, and keeps something in hand when he himself is
        const back = Math.hypot(o.x, o.y) / b.R, mine = Math.hypot(m.x, m.y) / b.R, open = o.mode === 'tired' || o.mode === 'reel' || o.tip > .1;
        const wise = open ? .42 + Math.random() * .25 : back > mine + .15 ? .5 + Math.random() * .35 : .32 + Math.random() * .35;
        this.start(b, Math.random() < sk ? wise : .28 + Math.random() * .85);
      }
    }
    start(b, hold) {
      // Leads a moving man a little, and sometimes gets it wrong
      const m = b.men[this.i], o = b.men[1 - this.i], a = Math.atan2(o.y - m.y, o.x - m.x), drift = -Math.sin(a) * o.vx + Math.cos(a) * o.vy; b.aim(this.i, drift / 420 * this.skill + (Math.random() - .5) * (1 - this.skill) * 2);
      b.press(this.i); this.let = hold; this.wait = 1; }
  }
  return { Bout, Rival, FEEL };
})();
if (typeof module !== 'undefined') module.exports = Sumo;
