/* The front room: pick a game, see everyone's chips. */
{
const $ = (id) => document.getElementById(id), room = $('room'), S = Club.S;
function people() {
  Club.fill($('members'), [...S.people.map((p) => Club.token(p.id, { tap: () => Club.account(p.id) })), Club.token(null, { tap: () => Club.account(null) })]);
  $('hush').textContent = S.sound ? 'Sound is on' : 'Sound is off'; $('hush').ariaPressed = S.sound;
}
function pictures() {
  // Two cards and a few chips
  const pen = (id, w, h) => { const c = $(id), s = 3; c.width = w * s; c.height = h * s; const g = c.getContext('2d'); g.scale(s, s); return g; };
  let g = pen('picCards', 150, 150); const lay = (img, x, y, a, w, h) => { g.save(); g.translate(x, y); g.rotate(a); g.shadowColor = 'rgba(0,14,7,.5)'; g.shadowBlur = 18; g.shadowOffsetY = 6; g.drawImage(img, -w / 2, -h / 2, w, h); g.restore(); };
  const round = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const q = c.getContext('2d'); q.beginPath(); q.roundRect(0, 0, c.width, c.height, c.width / 12); q.clip(); q.drawImage(img, 0, 0); return c; };
  lay(round(Art.face({ rank: 'A', suit: 's' })), 56, 70, -.2, 76, 107); lay(round(Art.face({ rank: 'K', suit: 'h' })), 92, 76, .14, 76, 107); lay(Art.chip(1), 30, 122, 0, 34, 34); lay(Art.chip(0), 34, 115, .4, 34, 34); lay(Art.chip(2), 122, 128, .2, 34, 34);
  g = pen('picSumo', 150, 150); Paint.setup(390, 700, 2); Paint.sides(1, 0); g.save(); g.translate(75, 75); g.scale(.385, .385); Paint.ring(g, 168, false, 0); g.scale(2, 2);
  const m = (x, y, a) => ({ x, y, a, mode: 'lunge', c: 0, held: 0 }), v = { squash: .02, up: 0, spin: 0, walk: 1, pace: .6, reach: .75, ready: 0 };
  Paint.man(g, m(-19, 21, -.84), 0, v, 0); Paint.man(g, m(19, -21, 2.300), 1, v, 0); g.restore();
}
/* The sign over the door: brass channel letters with a row of bulbs down the middle of each */
const Sign = (() => {
  // Each letter as the line its bulbs follow, one unit tall
  const arc = (x, y, r, a, b) => Array.from({ length: 25 }, (_, i) => { const t = a + (b - a) * i / 24; return [x + r * Math.cos(t), y + r * Math.sin(t)]; }), P = Math.PI;
  const WORD = [
    { w: .72, lines: [arc(.4, .5, .4, -.82, .82 - 2 * P)] },
    { w: .44, lines: [[[0, .1], [0, .9], [.44, .9]]] },
    { w: .6, lines: [[[0, .1], ...arc(.3, .6, .3, P, 0), [.6, .1]]] },
    { w: .5, lines: [[[0, .5], [0, .1], ...arc(.25, .295, .195, -P / 2, P / 2), [0, .49]], [[0, .49], ...arc(.29, .695, .205, -P / 2, P / 2), [0, .9], [0, .49]]] }
  ], AFTER = [.35, .32, .36, 0];
  let lamps = [], pen, W, head, s, glow, run = 0, timer = 0, began = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function bulb(on) { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'), r = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    if (on) { r.addColorStop(0, '#fffdf0'); r.addColorStop(.13, '#fff3c4'); r.addColorStop(.2, 'rgba(255,214,120,.62)'); r.addColorStop(.5, 'rgba(255,180,70,.16)'); r.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 96, 96); }
    return c; }
  function paint(width, high) {
    W = width; head = high; s = Math.min(3, Math.max(2, devicePixelRatio || 1)); const a = $('sign'), b = $('bulbs'); for (const c of [a, b]) { c.width = Math.round(W * s); c.height = Math.round(head * s); }
    const g = a.getContext('2d'); pen = b.getContext('2d'); g.scale(s, s); pen.scale(s, s); glow ||= bulb(true); lamps = [];
    const cap = Math.min(80, head - 68), long = WORD.reduce((n, l, i) => n + l.w + AFTER[i], 0), x0 = W / 2 - long * cap / 2, y0 = head - 36 - cap, T = cap * .235, foil = Art.foil;
    // Rays fanning out from behind the letters
    g.save(); g.translate(W / 2, head - 20); for (let i = -13; i <= 13; i++) { const t = -P / 2 + i * .108, r0 = 16, r1 = Math.min(W / 2 - 26, (head - 26) / Math.max(.3, -Math.sin(t))) * (i % 2 ? .86 : 1), q = g.createRadialGradient(0, 0, r0, 0, 0, r1); q.addColorStop(0, 'rgba(236,217,164,.55)'); q.addColorStop(1, 'rgba(236,217,164,0)'); g.strokeStyle = q; g.lineWidth = i % 2 ? .7 : 1.300; g.beginPath(); g.moveTo(Math.cos(t) * r0, Math.sin(t) * r0); g.lineTo(Math.cos(t) * r1, Math.sin(t) * r1); g.stroke(); } g.restore();
    // A small 'The' sitting on top
    g.font = '400 23px Spartan, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const ty = y0 - 7; g.save(); g.globalCompositeOperation = 'destination-out'; g.translate(W / 2, ty - 8); g.scale(1, .55); const clear = g.createRadialGradient(0, 0, 18, 0, 0, 40); clear.addColorStop(0, '#000'); clear.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = clear; g.fillRect(-40, -40, 80, 80); g.restore(); g.fillStyle = '#f3e2ae'; g.fillText('The', W / 2, ty);
    const reach = (line, by) => { const out = line.map((p) => p.slice()), n = out.length - 1; for (const [a, b] of [[0, 1], [n, n - 1]]) { const ux = line[a][0] - line[b][0], uy = line[a][1] - line[b][1], l = Math.hypot(ux, uy); out[a][0] += ux / l * by / cap; out[a][1] += uy / l * by / cap; } return out; };
    const trace = (dx, dy, wide, ink) => { g.lineWidth = wide; g.strokeStyle = ink; g.lineJoin = 'miter'; g.miterLimit = 6; g.lineCap = 'butt'; let x = x0; for (const l of WORD) { g.beginPath(); for (const line of l.lines) { const shut = Math.hypot(line[0][0] - line.at(-1)[0], line[0][1] - line.at(-1)[1]) < .02; (shut ? line : reach(line, wide / 2)).forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](x + u * cap + dx, y0 + v * cap + dy)); if (shut) g.closePath(); } g.stroke(); x += (l.w + AFTER[WORD.indexOf(l)]) * cap; } };
    g.save(); g.shadowColor = 'rgba(0,14,7,.75)'; g.shadowBlur = 16 * s; g.shadowOffsetY = 7 * s; trace(0, 4, T, '#2a1507'); g.restore();
    for (let d = 5; d > 0; d--) trace(0, d, T, d > 3 ? '#4a2c0d' : '#7a5220');       // the depth of the letters
    trace(0, 0, T, foil(g, x0, y0, x0 + long * cap, y0 + cap)); trace(0, .4, T - 4.600, '#5d3b12'); trace(0, 0, T - 5.800, '#7c1428'); // brass lip, then red enamel
    trace(0, -.5, T - 9, 'rgba(60,4,16,.55)');
    // A bulb every few points along each line
    let x = x0; const gap = Math.max(6.800, cap * .118); WORD.forEach((l, n) => { for (const line of l.lines) { let len = 0; const at = line.map((p, i) => len += i ? Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) * cap : 0), many = Math.round(len / gap), step = len / many; for (let k = 0; k <= many; k++) { const d = Math.min(len, k * step); let i = at.findIndex((v) => v >= d - 1e-6); i = Math.max(1, i); const f = (d - at[i - 1]) / (at[i] - at[i - 1] || 1), px = x + (line[i - 1][0] + (line[i][0] - line[i - 1][0]) * f) * cap, py = y0 + (line[i - 1][1] + (line[i][1] - line[i - 1][1]) * f) * cap; if (!lamps.some((q) => Math.hypot(q.x - px, q.y - py) < gap * .62)) lamps.push({ x: px, y: py, n, r: Math.random() }); } } x += (l.w + AFTER[n]) * cap; });
    lamps.forEach((l, i) => { l.at = i / lamps.length; g.fillStyle = '#d9a860'; g.beginPath(); g.arc(l.x, l.y, 1.900, 0, 7); g.fill(); });
    light();
  }
  const lit = (v) => { pen.clearRect(0, 0, W, head); pen.globalCompositeOperation = 'lighter'; for (const l of lamps) { const a = v(l); if (a <= 0) continue; pen.globalAlpha = Math.min(1, a); const z = 15 + 5 * a; pen.drawImage(glow, l.x - z / 2, l.y - z / 2, z, z); } pen.globalAlpha = 1; };
  const steady = .8;
  // Comes on a bulb at a time when you walk in, and now and then a brighter flash runs along it
  function light() {
    cancelAnimationFrame(run); clearTimeout(timer); if (calm.matches) return lit(() => steady);
    if (!began) began = performance.now(); let sweep = 0; const go = (now) => {
      if (document.body.dataset.view !== 'room') { began = 0; return; } const t = (now - began) / 1000;
      if (t < 1.700) { lit((l) => { const d = t - .15 - l.at * 1.050; return d < 0 ? 0 : steady + .75 * Math.exp(-d * 6); }); run = requestAnimationFrame(go); return; }
      sweep ||= now; const k = (now - sweep) / 1000; lit((l) => { const d = k * 1.500 - (l.x / W + l.y / head * .12) - .05; return steady + (d > 0 ? .75 * Math.exp(-d * 9) : 0); });
      if (k < 1.300) run = requestAnimationFrame(go); else { sweep = 0; timer = setTimeout(() => { run = requestAnimationFrame(go); }, 5000); } };
    run = requestAnimationFrame(go);
  }
  return { paint, stop() { cancelAnimationFrame(run); clearTimeout(timer); began = 0; } };
})();

