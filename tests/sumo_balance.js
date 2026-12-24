// Plays thousands of computer-only bouts and prints how sumo is balanced. Change FEEL in js/bout.js, run this, compare.
// Wanted: a typical bout of about 5 to 9 seconds, more than one teeter per bout, and the better player winning clearly more often.
const path = require('path'); global.Sumo = require(path.join(__dirname, '..', 'js', 'bout.js')); const { Bout, Rival } = global.Sumo;
function run(a, c, n = 1200) {
  let wins = 0, hits = 0, teeters = 0, own = 0; const T = [];
  for (let k = 0; k < n; k++) { const b = new Bout(), ai = [new Rival(0, a), new Rival(1, c)]; let last = -9; b.press(0); b.press(1); b.go();
    while (b.loser === null && b.t < 90) { ai.forEach((x) => x.think(b, 1 / 120)); b.step(1 / 120); for (const e of b.events) { if (e.kind === 'hit') { hits++; last = b.t; } if (e.kind === 'grip') teeters++; if (e.kind === 'out' && b.t - last > 1) own++; } b.events.length = 0; }
    wins += b.loser === 1; T.push(b.t); }
  T.sort((x, y) => x - y); console.log(`  skill ${a} v ${c}: wins ${(wins / n * 100).toFixed(0)}%, typical bout ${T[n >> 1].toFixed(1)}s, longest ${T[n - 1].toFixed(0)}s, hits ${(hits / n).toFixed(1)}, teeters ${(teeters / n).toFixed(1)}, slid off alone ${(own / n * 100).toFixed(0)}%`);
}
run(.6, .6); run(.9, .3);
