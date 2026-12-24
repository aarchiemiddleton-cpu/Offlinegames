/* The table: seating, betting, movement and sound. Rules live in blackjack.js. */
{
const $ = (id) => document.getElementById(id), stage = $('stage'), things = $('things');
const START = Club.START, LEAST = Club.LEAST, // Where people sit for each number of players, in the order they are dealt: L and R are the long sides, B and T the near and far ends
  PLACES = { 1: ['B'], 2: ['B', 'T'], 3: ['R', 'B', 'L'], 4: ['R1', 'R2', 'L2', 'L1'], 5: ['R1', 'R2', 'B', 'L2', 'L1'] };
let seats = [], hue = [];                                                // the people at this table, and their chip colours
const LADDER = [10, 20, 30, 40, 50, 60, 80, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 5000];
const { total } = Blackjack, still = matchMedia('(prefers-reduced-motion: reduce)');
let speed = 1, phase = 'bets', round = null, shoe = new Cards.Shoe(6), active = null, L = null, busy = false, epoch = 0;
const S = Club.S;                                                       // seats, chips and sound, shared by every game
const live = [0, 1, 2, 3, 4].map(() => ({ stacks: [], note: '', count: null }));   // what is on screen for each seat
const dealt = new Map();                                                 // hand -> its card pieces
const wait = (ms) => new Promise((r) => setTimeout(r, (still.matches ? Math.min(ms, 350) : ms) / speed));
const save = () => { if (phase === 'bets') Club.save(); };
const say = (t) => { $('say').textContent = t; };

/* ---------- Moving pieces ---------- */
class Piece {
  constructor(el, at) { this.el = el; this.x = at.x; this.y = at.y; this.r = at.r || 0; this.s = at.s || 1; el.style.transform = this.css(this); things.append(el); }
  css(p) { return `translate(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px) rotate(${p.r.toFixed(2)}deg) scale(${p.s.toFixed(3)})`; }
  now() {
    if (!this.anim || this.anim.playState === 'finished') return { x: this.x, y: this.y, r: this.r, s: this.s };
    const m = new DOMMatrix(getComputedStyle(this.el).transform);
    return { x: m.e, y: m.f, r: Math.atan2(m.b, m.a) * 180 / Math.PI, s: Math.hypot(m.a, m.b) };
  }
  // lift = how far it rises off the felt mid-flight, spin = extra turn on the way, bow = sideways curve
  to(t, { dur = 750, delay = 0, lift = 0, spin = 0, bow = 0, ease = 'cubic-bezier(.3,.05,.15,1)' } = {}) {
    const a = this.now(), b = { x: t.x, y: t.y, s: t.s ?? this.s, r: t.r ?? this.r };
    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.r - b.r) + Math.abs(a.s - b.s) * 50 < .2) return;
    const turn = ((b.r - a.r + 540) % 360 + 360) % 360 - 180; a.r = b.r - turn - spin;
    Object.assign(this, b); this.el.style.transform = this.css(b); this.anim?.cancel();
    if (still.matches) return;
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d, keys = [];
    for (let i = 0; i <= 10; i++) { const p = i / 10, arc = 4 * p * (1 - p); keys.push({ transform: this.css({ x: a.x + (b.x - a.x) * p + nx * bow * arc, y: a.y + (b.y - a.y) * p + ny * bow * arc, r: a.r + (b.r - a.r) * p, s: (a.s + (b.s - a.s) * p) * (1 + lift * arc) }) }); }
    const o = { duration: dur / speed, delay: delay / speed, easing: ease, fill: 'backwards' };
    this.anim = this.el.animate(keys, o);
    if (lift && this.shade) this.shade.animate([{ opacity: 0 }, { opacity: .9, offset: .35 }, { opacity: 0 }], o);
  }
  gone(ms = 0) { setTimeout(() => this.el.remove(), ms / speed); }
}
class CardPiece extends Piece {
  constructor(card, at, four) {
    const el = document.createElement('div'); el.className = 'card'; el.innerHTML = '<div class="sh"></div><div class="flip"></div>';
    const f = Art.face(card, four), b = Art.back(); f.className = 'front'; b.className = 'back'; el.lastChild.append(f, b);
    super(el, at); this.card = card; this.shade = el.firstChild; this.flip = el.lastChild; this.up = false; this.seen = false; this.tilt = (Math.random() - .5) * 2.4;
    this.flip.style.transform = 'perspective(600px) rotateY(180deg)';
  }
  turn(up, delay = 0, dur = 520) {
    if (up === this.up) return; this.up = up; const a = up ? 180 : 0, b = up ? 0 : 180, f = (y, z) => ({ transform: `perspective(600px) translateZ(${z}px) rotateY(${y}deg)` });
    this.flip.style.transform = `perspective(600px) rotateY(${b}deg)`;
    if (!still.matches) this.flip.animate([f(a, 0), f((a + b) / 2, 70), f(b, 0)], { duration: dur / speed, delay: delay / speed, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'backwards' });
  }
}
const z = { n: 10 }, raise = (p) => { p.el.style.zIndex = ++z.n; };

