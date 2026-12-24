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
function fit() {
  const F = Club.frame(room, 700, 460), { W, H } = F, top = Math.max(F.top, 14);
  Art.felt($('roomfelt'), W, H, { rail: 12, print(g, foil) {
    g.strokeStyle = foil(g, 0, 0, W, 0, .9); const y = top + 84; g.lineWidth = 1; for (const [d, w] of [[0, 1], [4, .5]]) { g.lineWidth = w; g.beginPath(); g.moveTo(44, y + d); g.lineTo(W / 2 - 18, y + d); g.moveTo(W / 2 + 18, y + d); g.lineTo(W - 44, y + d); g.stroke(); }
    Art.stamp(g, 's', W / 2, y + 2, 17, foil(g, W / 2 - 9, y - 9, W / 2 + 9, y + 9));
  } });
  room.style.setProperty('--top', top + 'px'); room.style.setProperty('--low', Math.max(26, F.low * .75 + 14) + 'px'); pictures(); people();
}
$('playCards').onclick = () => Club.open('blackjack'); $('playSumo').onclick = () => Club.open('sumo');
$('hush').onclick = () => { S.sound = !S.sound; people(); Club.save(); };
Club.rooms.room = { open: fit, fit, change: people };
}