function fit() {
  const F = Club.frame(room, 700, 460), { W, H } = F, top = Math.max(F.top, 14), low = Math.max(26, F.low * .75 + 14), head = Math.round(Math.max(124, Math.min(158, H - top - low - 532)));
  Art.felt($('roomfelt'), W, H, { rail: 12, print(g, foil) {
    g.strokeStyle = foil(g, 0, 0, W, 0, .9); const y = top + head - 20; g.lineWidth = 1; for (const [d, w] of [[0, 1], [4, .5]]) { g.lineWidth = w; g.beginPath(); g.moveTo(44, y + d); g.lineTo(W / 2 - 18, y + d); g.moveTo(W / 2 + 18, y + d); g.lineTo(W - 44, y + d); g.stroke(); }
    Art.stamp(g, 'c', W / 2, y + 2, 17, foil(g, W / 2 - 9, y - 9, W / 2 + 9, y + 9));
  } });
  room.style.setProperty('--top', top + 'px'); room.style.setProperty('--low', low + 'px'); room.style.setProperty('--head', head + 'px'); Sign.paint(W, head); pictures(); people();
}
$('playCards').onclick = () => Club.open('blackjack'); $('playSumo').onclick = () => Club.open('sumo');
$('hush').onclick = () => { S.sound = !S.sound; people(); Club.save(); };
Club.rooms.room = { open: fit, close: Sign.stop, fit, change: people };
}
