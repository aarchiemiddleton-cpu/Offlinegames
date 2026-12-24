/* Sumo: thumbs, stakes, bouts and sound. The physics live in bout.js. */
{
const $ = (id) => document.getElementById(id), S = Club.S, view = $('view'), g = view.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const TO_WIN = 3, TICK = 1 / 120, HOUSE = Club.HOUSE, STAKES = [0, 10, 20, 30, 40, 50, 60, 80, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 5000];
let L, open = false, bout = new Sumo.Bout(), rival = null, state = 'setup', clock = 0, since = 0, wins = [0, 0], pop = [0, 0], rounds = 0, signal = 0, paused = false;
let who = [null, null], stake = 20, table = 0, slow = 1, freeze = 0, shake = [0, 0], zoom = 0, punch = 0, bits = [], slide = null;
const thumbs = new Map(), held = [false, false], drag = [[0, 0], [0, 0]];
const show = [0, 1].map(() => ({ squash: 0, sv: 0, up: 0, spin: 0, walk: 0, pace: 0, reach: 0, ready: 0 }));
const say = (t) => { $('say').textContent = t; }, go = (s) => { state = s; since = 0; punch = 1; };
const name = (i) => who[i] === HOUSE ? 'House' : Club.get(who[i])?.name || '';

/* ---------- Sound, made on the spot ---------- */
const Sound = (() => {
  let c, noise, out;
  const wake = () => { if (!S.sound) return; try { c ||= new (window.AudioContext || window.webkitAudioContext)(); if (c.state !== 'running') c.resume(); if (!noise) { out = c.createDynamicsCompressor(); out.connect(c.destination); noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } } catch { c = null; } };
  const env = (v, len, at = 0) => { const a = c.createGain(), t = c.currentTime + at; a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0001, t + len); a.connect(out); return [a, t]; };
  const tone = (from, to, len, v, type = 'sine', at = 0) => { if (!c || !S.sound) return; const [a, t] = env(v, len, at), o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len * .8); o.connect(a); o.start(t); o.stop(t + len); };
  const hiss = (hz, q, len, v, at = 0, kind = 'bandpass') => { if (!c || !S.sound) return; const [a, t] = env(v, len, at), s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = kind; f.frequency.value = hz; f.Q.value = q; s.connect(f).connect(a); s.start(t, Math.random() * .5); s.stop(t + len); };
  return { wake,
    clap(at = 0) { tone(1250, 1150, .09, .3, 'triangle', at); tone(2320, 2200, .05, .16, 'triangle', at); hiss(2600, 2, .035, .3, at); },
    drum(v = .5, hz = 82) { tone(hz * 1.7, hz, .5, v); hiss(220, .8, .09, v * .5, 0, 'lowpass'); },
    // Flesh on top, a deep body blow underneath, then the boards taking it
    slap(p) { hiss(850 + 350 * p, .7, .08 + p * .07, .3 + p * .5); tone(150, 44, .24 + p * .3, .45 + p * .5); tone(88, 34, .4 + p * .35, p * .7, 'sine', .015); hiss(160, .9, .16 + p * .2, .3 + p * .6, .01, 'lowpass'); },
    slide() { hiss(520, .6, .24, .13); }, grip() { hiss(1700, 1.5, .1, .14); },
    chip(at = 0) { tone(3100, 3000, .07, .06, 'sine', at); tone(4650, 4500, .06, .035, 'sine', at); } };
})();

/* ---------- Fitting the phone ---------- */
function fit() {
  L = Club.frame($('sumo'), 690, 460); L.ends = [Math.max(16, L.low * .75), Math.max(16, L.top)];
  const s = Math.min(2.5, devicePixelRatio || 1) * L.k; view.width = Math.round(L.W * s); view.height = Math.round(L.H * s); L.s = s; Paint.setup(L.W, L.H, s, 12);
  $('hold').style.left = '20px'; $('hold').style.top = L.H / 2 + 186 + 'px';
}