/* ---------- Sound, made on the spot so nothing needs downloading ---------- */
const Sound = (() => {
  let ctx, hiss;
  const on = () => { if (!S.sound) return null; try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch { return null; } return ctx; };
  function card(late = 0) {
    const c = on(); if (!c) return;
    if (!hiss) { hiss = c.createBuffer(1, c.sampleRate * .2, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t = c.currentTime + late / 1000, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = hiss; f.type = 'bandpass'; f.Q.value = .8;
    f.frequency.setValueAtTime(1500 + Math.random() * 500, t); f.frequency.exponentialRampToValueAtTime(4200, t + .1);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .025); g.gain.exponentialRampToValueAtTime(.0001, t + .15); n.connect(f).connect(g).connect(c.destination); n.start(t); n.stop(t + .18);
  }
  function chip(late = 0) {
    const c = on(); if (!c) return;
    [[3100, .05], [4650, .03], [6900, .015]].forEach(([hz, v], i) => { const t = c.currentTime + late / 1000 + i * .004, o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz * (.97 + Math.random() * .06); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .07); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .08); });
  }
  return { on, card, chip };
})();

/* ---------- Where everything goes ---------- */
function measure() {
  // A phone lying flat can think it has been turned, so the table stays fixed to the phone rather than following
  const n = seats.length || 1, flip = innerWidth > innerHeight && innerHeight < 520, angle = screen.orientation?.angle ?? window.orientation ?? 90, quarter = flip ? (angle === 90 ? -90 : 90) : 0;
  const vw = flip ? innerHeight : innerWidth, vh = flip ? innerWidth : innerHeight, k = Math.min(vw / 390, vh / 780), H = vh / k, W = Math.min(vw / k, 460), safe = getComputedStyle($('safe'));
  const top = parseFloat(flip ? safe.paddingLeft : safe.paddingTop) / k || 0, low = Math.min(34, parseFloat(flip ? safe.paddingRight : safe.paddingBottom)) / k || 0, rail = 12;
  const dy = Math.max(top + 4, 26), x0 = rail + 6, end = H - Math.max(x0, low * .75), far = Math.max(x0, top), z = n < 3 ? 1.2 : 1;
  // With one or two playing there is room for bigger cards; z is how much bigger
  L = { W, H, k, n, z, rail, dy, end, far, x0, thin: 112 * z, deep: 218 * z, gap: 8, seen: [innerWidth, innerHeight, screen.orientation?.angle].join() };
  if (n === 2) { // a player at each end, with the dealer between them
    const mid = (far + end) / 2; Object.assign(L, { dealer: { x: W / 2 - 2, y: mid, s: .98 }, shoe: { x: W - x0 - 41, y: mid }, menu: [x0 + 3, mid - 22], medal: [W / 2, mid + 153], off: { x: -90, y: mid }, bank: { x: -40, y: mid } });
  } else {
    const s = n === 1 ? 1.12 : .92, cy = dy + (n === 1 ? 57 : 48), foot = dy + (n === 1 ? 126 : 106); L.y0 = foot; L.side = end - (n === 4 ? 0 : L.thin + L.gap) - L.y0;
    Object.assign(L, { dealer: { x: W / 2 - 2, y: cy, s }, shoe: { x: W - x0 - 41, y: dy + 48 }, menu: [x0 + 3, dy - 2], medal: [W / 2, L.y0 + L.side / 2], off: { x: W / 2, y: -90 }, bank: { x: W / 2, y: cy - 60 } });
  }
  stage.style.cssText = `width:${W}px;height:${H}px;transform:${quarter === -90 ? `translate(0,${innerHeight}px) rotate(-90deg)` : quarter ? `translate(${innerWidth}px,0) rotate(90deg)` : ''} translateX(${(vw - W * k) / 2}px) scale(${k})`;
}
function rects() {
  const { W, y0, end, far, x0, thin, deep, gap, n } = L, at = PLACES[n], d = (p) => at.indexOf(p) === active && active !== null ? deep : thin, hb = d('B'), foot = at.includes('B') ? end - hb - gap : end, side = foot - y0, len = 300;
  const across = (p, y, h, r) => ({ x: x0, y, w: W - 2 * x0, h, r }), down = (p, y, h) => p[0] === 'L' ? { x: x0, y, w: d(p), h, r: 90 } : { x: W - x0 - d(p), y, w: d(p), h, r: -90 };
  return at.map((p) => {
    if (p === 'B') return across(p, end - hb, hb, 0); if (p === 'T') return across(p, far, d('T'), 180);
    if (p.length === 1) { const h = Math.min(side, 400); return down(p, y0 + (side - h) / 2, h); }   // a long side to himself
    const half = (side - gap) / 2, up = p[1] === '1', twin = p[0] + (up ? '2' : '1'), mine = d(p) === deep, his = d(twin) === deep, h = mine ? Math.max(len, half) : his ? side - gap - Math.max(len, half) : half; return down(p, up ? y0 : foot - h, h);
  });
}
// A point given in a player's own view, turned into table coordinates
const local = (b, u, v) => { const a = b.r * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return { x: b.x + b.w / 2 + u * c - v * s, y: b.y + b.h / 2 + u * s + v * c, r: b.r }; };
const span = (b) => b.r % 180 ? b.h : b.w, high = (b) => b.r % 180 ? b.w : b.h;

