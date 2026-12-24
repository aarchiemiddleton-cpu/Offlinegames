/* Everything drawn in sumo: the table, the roulette ring and the wrestlers, all from above. */
const Paint = (() => {
  const INK = '#24100a', TAU = Math.PI * 2, SKIN = [{ skin: '#f3c39a', deep: '#dfa074' }, { skin: '#e9b184', deep: '#cf9062' }];
  let SIDE = [], W, H, cx, cy, S, wood, marks, mg, table;
  const blob = (g, x, y, rx, ry, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); };
  const rand = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  // Each wrestler wears the chip colour of the person playing him
  function sides(a, b) { SIDE = [a, b].map((n, i) => ({ ...Club.COLOUR[n], ...SKIN[i], chip: Art.chip(n) })); }

  function setup(w, h, scale, rail) {
    W = w; H = h; cx = w / 2; cy = h / 2; S = scale;
    const R = Sumo.FEEL.ring + 4, size = R * 2; wood = Object.assign(document.createElement('canvas'), { width: size * S, height: size * S }); const g = wood.getContext('2d'); g.scale(S, S); g.translate(R, R);
    // A polished wheel: matched walnut veneers, brass lines and a lacquer shine
    blob(g, 0, 0, R, R); g.save(); g.clip(); const n = 16;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU; g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R + 2, 0, TAU / n + .01); g.closePath(); g.clip(); g.fillStyle = i % 2 ? '#a9693a' : '#b87845'; g.fillRect(-2, -2, R + 6, R); g.rotate(TAU / n / 2);
      for (let k = 0; k < 34; k++) { const y = (k - 17) * 2.100 + rand(i * 40 + k) * 2; g.strokeStyle = k % 3 ? 'rgba(74,32,12,.17)' : 'rgba(255,214,160,.14)'; g.lineWidth = .5 + rand(k + i) * .9; g.beginPath(); g.moveTo(0, y * .2); g.quadraticCurveTo(R * .5, y * .7 + rand(k * 3 + i) * 5, R, y + rand(k + i * 7) * 5); g.stroke(); }
      g.restore();
    }
    const gloss = g.createRadialGradient(-50, -70, 6, 0, 0, R); gloss.addColorStop(0, 'rgba(255,236,196,.42)'); gloss.addColorStop(.5, 'rgba(255,220,170,.05)'); gloss.addColorStop(1, 'rgba(50,16,4,.38)'); g.fillStyle = gloss; g.fillRect(-R, -R, R * 2, R * 2);
    g.strokeStyle = Art.foil(g, -46, -46, 46, 46); g.lineWidth = 2; blob(g, 0, 0, 44, 44); g.stroke(); g.lineWidth = .8; blob(g, 0, 0, 39, 39); g.stroke();
    g.fillStyle = Art.foil(g, -27, 0, 27, 0); for (const s of [-1, 1]) { g.beginPath(); g.roundRect(-24, s * 21 - 2.500, 48, 5, 2); g.fill(); } g.restore();
    marks = Object.assign(document.createElement('canvas'), { width: wood.width, height: wood.height }); mg = marks.getContext('2d'); mg.scale(S, S); mg.translate(R, R);
    if (rail) lay(rail);
  }
  function lay(rail) { // the club table, with a gold ring printed where the wheel stands
    table = document.createElement('canvas'); Art.felt(table, W, H, { rail, print(g, foil) {
      const m = [cx, cy]; for (const [r, w] of [[204, 1], [208, .5]]) { g.strokeStyle = foil(g, cx - r, cy - r, cx + r, cy + r, .9); g.lineWidth = w; blob(g, ...m, r, r); g.stroke(); }
      const glow = g.createRadialGradient(cx, cy, 150, cx, cy, 330); glow.addColorStop(0, 'rgba(255,232,165,.16)'); glow.addColorStop(1, 'rgba(255,232,165,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
      const v = g.createRadialGradient(cx, cy, 200, cx, cy, H * .6); v.addColorStop(0, 'rgba(3,18,11,0)'); v.addColorStop(1, 'rgba(3,18,11,.42)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
    } });
  }
  const floor = (g) => g.drawImage(table, 0, 0, W, H);
  const sweep = () => { mg.save(); mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, marks.width, marks.height); mg.restore(); };
  function scuff(m, hard) { const c = Math.cos(m.a), s = Math.sin(m.a); for (const k of [-1, 1]) { mg.fillStyle = hard ? 'rgba(58,22,6,.16)' : 'rgba(58,22,6,.035)'; blob(mg, m.x - c * 6 - s * 15 * k, m.y - s * 6 + c * 15 * k, hard ? 6 : 5, 4, m.a); mg.fill(); } }

  function ring(g, R, warn, t) {
    const full = Sumo.FEEL.ring, sz = wood.width / S;
    // The base it stands on: what shows as the ring closes in
    g.save(); g.shadowColor = 'rgba(0,14,7,.7)'; g.shadowBlur = 26 * S * .5; g.fillStyle = '#1d0c06'; blob(g, 0, 0, full + 15, full + 15); g.fill(); g.restore();
    if (R < full - 1) { g.fillStyle = '#35170d'; blob(g, 0, 0, full + 12, full + 12); g.fill(); g.lineWidth = 1; for (let r = full + 9; r > R + 16; r -= 14) { g.strokeStyle = 'rgba(201,160,82,.34)'; blob(g, 0, 0, r, r); g.stroke(); } g.fillStyle = 'rgba(10,3,0,.5)'; blob(g, 0, 3, R + 21, R + 21); g.fill(); }
    g.fillStyle = Art.foil(g, -R, -R, R, R); blob(g, 0, 0, R + 14, R + 14); g.fill(); g.fillStyle = '#5b3a10'; blob(g, 0, 0, R + 10, R + 10); g.fill();
    // Red and black pockets, one green, exactly as many as a real wheel
    const n = 37; for (let i = 0; i < n; i++) { g.beginPath(); g.arc(0, 0, R + 9, i / n * TAU, (i + 1) / n * TAU); g.arc(0, 0, R - 9, (i + 1) / n * TAU, i / n * TAU, true); g.closePath(); g.fillStyle = i === 0 ? '#1d7a4f' : i % 2 ? '#a81d30' : '#1b1719'; g.fill(); }
    g.strokeStyle = '#e2c070'; g.lineWidth = 1.300; g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU; g.moveTo((R - 9) * Math.cos(a), (R - 9) * Math.sin(a)); g.lineTo((R + 9) * Math.cos(a), (R + 9) * Math.sin(a)); } g.stroke();
    if (warn) { g.strokeStyle = `rgba(255,236,170,${.3 + .3 * Math.sin(t * 16)})`; g.lineWidth = 18; blob(g, 0, 0, R, R); g.stroke(); }
    g.save(); blob(g, 0, 0, R - 9, R - 9); g.clip(); g.drawImage(wood, -sz / 2, -sz / 2, sz, sz); g.drawImage(marks, -sz / 2, -sz / 2, sz, sz); g.strokeStyle = 'rgba(30,8,0,.4)'; g.lineWidth = 7; blob(g, 0, 0, R - 8, R - 8); g.stroke(); g.restore();
    g.strokeStyle = Art.foil(g, -R, R, R, -R); g.lineWidth = 2.400; blob(g, 0, 0, R - 9.500, R - 9.500); g.stroke();
  }
  // Under each man: how hard he will hit, who he is locked on to, and exactly where he is aiming
  function gauge(g, m, o, side, t) {
    if (m.mode !== 'charge' || m.c <= 0) return; const F = Sumo.FEEL, over = Math.max(0, (m.held - F.tap - F.fill) / F.strain), r = 45, a0 = m.a + Math.PI, full = m.c >= 1, c = SIDE[side];
    g.save(); g.lineCap = 'round'; g.strokeStyle = c.lit; g.lineWidth = 2.500; g.globalAlpha = .9; const to = Math.atan2(m.y - o.y, m.x - o.x); for (const k of [-1, 1]) { g.beginPath(); g.arc(o.x, o.y, 38, to + k * .75 - .28, to + k * .75 + .28); g.stroke(); } g.globalAlpha = 1;
    g.translate(m.x, m.y); g.strokeStyle = 'rgba(30,10,2,.5)'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
    g.strokeStyle = full ? (Math.sin(t * (18 + over * 30)) > 0 ? '#fff' : over > .55 ? '#ff4a2b' : '#ffd97a') : c.lit; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, r, a0 - Math.PI * m.c, a0 + Math.PI * m.c); g.stroke();
    g.rotate(m.a); g.fillStyle = full ? '#fff' : '#fff0c4'; g.strokeStyle = INK; g.lineWidth = 2.500; g.lineJoin = 'round'; const n = 2 + Math.floor(m.c * 3.990); for (let i = 0; i < n; i++) { const x = 55 + i * 12; g.beginPath(); g.moveTo(x, -8); g.lineTo(x + 9, 0); g.lineTo(x, 8); g.lineTo(x + 3.500, 0); g.closePath(); g.stroke(); g.fill(); } g.restore();
  }
  // v holds the springy bits that are only for show: squash, stride and arm reach
  function man(g, m, side, v, t) {
    const c = side.skin ? side : SIDE[side], drop = m.mode === 'out' ? Math.min(1, m.fall / .42) : 0, out = drop * drop * (3 - 2 * drop), sc = (1 - out * .2) * Sumo.FEEL.size / 30;
    g.save(); g.translate(m.x, m.y);
    const lift = m.mode === 'out' ? (5 + 16 * Math.sin(Math.PI * drop)) * (1 - out * .8) : 5 + v.up * 8; g.fillStyle = 'rgba(38,14,4,.42)'; blob(g, lift * .5, lift, 31 * sc, 31 * sc); g.fill();
    const shake = m.mode === 'charge' && m.c >= 1 ? 1.500 : 0; g.translate(Math.sin(t * 71) * shake, Math.cos(t * 83) * shake); g.rotate(m.a + v.spin); g.scale(sc * (1 + v.squash) * (1 + v.up * .06), sc * (1 - v.squash) * (1 + v.up * .06));
    const crouch = m.mode === 'charge' ? .35 + .65 * m.c : v.ready, step = Math.sin(v.walk) * 7 * v.pace; g.strokeStyle = INK; g.lineWidth = 2.400; g.lineJoin = 'round';
    for (const k of [-1, 1]) { g.fillStyle = c.deep; blob(g, 2 + step * k + v.reach * -8, k * (18 + crouch * 5), 12, 7.500, k * .25); g.fill(); g.stroke(); g.beginPath(); for (let i = 0; i < 3; i++) { const x = 11 + step * k - v.reach * 8 - i * .8, y = k * (14.500 + crouch * 5 + i * 3.300); g.moveTo(x, y); g.lineTo(x + 2.500, y); } g.lineWidth = 1.300; g.stroke(); g.lineWidth = 2.400; }
    // Back and belly
    g.fillStyle = c.skin; blob(g, -2, 0, 23, 29); g.fill(); g.save(); g.clip(); g.fillStyle = c.deep; blob(g, -13, 9, 25, 30); g.fill(); g.fillStyle = c.skin; blob(g, 1, -4, 22, 29); g.fill(); g.fillStyle = c.belt; g.fillRect(-27, -32, 13, 64); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(-18, -32, 2, 64); g.restore(); blob(g, -2, 0, 23, 29); g.stroke();
    g.fillStyle = c.belt; g.beginPath(); g.roundRect(-30, -7, 13, 14, 4); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-24, -5); g.lineTo(-24, 5); g.lineWidth = 1.500; g.stroke();
    // Arms: loose, wound back, or thrust out
    const hx = 19 - crouch * 21 + v.reach * 25, hy = 25 + crouch * 9 - v.reach * 11; for (const k of [-1, 1]) { const flail = m.mode === 'out' ? Math.sin(t * 22 + k) * 6 * (1 - out) : m.mode === 'reel' || m.tip > .25 ? Math.sin(t * 22 + k) * 6 : 0; g.lineCap = 'round'; const arm = () => { g.beginPath(); g.moveTo(4, k * 23); g.quadraticCurveTo(10 - crouch * 4, k * (33 + crouch * 2), hx, k * (hy + flail)); g.stroke(); }; g.strokeStyle = INK; g.lineWidth = 16; arm(); g.strokeStyle = c.skin; g.lineWidth = 11.500; arm(); g.fillStyle = c.skin; g.strokeStyle = INK; g.lineWidth = 2.200; blob(g, hx + 3, k * (hy + flail), 7, 6.500); g.fill(); g.stroke(); blob(g, 3, k * 23, 5.500, 5.500); g.fillStyle = c.skin; g.fill(); }
    // Head, with an oiled topknot folded forward
    const hd = 9 + v.reach * 7 - crouch * 1; g.fillStyle = c.skin; g.lineWidth = 2.400; for (const k of [-1, 1]) { blob(g, hd - 1, k * 13.500, 3.500, 3); g.fill(); g.stroke(); } blob(g, hd, 0, 14, 13.500); g.fill(); g.stroke(); g.beginPath(); g.moveTo(hd + 12.500, -3); g.quadraticCurveTo(hd + 18, 0, hd + 12.500, 3); g.fill(); g.stroke();
    g.fillStyle = '#17110f'; g.beginPath(); g.ellipse(hd - 1.500, 0, 12, 13, 0, .75, TAU - .75); g.quadraticCurveTo(hd + 4, 0, hd + 7, 8.500); g.fill(); g.strokeStyle = 'rgba(160,170,200,.55)'; g.lineWidth = 1.600; g.beginPath(); g.arc(hd - 1, 0, 9, 3.700, 4.700); g.stroke();
    g.fillStyle = '#17110f'; g.beginPath(); g.moveTo(hd - 13, -3); g.lineTo(hd + 2, -3.500); g.quadraticCurveTo(hd + 9, 0, hd + 2, 3.500); g.lineTo(hd - 13, 3); g.closePath(); g.fill(); g.strokeStyle = 'rgba(160,170,200,.7)'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#fff6e2'; g.fillRect(hd - 9, -3.300, 3, 6.600);
    g.restore();
    if (m.mode === 'tired') for (let i = 0; i < 3; i++) { const a = t * 5 + i * TAU / 3; g.fillStyle = '#d6efff'; g.strokeStyle = INK; g.lineWidth = 1.500; blob(g, m.x + 27 * Math.cos(a), m.y + 27 * Math.sin(a), 4, 5); g.fill(); g.stroke(); }
  }
  function dust(g, p) { const k = p.t / p.life; g.globalAlpha = (1 - k) * .85; g.fillStyle = p.color; blob(g, p.x, p.y, p.size * (.5 + k), p.size * (.5 + k)); g.fill(); g.globalAlpha = 1; }
  function clash(g, p) { // ink burst where they meet
    const k = p.t / p.life, r = p.size * (.5 + k * .8); g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = 1 - k * k; g.fillStyle = '#fff3cf'; g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, q = i % 2 ? r * (.45 + k * .3) : r * (.8 + rand(i + p.seed) * .5); g.lineTo(q * Math.cos(a), q * Math.sin(a)); } g.closePath(); g.stroke(); g.fill(); g.restore();
  }
  // A stack of chips on the felt
  function stack(g, img, x, y, n, size = 30) { for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(0,14,7,.35)'; blob(g, x + 1, y - i * 3 + 2.500, size / 2, size / 2); g.fill(); g.drawImage(img, x - size / 2, y - i * 3 - size / 2, size, size); } }
  // A tegata, the inked handprint wrestlers give as an autograph
  function hand(g, x, y, side) {
    g.save(); g.translate(x, y + 3); g.scale(side ? 1 : -1, 1); g.fillStyle = g.strokeStyle = SIDE[side].on; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-13, -1); g.bezierCurveTo(-13, -7, 12, -8, 13, -1); g.bezierCurveTo(15, 9, 11, 21, 0, 21); g.bezierCurveTo(-12, 21, -14, 10, -13, -1); g.fill();
    for (const [x0, y0, x1, y1, w] of [[-10.500, -8, -14, -20, 6.500], [-3.500, -10, -5, -26, 7], [4, -10, 4.500, -25, 7], [11, -8, 13.500, -19, 6], [14.500, 5, 23, -4, 7]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    g.strokeStyle = SIDE[side].belt; g.lineWidth = 1.500; g.beginPath(); g.moveTo(-11, 4); g.quadraticCurveTo(0, -1, 9, 3); g.moveTo(-9, 10); g.quadraticCurveTo(1, 4, 8, 17); g.stroke(); g.restore();
  }

  // One player's end of the phone, drawn as if at the bottom
  function end(g, side, o) {
    const c = SIDE[side], y = H - o.low - 78, words = (s, x, yy, font, fill = '#fff6da') => { g.font = font; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = 'rgba(5,34,21,.85)'; g.strokeText(s, x, yy); g.fillStyle = fill; g.fillText(s, x, yy); };
    g.save(); if (side) { g.translate(W, H); g.rotate(Math.PI); } g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const r = o.down ? 50 : 54; g.fillStyle = 'rgba(0,14,7,.4)'; blob(g, cx, y + (o.down ? 2 : 5), r + 1, r + 1); g.fill(); g.drawImage(c.chip, cx - r, y - r, r * 2, r * 2); g.fillStyle = c.belt; blob(g, cx, y, r * .63, r * .63); g.fill(); g.strokeStyle = o.down ? '#fff' : 'rgba(255,240,196,.55)'; g.lineWidth = o.down ? 3 : 1.200; g.stroke();
    if (o.cpu) Art.stamp(g, 's', cx, y, 32, c.on); else hand(g, cx, y, side);
    if (o.down && o.drag && Math.hypot(...o.drag) > 7) { const [dx, dy] = side ? [-o.drag[0], -o.drag[1]] : o.drag, a = Math.atan2(dy, dx); g.save(); g.translate(cx, y); g.rotate(a); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(60, -8); g.lineTo(72, 0); g.lineTo(60, 8); g.closePath(); g.fill(); g.restore(); }
    // Name and bouts won on the right, stake on the left
    const rx = cx + 116; words(o.name, rx, y - 6, '700 17px Spartan, sans-serif');
    for (let i = 0; i < 3; i++) { const x = rx - 24 + i * 24, on = i < o.wins, pop = on && i === o.wins - 1 ? o.pop * 7 : 0; blob(g, x, y + 14, 7 + pop, 7 + pop); if (on) { g.fillStyle = Art.foil(g, x - 8, y + 6, x + 8, y + 22); g.fill(); } g.strokeStyle = on ? '#fff0c4' : 'rgba(236,217,164,.75)'; g.lineWidth = 1.500; g.stroke(); }
    if (o.stake) { stack(g, c.chip, cx - 116, y - 2, o.tall); words(String(o.stake), cx - 116, y + 34, '400 16px Spartan, sans-serif', '#ecd9a4'); }
    if (o.big) { const ty = Math.min(cy + 238, y - 74) + (o.small ? -4 : 6), s = 1 + o.punch * .3; g.save(); g.translate(cx, ty); g.scale(s, s); words(o.big, 0, 0, '700 27px Spartan, sans-serif'); g.restore(); if (o.small) words(o.small, cx, ty + 21, '400 15.500px Spartan, sans-serif', '#ecd9a4'); }
    g.restore();
  }
  return { setup, sides, chipOf: (i) => SIDE[i].chip, floor, sweep, scuff, ring, gauge, man, dust, clash, stack, end };
})();