/* ---------- Thumbs ---------- */
function press(i) { if (held[i] || (rival && i === 1)) return; held[i] = true; drag[i] = [0, 0]; Sound.wake(); if (state === 'fight') { bout.aim(i, 0); bout.press(i); } else if (state === 'set') Sound.drum(.35, 96); }
function lift(i) { if (!held[i]) return; held[i] = false; if (state === 'fight') { steer(i); bout.release(i); } drag[i] = [0, 0]; }
// The aim is locked on; sliding the thumb pulls it towards that side, whichever way round you are sitting
function steer(i) { const m = bout.men[i], o = bout.men[1 - i], a = Math.atan2(o.y - m.y, o.x - m.x), k = -Math.sin(a) * drag[i][0] + Math.cos(a) * drag[i][1], far = Math.abs(k); bout.aim(i, far < 6 ? 0 : Math.sign(k) * Math.min(1, (far - 6) / 42)); }
view.addEventListener('pointerdown', (e) => { e.preventDefault(); Sound.wake(); if (state === 'setup' || state === 'over' || paused) return; const p = L.spot(e), i = p.y > L.H / 2 || rival ? 0 : 1; if ([...thumbs.values()].some((t) => t.i === i)) return; thumbs.set(e.pointerId, { i, ...p }); try { view.setPointerCapture(e.pointerId); } catch { /* fine without */ } press(i); });
view.addEventListener('pointermove', (e) => { const t = thumbs.get(e.pointerId); if (!t) return; const p = L.spot(e), dx = p.x - t.x, dy = p.y - t.y, d = Math.hypot(dx, dy); if (d > 60) { t.x = p.x - dx / d * 60; t.y = p.y - dy / d * 60; } drag[t.i] = [p.x - t.x, p.y - t.y]; });
for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, (e) => { const t = thumbs.get(e.pointerId); if (!t) return; thumbs.delete(e.pointerId); lift(t.i); });
for (const n of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu']) document.addEventListener(n, (e) => { if (e.target === view) e.preventDefault(); }, { passive: false });
const KEY = { Space: 0, KeyL: 0, KeyA: 1 };
addEventListener('keydown', (e) => { if (!open || e.repeat || !(e.code in KEY) || paused || state === 'setup' || state === 'over') return; e.preventDefault(); press(KEY[e.code]); }); addEventListener('keyup', (e) => { if (open && e.code in KEY) lift(KEY[e.code]); });

/* ---------- Taking sides and placing the stake ---------- */
const purse = (n) => n === HOUSE ? Infinity : n === null ? 0 : Club.get(n)?.chips || 0;
const most = () => Math.floor(Math.min(purse(who[0]), purse(who[1])) / 10) * 10, rungs = () => { const m = most(); return Number.isFinite(m) && m >= 10 ? [...STAKES.filter((x) => x < m), m] : [0]; };
function setup() {
  go('setup'); rival = null; paused = false; wins = [0, 0]; slide = null; bout = new Sumo.Bout(); bits = []; Paint.sweep(); $('hold').hidden = true; $('sheet').hidden = true; $('match').hidden = false;
  const here = S.people.map((p) => p.id), old = S.sumo || {}, ok = (n) => n === HOUSE || !!Club.get(n);
  who[0] = ok(who[0]) && who[0] !== HOUSE ? who[0] : ok(old.near) && old.near !== HOUSE ? old.near : here[0] ?? null; who[1] = ok(who[1]) ? who[1] : ok(old.far) ? old.far : here.find((i) => i !== who[0]) ?? HOUSE; if (who[1] === who[0]) who[1] = here.find((i) => i !== who[0]) ?? HOUSE;
  if (old.stake !== undefined) stake = old.stake; choose();
}
// Picking someone who is already at the other end swaps the two over
function pick(side, i) { const was = who[side]; who[side] = i; if (who[1 - side] === i) who[1 - side] = side ? (was === HOUSE ? null : was) : (was ?? HOUSE); choose(); }
function choose() {
  const hues = Club.hues(who);
  [0, 1].forEach((side) => { const list = S.people.map((p) => Club.token(p.id, { chosen: who[side] === p.id, hue: who[side] === p.id ? hues[side] : undefined, tap: () => pick(side, p.id) }));
    if (side) list.unshift(Club.token(HOUSE, { chosen: who[1] === HOUSE, tap: () => { who[1] = HOUSE; choose(); } }));
    list.push(Club.token(null, { tap: () => Club.account(null, (v, id) => { if (v === 'kept') { who[side] = id; if (who[1 - side] === id) who[1 - side] = null; } }) })); Club.fill($(side ? 'farRow' : 'nearRow'), list); });
  const l = rungs(); stake = l.filter((x) => x <= stake).pop() ?? 0; const n = l.indexOf(stake), ready = who[0] !== null && who[1] !== null;
  $('stakeNow').textContent = stake || 'Just for fun'; $('stakeNow').className = stake ? '' : 'words'; $('stakeNote').textContent = stake ? `Winner takes ${stake * 2}` : ready && most() < 10 ? 'Someone needs to buy in first' : 'No chips change hands';
  $('stakeLess').disabled = n <= 0; $('stakeMore').disabled = n >= l.length - 1; $('fight').disabled = !ready; Paint.sides(...Club.hues([who[0] ?? 0, who[1] ?? HOUSE]));
}
$('stakeLess').onclick = () => { const l = rungs(); stake = l[Math.max(0, l.indexOf(stake) - 1)]; Sound.wake(); Sound.chip(); choose(); };
$('stakeMore').onclick = () => { const l = rungs(); stake = l[Math.min(l.length - 1, l.indexOf(stake) + 1)]; Sound.wake(); Sound.chip(); choose(); };
$('fight').onclick = () => start(stake); $('sumoExit').onclick = () => Club.open('room');

function start(bet) {
  Sound.wake(); table = bet; const people = who.filter((n) => n !== HOUSE); if (bet) { people.forEach((n) => { Club.get(n).chips -= bet; }); S.pot = { who: people, stake: bet }; Sound.chip(); Sound.chip(.08); }
  S.sumo = { near: who[0], far: who[1], stake: bet }; Club.save(); rival = who[1] === HOUSE ? new Sumo.Rival(1, .6) : null; Paint.sides(...Club.hues(who)); wins = [0, 0]; rounds = 0; paused = false; slide = null; $('match').hidden = true; $('sheet').hidden = true; $('hold').hidden = false; ready(); Club.awake();
}
// Pay out once, and only once: the pot is cleared as it is paid
function payOut(winner) { if (!S.pot) return; const { who: people, stake: bet } = S.pot; if (winner === null) people.forEach((n) => { const p = Club.get(n); if (p) p.chips += bet; }); else if (winner !== HOUSE && Club.get(winner)) Club.get(winner).chips += bet * 2; S.pot = null; Club.save(); }
function ready() { bout = new Sumo.Bout(); if (rival) rival = new Sumo.Rival(1, .55 + .13 * wins[0]); Paint.sweep(); bits = []; slow = 1; zoom = 0; show.forEach((v) => Object.assign(v, { squash: 0, sv: 0, up: 0, spin: 0, reach: 0, ready: 0 })); signal = .7 + Math.random() * 1.100; go('set'); }
function sheet(title, line, actions) { $('sheetTitle').textContent = title; $('sheetLine').textContent = line; const box = $('sheetDo'); box.replaceChildren(); for (const [label, look, act] of actions) { const b = document.createElement('button'); b.type = 'button'; b.className = look; b.textContent = label; b.onclick = act; box.append(b); } $('sheet').hidden = false; $('hold').hidden = true; }
function finish() {
  const w = wins[0] > wins[1] ? 0 : 1; payOut(who[w]); go('over'); slide = table ? { w, t: 0 } : null; if (table) for (let i = 0; i < 5; i++) Sound.chip(.15 + i * .07);
  const again = most() >= table, twice = table && most() >= table * 2, won = table ? (who[w] === HOUSE ? `${name(0)} loses ${table} chips` : `Wins ${table} chips, and now has ${Club.get(who[w]).chips}`) : `${wins[w]} bouts to ${wins[1 - w]}`;
  say(`${name(w)} wins the match`); setTimeout(() => { if (state === 'over' && open) sheet(`${name(w)} wins`, won, [again && [table ? `Rematch for ${table}` : 'Rematch', 'brass', () => start(table)], twice && [`Double the stake to ${table * 2}`, 'line', () => start(table * 2)], [again ? 'Change players or stake' : 'New match', again ? 'line' : 'brass', setup], ['Back to the club', 'plain', () => Club.open('room')]].filter(Boolean)); }, 1100);
}
const pause = () => { if (!open || !['set', 'fight', 'fall'].includes(state) || paused) return; paused = true; thumbs.clear(); held.fill(false); bout.men.forEach((m) => { m.down = false; if (m.mode === 'charge') { m.mode = 'idle'; m.c = 0; } }); sheet('Paused', `${name(0)} ${wins[0]}, ${name(1)} ${wins[1]}`, [['Carry on', 'brass', () => { paused = false; $('sheet').hidden = true; $('hold').hidden = false; }], [table ? 'Call it off and return the stakes' : 'End the match', 'line', () => { payOut(null); setup(); }]]); };
$('hold').onclick = pause; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ---------- Bouts ---------- */
const puff = (x, y, n, power, color = 'rgba(240,206,160,.8)') => { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = power * (.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: .3 + Math.random() * .4, size: 4 + Math.random() * 7, color }); } };
function hear(e) {
  const m = e.i === undefined ? null : bout.men[e.i], v = m && show[e.i];
  if (e.kind === 'lunge') { Sound.slide(); v.sv += 4 + 4 * e.c; puff(m.x - Math.cos(m.a) * 22, m.y - Math.sin(m.a) * 22, 3 + e.c * 8, 60 + 90 * e.c); }
  if (e.kind === 'step') { Sound.grip(); v.up = .7; puff(m.x, m.y, 3, 50); }
  if (e.kind === 'save') { Sound.slide(); v.sv += 5; puff(m.x, m.y, 7, 90, '#e2c070'); }
  if (e.kind === 'full') Sound.clap();
  if (e.kind === 'tired') v.sv -= 5;
  if (e.kind === 'grip') { Sound.grip(); puff(e.x, e.y, 3, 50, '#e2c070'); }
  if (e.kind === 'warn') Sound.drum(.45, 70);
  if (e.kind === 'shrink') { Sound.drum(.8, 52); kick(Math.random() * 6.3, 4); }
  if (e.kind === 'hit') {
    const p = Math.min(1, e.force / 560); Sound.slap(p); kick(e.a, 3 + p * 19); if (p > .2) freeze = .035 + p * p * .15; zoom = Math.max(zoom, p * .055);
    if (p > .3) bits.push({ clash: true, x: e.x, y: e.y, a: Math.random() * 7, t: 0, life: .2 + p * .14, size: 20 + p * 46, seed: Math.random() * 99 }); puff(e.x, e.y, 2 + p * 13, 60 + p * 230); show.forEach((s) => { s.sv -= 4 + p * 13; }); if (p > .75 && !calm.matches) slow = .35;
    if (p > .35) try { navigator.vibrate?.(20 + p * 45); } catch { /* no buzz on iPhone */ }
  }
  if (e.kind === 'out') { slow = calm.matches ? 1 : .26; wins[1 - e.i]++; pop[1 - e.i] = 1; rounds++; go('fall'); say(`${name(1 - e.i)} wins the bout. ${wins[0]} to ${wins[1]}`); }
}
const kick = (a, n) => { if (!calm.matches) shake = [Math.cos(a) * n, Math.sin(a) * n]; };
function advance(dt) {
  since += dt;
  if (state === 'set') {
    const both = held[0] && (held[1] || !!rival); [0, 1].forEach((i) => { show[i].ready += (((held[i] || (rival && i)) ? .6 : 0) - show[i].ready) * Math.min(1, dt * 14); });
    if (both) { signal -= dt; if (signal <= 0) { go('fight'); show.forEach((v) => { v.ready = 0; }); held.forEach((h, i) => { if (h) bout.press(i); }); bout.go(); Sound.clap(); Sound.clap(.09); } } else signal = Math.max(signal, .6);
  }
  if (state === 'fight') { held.forEach((h, i) => { if (h) steer(i); }); rival?.think(bout, dt); slow = Math.min(1, slow + dt * 6); }
  if (state === 'fight' || state === 'fall') { bout.step(dt); bout.events.splice(0).forEach(hear); }
  if (state === 'fall') {
    slow = Math.min(1, slow + dt * 1.600); const m = bout.men[bout.loser]; if (m.fall > .4 && !m.thud) { m.thud = true; show[bout.loser].sv -= 9; Sound.slap(.9); kick(Math.atan2(m.y, m.x), 14); puff(m.x, m.y, 12, 120, 'rgba(120,190,150,.55)'); }
    if (since > 1.5) { if (Math.max(...wins) >= TO_WIN) finish(); else ready(); }
  }
}
function dress(dt) { // movement that is only for show
  clock += dt; if (slide) slide.t += dt;
  bout.men.forEach((m, i) => { const v = show[i], sp = Math.hypot(m.vx, m.vy); v.sv += (-v.squash * 210 - v.sv * 12) * dt; v.squash = Math.max(-.32, Math.min(.3, v.squash + v.sv * dt)); v.up *= Math.exp(-7 * dt); v.pace += (Math.min(1, sp / 40) - v.pace) * Math.min(1, dt * 10); v.walk += dt * (4 + sp * .1); v.reach += ((m.mode === 'lunge' ? 1 : m.mode === 'recover' ? .5 : 0) - v.reach) * Math.min(1, dt * 22); if (m.mode === 'out') v.spin += dt * 4 * (i ? 1 : -1) * Math.max(0, 1 - m.fall); else { const sway = m.mode === 'reel' ? Math.sin(clock * 24) * .2 : m.tip > .25 ? Math.sin(clock * 15) * .28 * m.tip : 0; v.spin += (sway - v.spin) * Math.min(1, dt * 22); } if (state === 'fight' && m.mode !== 'out' && sp > 90) Paint.scuff(m, sp > 170); });
  for (const p of bits) { p.t += dt; if (!p.clash) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-4 * dt); p.vy *= Math.exp(-4 * dt); } } bits = bits.filter((p) => p.t < p.life);
}
const settle = (dt) => { const k = Math.exp(-11 * dt); shake = [shake[0] * k, shake[1] * k]; zoom *= Math.exp(-7 * dt); punch = Math.max(0, punch - dt * 5); pop = pop.map((x) => Math.max(0, x - dt * 2.500)); };
function draw() {
  const { W, H, s } = L, men = bout.men, w = Math.cos(clock * 62), idle = state === 'setup'; g.setTransform(s, 0, 0, s, 0, 0); Paint.floor(g);
  g.save(); g.translate(W / 2 + shake[0] * w, H / 2 + shake[1] * w); g.scale(1 + zoom, 1 + zoom); Paint.ring(g, bout.R, bout.warned, clock);
  const fallen = (m) => m.mode === 'out' && m.fall > .12; men.forEach((m, i) => { if (!fallen(m) && state === 'fight') Paint.gauge(g, m, men[1 - i], i, clock); }); bits.forEach((p) => !p.clash && Paint.dust(g, p)); men.forEach((m, i) => Paint.man(g, m, i, show[i], clock)); bits.forEach((p) => p.clash && Paint.clash(g, p)); g.restore(); if (idle) return;
  const tall = table ? Math.min(6, 1 + Math.floor(Math.log2(table / 10))) : 0;
  for (const i of [0, 1]) {
    const cpu = !!rival && i === 1, won = bout.loser === null ? 0 : bout.loser === i ? -1 : 1; let big = '', small = '';
    if (!paused && !cpu) {
      if (state === 'set') { const on = held[i]; big = on ? (held[1 - i] || rival ? 'Wait for it' : 'Ready') : 'Thumb down'; if (!on && rounds < 3) small = ['Hold to charge, let go to hit', 'Slide your thumb to aim', 'Tap to sidestep, flick to pick a side'][rounds]; }
      if (state === 'fight' && since < .7) big = 'Go!'; if (state === 'fight' && men[i].mode === 'tired') big = 'Held too long!'; if (state === 'fight' && men[i].tip > .3 && men[i].mode === 'idle' && men[i].rest <= 0) big = 'Tap to get back!'; if (state === 'fall' && since > .25) big = won > 0 ? 'Your bout!' : 'You’re out';
    }
    Paint.end(g, i, { down: held[i] || (cpu && men[1].down), drag: held[i] ? drag[i] : null, wins: wins[i], pop: pop[i], low: L.ends[i], cpu, name: name(i), big, small, punch, stake: slide ? (slide.w === i ? table * 2 : 0) : table, tall });
  }
  if (slide) { // the loser's chips cross to the winner
    const at = (i) => [i ? W / 2 + 116 : W / 2 - 116, i ? L.ends[1] + 80 : H - L.ends[0] - 80], a = at(1 - slide.w), b = at(slide.w), img = Paint.chipOf(1 - slide.w); for (let i = 0; i < tall; i++) { const k = Math.max(0, Math.min(1, (slide.t - .1 - i * .06) / .75)), e = k * k * (3 - 2 * k); Paint.stack(g, img, a[0] + (b[0] + (slide.w ? -34 : 34) - a[0]) * e, a[1] + (b[1] - a[1]) * e - i * 3, 1); }
  }
}
let last = 0, spare = 0;
function frame(now) {
  if (!open) return; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (!paused) { if (freeze > 0) freeze -= dt; else { spare += dt * slow; while (spare >= TICK) { spare -= TICK; advance(TICK); if (freeze > 0) { spare = 0; break; } } dress(dt * slow); } settle(dt); }
  draw(); requestAnimationFrame(frame);
}
Club.rooms.sumo = {
  open() { open = true; fit(); setup(); last = performance.now(); requestAnimationFrame(frame); }, close() { open = false; thumbs.clear(); held.fill(false); payOut(null); },
  fit() { fit(); }, change() { if (state === 'setup') { for (const i of [0, 1]) if (who[i] !== HOUSE && !Club.get(who[i])) who[i] = i ? HOUSE : null; choose(); } }, idle: () => state === 'setup' || state === 'over',
  test: { get state() { return state; }, get bout() { return bout; }, get wins() { return wins; }, set wins(x) { wins = x; }, press, lift, drag }
};
}