let boxes = null;
function layout(o = {}) {
  boxes = rects();
  boxes.forEach((b, i) => {
    const el = seatEls[i], z = L.z, len = span(b) / z, deep = high(b) / z;
    Object.assign(el.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
    Object.assign(el.querySelector('.in').style, { width: len + 'px', height: deep + 'px', transform: `translate(-50%,-50%) rotate(${b.r}deg) scale(${z})` });
    const hands = round ? round.of(i) : [], on = i === active, spots = [];
    let text = 0, stacks = [];
    if (!round) stacks = [{ u: -30, v: 18, s: 1.4 }];
    else if (on) {
      const cur = Math.max(0, hands.indexOf(round.current)), two = hands.length > 1, room = len - 32 - 74 - (two ? 78 : 0);
      hands.forEach((h, n) => {
        const main = n === cur || !two, s = main ? 1 : .56, step = main ? Math.min(h.cards.length < 3 ? 77 : 40, (room - 72) / Math.max(1, h.cards.length - 1)) : Math.min(13, 34 / Math.max(1, h.cards.length - 1));
        const from = main ? -len / 2 + 16 + 36 : len / 2 - 17 - 74 - 68 + 20;
        h.cards.forEach((c, j) => spots.push([h, j, from + j * step, -14, s]));
        stacks.push({ u: len / 2 - 34 - String((round.current || h).bet).length * 8.5 - 25 * n, v: -deep / 2 + 26, s: .72 });
      });
    } else {
      const two = hands.length > 1, s = two ? .47 : .78, cw = 72 * s, room = len - 12 - 58 - 10;
      const step = (n) => Math.min(two ? 17 : n > 2 ? 24 : 34, (room - cw) / Math.max(1, n - 1)), wide = Math.max(cw, ...hands.map((h) => cw + step(Math.max(2, h.cards.length)) * (Math.max(2, h.cards.length) - 1)));
      const from = -(wide + 10 + 62) / 2; text = from + wide + 10;
      hands.forEach((h, n) => { h.cards.forEach((c, j) => spots.push([h, j, from + cw / 2 + j * step(Math.max(2, h.cards.length)), two ? (n ? 26 : -26) : 0, s])); });
      if (!two) stacks = [{ u: text + 10, v: 28, s: .62 }];
    }
    el.querySelector('.small div').style.transform = `translateX(${text}px)`;
    for (const [h, j, u, v, s] of spots) { const p = dealt.get(h)?.[j]; if (!p) continue; const t = local(b, u * z, v * z); t.s = s * z; t.r += p.tilt; p.home = t; if (!p.flying) p.to(t, o); }
    live[i].at = stacks; stacksTo(i, o);
  });
  const [mx, my] = L.medal; for (const e of [$('medal'), $('hint')]) { e.style.left = mx + 'px'; e.style.top = my + 'px'; }
  $('menu').style.cssText = `left:${L.menu[0]}px;top:${L.menu[1]}px`; const two = L.n === 2, { x, y } = L.dealer;
  $('house').className = $('house').className.replace(/ ?mid/, '') + (two ? ' mid' : ''); $('house').style.cssText = two ? `left:${x - 70}px;top:${y + 54}px` : `left:${L.x0 + 5}px;top:${L.dy + 46}px`; $('house2').style.cssText = `left:${x - 70}px;top:${y - 78}px`;
  dealerSpots(o); lamp();
}
function dealerSpots(o) {
  const ps = dealt.get('dealer') || [], n = Math.max(2, ps.length), { s } = L.dealer, room = L.n === 1 ? 190 : 162, step = Math.min(77 * s, (room - 72 * s) / (n - 1)) , from = L.dealer.x - step * (n - 1) / 2 - (n > 2 ? 3 : 0);
  ps.forEach((p, j) => { p.home = { x: from + j * step, y: L.dealer.y, r: p.tilt, s }; if (!p.flying) p.to(p.home, o); });
}
function lamp(at) {
  let p = L.medal, wide = 1.6;
  if (at === 'dealer') { p = [L.dealer.x, L.dealer.y]; wide = 1.1; } else if (active !== null) { const b = boxes[active]; p = [b.x + b.w / 2, b.y + b.h / 2]; wide = 1; }
  $('lamp').style.transform = `translate(${p[0]}px,${p[1]}px) scale(${wide})`;
}

/* ---------- Chips ---------- */
const tall = (bet) => bet ? Math.min(6, 1 + Math.floor(Math.log2(bet / 10))) : 0;
function newChip(i, at) { const el = document.createElement('div'); el.className = 'chip3'; el.append(Art.chip(hue[i])); const p = new Piece(el, at); p.j = [(Math.random() - .5) * 1.6, Math.random() * 60]; return p; }
function stacksTo(i, o = {}) {
  const b = boxes[i], seat = seats[i], me = live[i];
  const bets = me.paid ? null : round ? round.of(i).map((h) => h.bet) : seat && seat.chips >= LEAST ? [seat.bet] : [];
  if (!bets) return;
  const spots = me.at.length ? me.at : null;
  while (me.stacks.length > bets.length) me.stacks.pop().forEach((c) => { c.to(edge(b), { dur: 450 }); c.gone(430); });
  bets.forEach((bet, n) => {
    const st = me.stacks[n] ||= [], want = tall(bet), at = spots?.[Math.min(n, spots.length - 1)];
    st.forEach((c) => { c.el.style.visibility = at ? '' : 'hidden'; });
    if (!at) return;
    while (st.length > want) { const c = st.pop(); c.to(edge(b), { dur: 420 }); c.gone(400); }
    while (st.length < want) { const c = newChip(i, { ...edge(b), s: at.s }); raise(c); c.fresh = true; st.push(c); }
    st.forEach((c, j) => { const t = local(b, (at.u + c.j[0] * at.s) * L.z, (at.v - j * (at.s > 1 ? 3.4 : 1.8) * at.s) * L.z); c.to({ ...t, r: b.r + c.j[1], s: at.s * L.z }, c.fresh ? { dur: 520, delay: j * 45, lift: .15 } : o); if (c.fresh) Sound.chip(330 + j * 45); c.fresh = false; });
  });
}
const edge = (b) => local(b, 0, high(b) / 2 + 24);

/* ---------- Seats ---------- */
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const seatEls = live.map((_, i) => {
  const el = document.createElement('section'); el.className = 'seat';
  el.innerHTML = `<i></i><div class="in">
    <div class="view bet"><button class="who" type="button"><span></span><small></small></button><button class="step" type="button" data-d="-1">${icon('M5 12h14')}</button><output></output><button class="step" type="button" data-d="1">${icon('M12 5v14M5 12h14')}</button><button class="broke line" type="button" hidden>Buy in for 500</button></div>
    <div class="view small"><div><span></span><b></b><em></em></div></div>
    <div class="view big"><header><span></span><small></small></header><div class="sum"></div><nav><button class="brass" type="button" data-a="hit">Hit</button><button class="brass" type="button" data-a="stand">Stand</button><button class="line" type="button" data-a="double">Double</button><button class="line" type="button" data-a="split">Split</button></nav></div>
  </div>`;
  $('seats').append(el);
  el.querySelector('.who').onclick = () => phase === 'bets' && Club.account(seats[i].id);
  el.querySelector('.broke').onclick = () => { seats[i].chips = START; seats[i].bet = 20; refresh(); save(); };
  el.querySelectorAll('.step').forEach((b) => { b.onclick = () => bet(i, +b.dataset.d); });
  el.querySelectorAll('nav button').forEach((b) => { b.onclick = () => act(i, b.dataset.a); });
  return el;
});
function rungs(chips) { const most = Math.floor(chips / 10) * 10, l = LADDER.filter((x) => x < most); return most >= LEAST ? [0, ...l, most] : [0]; }
function bet(i, d) {
  if (phase !== 'bets') return; const s = seats[i], l = rungs(s.chips); let n = l.findIndex((x) => x >= s.bet); if (n < 0) n = l.length - 1;
  s.bet = l[Math.max(0, Math.min(l.length - 1, n + d))]; if (d < 0) Sound.chip(); refresh(); stacksTo(i); save();
}
function text(i) {
  const s = seats[i], el = seatEls[i], q = (c) => el.querySelector(c), hands = round ? round.of(i) : [], on = i === active, me = live[i];
  el.style.display = s ? '' : 'none'; if (!s) return;
  el.className = 'seat' + (on ? ' on' : '') + (!s ? ' free' : '') + (round || phase !== 'bets' ? ' idle' : '') + (me.look ? ' ' + me.look : '');
  const show = !s ? (phase === 'bets' ? 'free' : '') : !round ? 'bet' : on ? 'big' : 'small';
  el.querySelectorAll('.view').forEach((v) => { const is = show && v.classList.contains(show); v.classList.toggle('show', !!is); v.inert = !is; });
  if (!s) return;
  const shown = (me.count ?? s.chips);
  if (show === 'bet') {
    q('.bet .who span').textContent = s.name; q('.bet .who small').textContent = shown + ' chips';
    const broke = s.chips < LEAST, l = rungs(s.chips); q('.bet .broke').hidden = !broke; q('.bet output').hidden = broke; el.querySelectorAll('.step').forEach((b) => { b.hidden = broke; });
    q('.bet output').textContent = s.bet || 'Sit out'; q('.bet output').style.cssText = s.bet ? '' : 'padding:0;text-align:center;font-size:17px';
    const [less, more] = el.querySelectorAll('.step'); less.disabled = s.bet <= 0; more.disabled = s.bet >= l[l.length - 1]; less.ariaLabel = `Lower ${s.name}'s bet`; more.ariaLabel = `Raise ${s.name}'s bet`;
  }
  const sum = (h) => { const ps = (dealt.get(h) || []).filter((p) => p.seen); return ps.length ? String(total(ps.map((p) => p.card))) : ''; };
  if (show === 'small') {
    const two = hands.length > 1, box = q('.small div'); box.classList.toggle('two', two); box.classList.toggle('chip', false);
    const [a, b, c] = box.children;
    if (!hands.length) { a.textContent = s.name; b.textContent = ''; c.textContent = 'Sitting out'; c.className = ''; }
    else if (two) { a.innerHTML = '<b></b>'; a.firstChild.textContent = sum(hands[0]); b.innerHTML = '<span></span>'; b.firstChild.textContent = me.note || s.name; b.style.lineHeight = '20px'; c.innerHTML = '<b></b>'; c.firstChild.textContent = sum(hands[1]); c.className = ''; }
    else { a.textContent = me.paid ? s.name : me.note || s.name; b.style.lineHeight = ''; b.textContent = sum(hands[0]); c.textContent = me.paid ? me.note : hands[0].bet; c.className = me.paid ? '' : 'chip'; }
  }
  if (show === 'big') {
    const h = round.current && round.current.seat === i ? round.current : me.last || hands[hands.length - 1], can = round.can(s.chips); me.last = h;
    q('.big header span').textContent = me.note || (hands.length > 1 ? `${s.name}, ${hands.indexOf(h) ? 'second' : 'first'} hand` : `${s.name}, your turn`); q('.big header small').textContent = h.bet; q('.sum').textContent = sum(h);
    q('nav').classList.toggle('wait', busy); el.querySelectorAll('nav button').forEach((b) => { b.hidden = !(busy ? !b.hidden : can[b.dataset.a]); });
  }
}
function refresh() {
  for (let i = 0; i < 5; i++) text(i);
  const ready = seats.some((s) => s && s.bet >= LEAST && s.chips >= s.bet);
  const label = phase === 'bets' && ready ? 'Deal' : phase === 'over' ? 'Next hand' : '';
  $('medal').classList.toggle('show', !!label); $('medal').disabled = !label; if (label) { $('medal').firstChild.textContent = label; $('medal').dataset.says = label; }
  $('hint').textContent = 'Place a bet to play'; $('hint').classList.toggle('show', phase === 'bets' && !ready);
  $('house').classList.toggle('show', !!round); const d = (dealt.get('dealer') || []).filter((p) => p.seen && p.up); for (const h of [$('house'), $('house2')]) h.lastChild.textContent = d.length ? total(d.map((p) => p.card)) : ''; $('house2').classList.toggle('show', !!round && L?.n === 2);
}

/* ---------- A round ---------- */
const mouth = () => ({ x: L.shoe.x, y: L.shoe.y + 12, r: 0, s: .72 });
async function dealCard(key, card, { up = true, four = false } = {}) {
  const p = new CardPiece(card, mouth(), four), list = dealt.get(key) || []; list.push(p); dealt.set(key, list); raise(p); p.flying = true; layout({ dur: 420 }); p.flying = false;
  p.to({ ...p.home, x: p.home.x, y: p.home.y }, { dur: 780, lift: .22, bow: key === 'dealer' ? 10 : -26, spin: key === 'dealer' ? 0 : p.home.x < L.W / 2 ? -40 : 30, ease: 'cubic-bezier(.22,.7,.2,1)' });
  Sound.card(); if (up) { p.turn(true, 430); Sound.card(520); }
  const e = epoch; setTimeout(() => { if (e === epoch) { p.seen = up; refresh(); } }, (still.matches ? 50 : 760) / speed);
  return p;
}
async function deal() {
  if (phase !== 'bets') return; const list = seats.map((_, i) => i).filter((i) => seats[i] && seats[i].bet >= LEAST && seats[i].chips >= seats[i].bet); if (!list.length) return;
  save(); phase = 'deal'; busy = true; awake(); if (shoe.low) shoe.shuffle();
  round = new Blackjack.Round(shoe, list.map((i) => ({ seat: i, bet: seats[i].bet }))); const steps = round.opening(), hands = round.hands;
  // Show the hands filling up one card at a time
  const full = hands.map((h) => h.cards.slice()), house = round.dealer.slice(); hands.forEach((h) => { h.cards = []; }); round.dealer = [];
  list.forEach((i) => { seats[i].chips -= seats[i].bet; }); refresh(); layout(); await wait(650);
  for (const s of steps) { if (s.hand) s.hand.cards.push(s.card); else round.dealer.push(s.card); dealCard(s.hand || 'dealer', s.card, { up: s.up, four: !s.hand }); await wait(300); }
  hands.forEach((h, n) => { h.cards = full[n]; }); round.dealer = house; await wait(850); speed = 1;
  for (const h of hands) if (round.natural(h)) { live[h.seat].note = 'Blackjack'; sheen(h.seat); refresh(); await wait(450); }
  if (round.dealerPeeks) { const p = dealt.get('dealer')[1]; lamp('dealer'); await wait(350); p.to({ ...p.home, y: p.home.y - 7, r: p.home.r - 5 }, { dur: 300 }); await wait(650); p.to(p.home, { dur: 380 }); await wait(300); }
  next();
}
async function next() {
  const h = round.current; if (!h) return dealer();
  const moved = active !== h.seat; phase = 'turn'; busy = true; active = h.seat; live[active].last = h; refresh(); layout({ dur: 750 }); say(`${seats[active].name}'s turn, ${total(h.cards)}`);
  // Buttons belong to the new player before they light up, so a late tap can't play their hand
  const can = round.can(seats[active].chips); seatEls[active].querySelectorAll('nav button').forEach((b) => { b.hidden = !can[b.dataset.a]; });
  await wait(moved ? 620 : 400); busy = false; refresh();
}
async function act(i, what) {
  if (busy || i !== active || phase !== 'turn') return; const s = seats[i], h = round.current; if (!round.can(s.chips)[what]) return;
  busy = true; refresh();
  if (what === 'stand') { round.stand(); await wait(180); return next(); }
  if (what === 'split') {
    s.chips -= h.bet; const { a, b, cards } = round.split(), ps = dealt.get(a); dealt.set(b, [ps.pop()]);
    const kept = cards.map((c) => c.hand.cards.pop()); layout({ dur: 600 }); refresh(); await wait(650);
    for (let n = 0; n < 2; n++) { cards[n].hand.cards.push(kept[n]); dealCard(cards[n].hand, kept[n]); await wait(520); }
    await wait(520); return next();
  }
  if (what === 'double') { s.chips -= h.bet; round.double(); const c = h.cards.pop(); layout(); refresh(); await wait(420); h.cards.push(c); await dealCard(h, c); }
  else { const { card } = round.hit(); await dealCard(h, card); }
  await wait(850); const t = total(h.cards);
  if (t > 21) { live[i].note = round.of(i).length > 1 ? '' : 'Bust'; dealt.get(h).forEach((p) => p.el.classList.add('dim')); refresh(); say('Bust'); await wait(800); }
  else if (h.done) await wait(450);
  next();
}
async function dealer() {
  phase = 'dealer'; busy = true; active = null; refresh(); layout(); lamp('dealer'); await wait(800);
  const hole = dealt.get('dealer')[1]; hole.turn(true, 0, 700); Sound.card(150); await wait(620); hole.seen = true; refresh(); await wait(450);
  for (let c; (c = round.dealerDraw());) { await dealCard('dealer', c, { four: true }); await wait(1000); }
  await wait(250); settle();
}
async function settle() {
  const d = total(round.dealer); say(d > 21 ? 'Dealer busts' : `Dealer has ${d}`); lamp(); let paying = false;
  for (const i of new Set(round.hands.map((h) => h.seat))) {
    const s = seats[i], me = live[i], hands = round.of(i), res = hands.map((h) => round.result(h)), stake = hands.reduce((n, h) => n + h.bet, 0), back = res.reduce((n, r) => n + r.back, 0), net = back - stake;
    me.paid = true; me.before = s.chips; s.chips += back; me.net = net;
    me.note = net > 0 ? 'Won ' + net : net < 0 ? 'Lost ' + -net : 'Push'; me.look = net > 0 ? 'won' : net < 0 ? 'lost' : '';
    hands.forEach((h, n) => { if (!res[n].back) dealt.get(h).forEach((p) => p.el.classList.add('dim')); });
    const pile = me.stacks.flat(); me.stacks = [];
    if (pile.length === 0 && hands.length) pile.push(newChip(i, { ...local(boxes[i], 0, 0), s: .62 }));
    if (net < 0) pile.forEach((c, j) => { c.el.style.visibility = ''; raise(c); c.to({ ...L.bank, s: .7 }, { dur: 850, delay: j * 50, lift: .2, bow: 20 }); c.gone(840 + j * 50); });
    else {
      const more = net > 0 ? Array.from({ length: Math.min(7, tall(net) + 1) }, () => newChip(i, { ...L.bank, s: .7 })) : [], base = pile[0];
      more.forEach((c, j) => { raise(c); c.to({ x: base.x + (j % 3) * 7 - 7, y: base.y + (j % 2) * 7, r: j * 40, s: .7 }, { dur: 800, delay: j * 70, lift: .3, bow: -24 }); Sound.chip(620 + j * 70); }); paying ||= !!more.length;
      const all = pile.concat(more); setTimeout(() => all.forEach((c, j) => { c.el.style.visibility = ''; c.to(edge(boxes[i]), { dur: 650, delay: j * 35 }); c.gone(640 + j * 35); }), (net > 0 ? 1550 : 500) / speed);
    }
    if (me.look === 'won') sheen(i);
  }
  refresh(); await wait(paying ? 1700 : 900); phase = 'over'; busy = false; refresh();
}
async function clear() {
  if (phase !== 'over') return; phase = 'clear'; busy = true; refresh(); let n = 0; Sound.card(); Sound.card(120);
  for (const list of dealt.values()) for (const p of list) { p.turn(false, n * 16, 380); p.to({ ...L.off, r: 0, s: .8 }, { dur: 640, delay: 120 + n * 16, lift: .1, ease: 'cubic-bezier(.5,0,.6,1)' }); p.gone(780 + n * 16); n++; }
  await wait(420); epoch++; dealt.clear(); round = null; active = null; phase = 'bets'; busy = false;
  live.forEach((m, i) => { const s = seats[i]; m.note = m.look = ''; m.paid = false; m.last = null; m.stacks = []; if (s) { s.chips = Math.floor(s.chips); if (s.bet > s.chips) s.bet = rungs(s.chips).pop(); } });
  refresh(); layout(); save();
}
function sheen(i) { if (still.matches) return; const e = document.createElement('div'); e.className = 'sheen'; seatEls[i].append(e); setTimeout(() => e.remove(), 1600); }
// The button is a small deck behind a nameplate; a tap fans the cards out and gathers them again
const LEAN = [16, 0, -16], deck = [];
function dress() { if (deck.length) return; LEAN.forEach((a) => { const c = Art.back(); c.className = 'deck'; c.style.transform = `rotate(${a}deg)`; deck.push(c); $('medal').append(c); }); for (const t of ['DEAL', 'NEXT HAND']) { const c = Art.plate(t); c.className = 'plate'; $('medal').append(c); } }
const fan = () => { if (!still.matches) deck.forEach((c, i) => { const a = LEAN[i], rest = `translateX(0) rotate(${a}deg)`; if (a) c.animate([{ transform: rest }, { transform: `translateX(${a * 1.900}px) rotate(${a * 3.250}deg)`, offset: .45 }, { transform: rest }], { duration: 750, easing: 'cubic-bezier(.4,0,.2,1)' }); }); };
$('medal').onclick = () => { fan(); Sound.on(); Sound.card(); if (phase === 'bets') deal(); else if (phase === 'over') clear(); };
// Tap the felt during the deal to hurry it along
stage.addEventListener('pointerdown', (e) => { Sound.on(); if (phase === 'deal' && !e.target.closest('button')) speed = 2.6; });

/* ---------- Sheets ---------- */
let sure = false; const resetText = () => { sure = false; $('reset').textContent = 'Reset this table to 500 each'; };
$('menu').onclick = () => { resetText(); $('reset').hidden = $('exit').hidden = $('swap').hidden = phase !== 'bets'; $('midhand').hidden = phase === 'bets'; $('sound').textContent = S.sound ? 'Sound is on' : 'Sound is off'; $('sound').ariaPressed = S.sound; $('options').showModal(); };
$('sound').onclick = () => { S.sound = !S.sound; $('sound').textContent = S.sound ? 'Sound is on' : 'Sound is off'; $('sound').ariaPressed = S.sound; Sound.chip(); save(); };
$('reset').onclick = () => { if (!sure) { sure = true; $('reset').textContent = 'Tap again to reset all chips'; return; } seats.forEach((s) => { if (s) { s.chips = START; s.bet = 20; } }); resetText(); refresh(); layout(); save(); };

/* ---------- Start ---------- */
const awake = Club.awake;
let lid;
function paint() {
  measure(); dress(); Art.felt($('felt'), L.W, L.H, { rail: L.rail });
  things.querySelectorAll('.box').forEach((e) => e.remove()); const [top, under] = Art.shoe();
  for (const [c, zi] of [[under, 1], [top, 900]]) { c.className = 'box'; c.style.cssText = `position:absolute;width:78px;height:92px;left:${L.shoe.x - 39}px;top:${L.shoe.y - 46}px;z-index:${zi}`; things.append(c); }
  $('seats').style.setProperty('--time', '0s'); refresh(); layout({ dur: 1 }); requestAnimationFrame(() => requestAnimationFrame(() => $('seats').style.removeProperty('--time')));
}
/* ---------- Before sitting down: how many, and who ---------- */
let many = 2, picked = [], spot = 0;
const DOTS = { B: [50, 84], T: [50, 16], L: [17, 57], R: [83, 57], L1: [17, 40], L2: [17, 74], R1: [83, 40], R2: [83, 74] };
function plan() {
  if (phase !== 'bets') return; const old = S.table || {}, here = (old.ids || []).filter((id) => Club.get(id)), all = S.people.map((p) => p.id);
  many = Math.min(5, Math.max(1, +old.n || Math.min(5, all.length) || 1)); picked = Array.from({ length: many }, (_, i) => here[i] ?? null); if (!old.n) picked = picked.map((_, i) => all[i] ?? null); nextSpot(); seats = []; stage.classList.add('planning'); paint(); $('plan').hidden = false; choose();
}
const nextSpot = () => { spot = picked.indexOf(null); };
function choose() {
  const hues = Club.hues(picked);
  $('many').replaceChildren(...[1, 2, 3, 4, 5].map((n) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.ariaPressed = n === many; b.ariaLabel = n === 1 ? '1 player' : `${n} players`; b.onclick = () => { const kept = picked.filter((x) => x !== null); many = n; picked = Array.from({ length: n }, (_, i) => kept[i] ?? null); nextSpot(); choose(); }; return b; }));
  const map = $('map'); map.replaceChildren(); const d = document.createElement('i'); d.textContent = 'Dealer'; d.style.top = (many === 2 ? 50 : 13) + '%'; map.append(d);
  PLACES[many].forEach((p, i) => { const t = Club.token(picked[i], { chosen: i === spot, hue: hues[i], tap: () => { if (picked[i] !== null) picked[i] = null; spot = i; choose(); } }); if (picked[i] === null) t.querySelector('b').textContent = i === spot ? 'Who?' : 'Empty'; t.ariaLabel = picked[i] === null ? 'Empty seat' : `${Club.get(picked[i]).name}, tap to stand up`; t.style.left = DOTS[p][0] + '%'; t.style.top = DOTS[p][1] + '%'; map.append(t); });
  const sit = (id) => { const was = picked.indexOf(id); if (was >= 0) { picked[was] = null; spot = was; } else { const to = spot >= 0 ? spot : -1; if (to < 0) return; picked[to] = id; nextSpot(); } choose(); };
  Club.fill($('roster'), [...S.people.map((p) => Club.token(p.id, { chosen: picked.includes(p.id), tap: () => sit(p.id) })), Club.token(null, { tap: () => Club.account(null, (v, id) => { if (v === 'kept' && spot >= 0) { picked[spot] = id; nextSpot(); } }) })]);
  const left = picked.filter((x) => x === null).length; $('begin').disabled = !!left; $('begin').textContent = left ? (left === 1 ? 'Choose 1 more player' : `Choose ${left} more players`) : 'Take your seats';
}
$('begin').onclick = () => {
  Sound.on(); S.table = { n: many, ids: picked.slice() }; seats = picked.map(Club.get); hue = Club.hues(picked); clearSeats();
  // Chips may have moved in another game since the last hand here
  seats.forEach((s) => { s.chips = Math.floor(s.chips); if (s.bet > s.chips) s.bet = rungs(s.chips).pop(); }); $('plan').hidden = true; stage.classList.remove('planning'); save(); paint();
};
const clearSeats = () => { live.forEach((m) => { m.stacks.flat().forEach((c) => c.el.remove()); m.stacks = []; }); };
$('swap').onclick = () => { $('options').close(); clearSeats(); plan(); }; $('planExit').onclick = () => Club.open('room');
$('exit').onclick = () => { $('options').close(); clearSeats(); save(); Club.open('room'); };
Club.rooms.blackjack = { open: plan, fit: () => { if (L.seen !== [innerWidth, innerHeight, screen.orientation?.angle].join()) paint(); }, change: () => { if (!$('plan').hidden) return choose(); refresh(); layout(); }, idle: () => phase === 'bets' };
}
