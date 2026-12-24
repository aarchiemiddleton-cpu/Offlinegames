/* Everything painted: felt, rail, cards, chips and the shoe. */
const Art = (() => {
  const SUIT = {
    h: 'M12 21C5 15.5 2 12 2 8a5 5 0 0 1 10-1.5A5 5 0 0 1 22 8c0 4-3 7.500-10 13z',
    d: 'M12 1.500C14.500 5.500 17.500 9 20.500 12 17.500 15 14.500 18.500 12 22.500 9.500 18.500 6.500 15 3.500 12 6.500 9 9.500 5.500 12 1.500z',
    s: 'M12 1.500C6 8 2.800 10.500 2.800 14.500a4.600 4.600 0 0 0 8 3.100C10.500 19.800 9.800 21.300 8.500 22.500h7c-1.300-1.200-2-2.700-2.300-4.900a4.600 4.600 0 0 0 8-3.100C21.200 10.500 18 8 12 1.500z',
    c: 'M12 1.800a4.700 4.700 0 0 0-4 7.100 4.700 4.700 0 1 0 2.900 7.700C10.600 19.300 9.900 21.200 8.500 22.500h7c-1.400-1.300-2.100-3.200-2.400-5.900A4.700 4.700 0 1 0 16 8.900a4.700 4.700 0 0 0-4-7.100z'
  };
  const COURT = {
    K: 'M3.200 17.500L1.800 7l5.700 4.600L12 3l4.500 8.600L22.200 7l-1.400 10.500zM3.200 19h17.600v2.300H3.200zM12 .6a1.500 1.500 0 1 0 .01 0zM1.700 4.200a1.300 1.300 0 1 0 .01 0zM22.300 4.200a1.300 1.300 0 1 0 .01 0z',
    Q: 'M3.500 17.500C3.300 13.500 2.600 10.500 1.600 8c1.700 2.600 3.500 3.700 5 3.500C8.800 11.200 9.300 7.500 8.300 5c2 1.300 3 1.200 3.700-1.500.7 2.700 1.700 2.800 3.700 1.500-1 2.500-.5 6.200 1.700 6.500 1.500.2 3.300-.9 5-3.500-1 2.500-1.700 5.500-1.900 9.500zM3.500 19h17v2.300h-17zM12 .4a1.400 1.400 0 1 0 .01 0z',
    J: 'M20.500 1.500C12.500 3 7.300 8 6.400 15.500L3 22.500l1.700.6 2.700-5.300C15 17.500 20.300 11 20.500 1.500zM18 5c-3.500 3.200-7 7-9.600 11.200C10.400 11.800 13.800 7.800 18 5z'
  };
  const paths = {}; for (const k in SUIT) paths[k] = new Path2D(SUIT[k]); for (const k in COURT) paths[k] = new Path2D(COURT[k]);
  const canvas = (w, h, s) => { const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s); const g = c.getContext('2d'); g.scale(s, s); return [c, g]; };
  const stamp = (g, p, x, y, size, fill, line) => { g.save(); g.translate(x, y); g.scale(size / 24, size / 24); g.translate(-12, -12); g.fillStyle = fill; g.fill(paths[p]); if (line) { g.strokeStyle = line; g.lineWidth = .55; g.stroke(paths[p]); } g.restore(); };
  const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function foil(g, x0, y0, x1, y1, alpha = 1) {
    const f = g.createLinearGradient(x0, y0, x1, y1);
    [[0, 143, 108, 44], [.18, 214, 184, 112], [.32, 247, 231, 183], [.5, 176, 134, 60], [.68, 240, 220, 160], [.84, 196, 158, 84], [1, 143, 108, 44]].forEach(([p, r, gr, b]) => f.addColorStop(p, `rgba(${r},${gr},${b},${alpha})`));
    return f;
  }
  const RED = '#a3152a', BLACK = '#1d1a18', cache = {};

  function face(card, four) {
    const key = card.rank + card.suit + four; if (cache[key]) return cache[key];
    const [c, g] = canvas(72, 101, 4), ink = 'hd'.includes(card.suit) ? RED : BLACK, r = card.rank;
    const paper = g.createLinearGradient(0, 0, 72, 101); paper.addColorStop(0, '#fffdf5'); paper.addColorStop(1, '#f5eeda');
    g.fillStyle = paper; g.fillRect(0, 0, 72, 101);
    box(g, .4, .4, 71.2, 100.2, 6); g.strokeStyle = '#cfc09a'; g.lineWidth = .8; g.stroke();
    const mark = () => {
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `700 ${r === '10' ? 22 : 25}px Spartan, sans-serif`;
      if (r === '10') g.letterSpacing = '-1.5px';
      g.fillText(r, r === '10' ? 13 : 14, 23.5); g.letterSpacing = '0px';
      if (r === '6' || r === '9') g.fillRect(8, 26, 12, 1.5);
    };
    if (four) {
      // Readable from every side of the table: one corner turned to each edge
      [[0, 0, 0], [72, 0, Math.PI / 2], [72, 101, Math.PI], [0, 101, -Math.PI / 2]].forEach(([x, y, a]) => { g.save(); g.translate(x, y); g.rotate(a); mark(); g.restore(); });
    } else for (const a of [0, Math.PI]) { g.save(); g.translate(36, 50.5); g.rotate(a); g.translate(-36, -50.5); mark(); stamp(g, card.suit, 14, 38, 14, ink); g.restore(); }
    const gold = foil(g, 20, 34, 54, 68);
    if (COURT[r]) {
      g.strokeStyle = gold; g.lineWidth = .7; g.beginPath(); g.ellipse(36, 50.5, 16.500, 24, 0, 0, 7); g.stroke();
      stamp(g, r, 36, 42.500, 25, gold, '#6d4d17'); stamp(g, card.suit, 36, 62, 12, ink);
    } else if (r === 'A') {
      g.strokeStyle = gold; g.lineWidth = .8; g.beginPath(); g.arc(36, 50.5, 20, 0, 7); g.stroke();
      g.lineWidth = .5; for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24, o = i % 2 ? 22.500 : 24.500; g.beginPath(); g.moveTo(36 + 21 * Math.cos(a), 50.5 + 21 * Math.sin(a)); g.lineTo(36 + o * Math.cos(a), 50.5 + o * Math.sin(a)); g.stroke(); }
      stamp(g, card.suit, 36, 50.5, 26, ink);
    } else stamp(g, card.suit, 36, 50.5, four ? 25 : 30, ink);
    return cache[key] = c;
  }

  function back() {
    if (cache.back) return cache.back;
    const [c, g] = canvas(72, 101, 4);
    g.fillStyle = '#fbf6e8'; g.fillRect(0, 0, 72, 101);
    const deep = g.createRadialGradient(36, 50, 4, 36, 50, 62); deep.addColorStop(0, '#861d33'); deep.addColorStop(1, '#480c1b');
    box(g, 4, 4, 64, 93, 3.500); g.fillStyle = deep; g.fill(); g.save(); g.clip();
    // Engine-turned pattern, as on banknotes and watch dials
    const rose = (R, n, amp, turns, a, w) => { g.beginPath(); for (let i = 0; i <= 1400; i++) { const t = i / 1400 * Math.PI * 2 * turns, r = R + amp * Math.cos(n * t); const x = 36 + r * Math.cos(t), y = 50.5 + r * 1.4 * Math.sin(t); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = foil(g, 4, 4, 68, 97, a); g.lineWidth = w; g.stroke(); };
    rose(25, 12.2, 11, 5, .55, .35); rose(13, 8.2, 5, 5, .7, .35); rose(40, 16.2, 9, 5, .4, .35);
    g.restore();
    box(g, 6, 6, 60, 89, 2.500); g.strokeStyle = foil(g, 4, 4, 68, 97); g.lineWidth = .8; g.stroke();
    g.beginPath(); g.ellipse(36, 50.5, 10, 13, 0, 0, 7); g.fillStyle = '#480c1b'; g.fill(); g.stroke();
    stamp(g, 's', 36, 50.5, 13, foil(g, 28, 42, 44, 60));
    return cache.back = c;
  }
  const copy = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; };

  const CHIP = [['#8e1c30', '#5f0f1e'], ['#23468c', '#142b5c'], ['#efe6cf', '#c9bc99'], ['#5b2d74', '#391a4b'], ['#2a272b', '#121013'], ['#dcb765', '#94702f'], ['#dc6c32', '#9c3f14'], ['#23909e', '#105662'], ['#e58aab', '#b4537a'], ['#98a5b6', '#5d6a7c']];
  function chip(i) {
    const key = 'chip' + i; if (cache[key]) return cache[key];
    const [c, g] = canvas(30, 30, 6), [a, b] = CHIP[i], pale = i === 2, ink = pale ? '#1c5a3d' : i === 5 ? '#3a2608' : i === 8 ? '#4a1026' : null, disc = (r, f) => { g.beginPath(); g.arc(15, 15, r, 0, 7); g.fillStyle = f; g.fill(); };
    const body = g.createRadialGradient(11, 9, 2, 15, 15, 16); body.addColorStop(0, a); body.addColorStop(1, b); disc(15, body);
    g.fillStyle = ink || '#f4ecd6';
    for (let k = 0; k < 6; k++) { g.save(); g.translate(15, 15); g.rotate(k * Math.PI / 3); g.beginPath(); g.arc(0, 0, 14.700, -.2, .2); g.arc(0, 0, 11, .2, -.2, true); g.fill(); g.restore(); }
    g.strokeStyle = foil(g, 5, 5, 25, 25); g.lineWidth = .9; g.beginPath(); g.arc(15, 15, 9.700, 0, 7); g.stroke();
    stamp(g, 's', 15, 15, 10.500, ink || foil(g, 10, 10, 20, 21));
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = .7; g.beginPath(); g.arc(15, 15, 14.500, 3.500, 5.200); g.stroke();
    return cache[key] = c;
  }

  // The shoe from above: a lacquer box with the pack showing at its mouth
  function shoe() {
    const [c, g] = canvas(78, 92, 4), [m, n] = canvas(78, 92, 4);
    g.shadowColor = 'rgba(0,14,7,.6)'; g.shadowBlur = 24; box(g, 6, 6, 66, 80, 7); g.fillStyle = '#170b08'; g.fill(); g.shadowBlur = 0;
    g.save(); g.translate(39, 60); g.rotate(0); g.drawImage(back(), -26, -42, 52, 73); g.restore();
    const lac = n.createLinearGradient(6, 6, 72, 60); lac.addColorStop(0, '#5a2a1c'); lac.addColorStop(.35, '#2c120c'); lac.addColorStop(.6, '#4a2116'); lac.addColorStop(1, '#210c08');
    n.beginPath(); n.moveTo(13, 6); n.lineTo(65, 6); n.arcTo(72, 6, 72, 13, 7); n.lineTo(72, 58); n.quadraticCurveTo(39, 44, 6, 58); n.lineTo(6, 13); n.arcTo(6, 6, 13, 6, 7); n.closePath(); n.fillStyle = lac; n.fill();
    n.strokeStyle = foil(n, 6, 6, 72, 58); n.lineWidth = 1.300; n.stroke();
    stamp(n, 's', 39, 28, 18, foil(n, 30, 19, 48, 37));
    for (const x of [6, 66]) { n.fillStyle = lac; n.fillRect(x, 56, 6, 30); }
    n.beginPath(); n.moveTo(6, 56); n.lineTo(6, 86); n.moveTo(72, 56); n.lineTo(72, 86); n.stroke();
    return [m, c];
  }

  function felt(c, W, H, look) {
    const s = Math.min(3, Math.max(2, devicePixelRatio || 1)), w = c.width = Math.round(W * s), h = c.height = Math.round(H * s), g = c.getContext('2d');
    const base = g.createRadialGradient(w / 2, h * .46, 0, w / 2, h * .46, h * .62);
    base.addColorStop(0, '#1f7550'); base.addColorStop(.45, '#176041'); base.addColorStop(1, '#0a3423'); g.fillStyle = base; g.fillRect(0, 0, w, h);
    // Baize nap: a tiled patch of fine noise and short fibres
    const n = 256, t = document.createElement('canvas'); t.width = t.height = n; const q = t.getContext('2d'), d = q.createImageData(n, n);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v > .5 ? 255 : 0; d.data[i + 3] = Math.abs(v - .5) * 34; }
    q.putImageData(d, 0, 0);
    for (let i = 0; i < 900; i++) { const x = Math.random() * n, y = Math.random() * n, a = Math.random() * 7, l = 4 + Math.random() * 8; q.strokeStyle = i % 2 ? 'rgba(190,255,215,.05)' : 'rgba(0,25,12,.10)'; q.lineWidth = 1; q.beginPath(); q.moveTo(x, y); q.lineTo(x + l * Math.cos(a), y + l * Math.sin(a)); q.stroke(); }
    g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, w, h);
    g.scale(s, s);
    // Printed layout in gold foil
    if (look.print) look.print(g, foil); else {
    // Each arc is a line of lettering between two rules; flipped ones read from the far end
    for (const { y: top, sag, flip } of look.arcs) {
      g.save(); if (flip) { g.translate(W, top * 2 + 25); g.rotate(Math.PI); }
      const curve = (y) => { g.beginPath(); g.moveTo(8, y); g.quadraticCurveTo(W / 2, y + sag * 2, W - 8, y); g.stroke(); };
      g.strokeStyle = foil(g, 0, top, W, top, .95); g.lineWidth = 1; curve(top); curve(top + 25); g.lineWidth = .5; curve(top + 2.800); curve(top + 22.200);
      g.font = `14.500px Spartan, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#e9d294';
      const words = 'Blackjack pays three to two', wide = [...words].map((x) => g.measureText(x).width + .7), sum = wide.reduce((a, b) => a + b, 0); let x = W / 2 - sum / 2;
      [...words].forEach((ch, i) => { const cx = x + wide[i] / 2, p = (cx - 8) / (W - 16), y = top + 17.500 + 4 * sag * p * (1 - p); g.save(); g.translate(cx, y); g.rotate(Math.atan(4 * sag * (1 - 2 * p) / (W - 16))); g.fillText(ch, 0, 0); g.restore(); x += wide[i]; });
      g.restore();
    }
    // The spot where the brass medallion rests
    const [mx, my] = look.medal; g.strokeStyle = foil(g, mx - 54, my - 54, mx + 54, my + 54, .8);
    for (const [r, l] of [[56, 1], [52.500, .5]]) { g.lineWidth = l; g.beginPath(); g.arc(mx, my, r, 0, 7); g.stroke(); }
    }
    // Shade under the rail, then the walnut and its brass inlay
    const R = look.rail, inner = (i) => g.roundRect(i, i, W - 2 * i, H - 2 * i, Math.max(4, 40 - i + R));
    for (let i = 0; i < 16; i++) { g.beginPath(); g.rect(0, 0, W, H); inner(R + i); g.fillStyle = 'rgba(0,16,8,.035)'; g.fill('evenodd'); }
    g.beginPath(); g.rect(0, 0, W, H); inner(R); g.fillStyle = '#2b130c'; g.fill('evenodd'); g.save(); g.clip('evenodd');
    for (let i = 0; i < 260; i++) { const y = Math.random() * H; g.strokeStyle = i % 3 ? 'rgba(10,3,1,.35)' : 'rgba(168,98,58,.22)'; g.lineWidth = .4 + Math.random(); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * .3, y + 14 * Math.random(), W * .6, y - 14 * Math.random(), W, y + 8); g.stroke(); }
    for (let i = 0; i < 260; i++) { const y = Math.random() * H, l = 30 + Math.random() * 120, x = Math.random() < .5 ? Math.random() * R : W - Math.random() * R; g.strokeStyle = i % 3 ? 'rgba(10,3,1,.4)' : 'rgba(180,108,64,.28)'; g.lineWidth = .4 + Math.random() * .6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random(), y + l); g.stroke(); }
    g.beginPath(); inner(R * .45); g.strokeStyle = 'rgba(226,158,108,.30)'; g.lineWidth = 2.500; g.stroke(); g.restore();
    g.beginPath(); inner(R - .5); g.strokeStyle = foil(g, 0, 0, W, H); g.lineWidth = 1.800; g.stroke();
    g.beginPath(); inner(R + 1); g.strokeStyle = 'rgba(0,16,8,.6)'; g.lineWidth = 1.200; g.stroke();
  }
  return { foil, stamp, face: (c, four) => copy(face(c, four)), back: () => copy(back()), chip: (i) => copy(chip(i)), shoe, felt };
})();
