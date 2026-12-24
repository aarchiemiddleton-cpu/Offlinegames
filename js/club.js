/* The club: everyone's account and chips, and moving between the front room and the games. */
const Club = (() => {
  const $ = (id) => document.getElementById(id), KEY = 'club-blackjack-v1', START = 500, LEAST = 10, HOUSE = 'house', BRASS = 5;
  // people: one account per name, { id, name, chips, bet, colour }. table: who last sat down to blackjack. pot: stakes on a sumo match in progress.
  const S = { people: [], next: 1, sound: true, table: null, sumo: null, pot: null };
  const COLOUR = [{ belt: '#b8263f', lit: '#ff8d9f', on: '#fff' }, { belt: '#2a56ad', lit: '#9dbdfa', on: '#fff' }, { belt: '#efe6cf', lit: '#fff8e6', on: '#1c5a3d' }, { belt: '#74409a', lit: '#d3aaf0', on: '#fff' }, { belt: '#34303a', lit: '#c9c3cf', on: '#fff' }, { belt: '#c9a052', lit: '#f3e2ae', on: '#3a2608' },
    { belt: '#d2622a', lit: '#ffb58c', on: '#fff' }, { belt: '#1d7f8c', lit: '#8fe0ea', on: '#fff' }, { belt: '#d9779b', lit: '#ffc6da', on: '#4a1026' }, { belt: '#8a97a8', lit: '#dfe7f2', on: '#1b2430' }];
  const FREE = [0, 1, 2, 3, 4, 6, 7, 8, 9], rooms = {}; let now = null;
  const get = (id) => S.people.find((p) => p.id === id) || null, find = (name) => S.people.find((p) => p.name.toLowerCase() === name.trim().toLowerCase()) || null;
  const save = () => Cards.Saved.write(KEY, S);
  const quietest = (skip = []) => FREE.filter((c) => !skip.includes(c)).sort((a, b) => S.people.filter((p) => p.colour === a).length - S.people.filter((p) => p.colour === b).length)[0];
  // Chip colours for people playing together, changed only if two would look the same
  function hues(ids) { const used = []; return ids.map((id) => { if (id === HOUSE) return BRASS; let c = get(id)?.colour ?? quietest(used); if (used.includes(c)) c = quietest(used); used.push(c); return c; }); }

  function load(kept) {
    const old = kept && (kept.people || kept.seats) ? kept : Cards.Saved.read(KEY); if (!old) return; const num = (x) => Math.max(0, +x || 0); let id = (x) => x;
    if (Array.isArray(old.people)) { for (const p of old.people) if (p && p.name) S.people.push({ id: +p.id, name: String(p.name).slice(0, 10), chips: num(p.chips), bet: num(p.bet), colour: FREE.includes(p.colour) ? p.colour : 0 }); S.table = old.table || null; }
    else if (Array.isArray(old.seats)) {
      // Saved before accounts existed: every seat becomes an account with its chips
      id = (x) => x === BRASS ? HOUSE : x + 1; old.seats.forEach((p, i) => { if (!p || !p.name) return; let name = String(p.name).slice(0, 10), n = 2; while (find(name)) name = String(p.name).slice(0, 8) + ' ' + n++; S.people.push({ id: i + 1, name, chips: num(p.chips), bet: num(p.bet), colour: i }); });
      if (S.people.length) S.table = { n: S.people.length, ids: S.people.map((p) => p.id) };
    }
    S.next = Math.max(+old.next || 1, ...S.people.map((p) => p.id + 1)); S.sound = old.sound !== false; if (old.sumo) S.sumo = { ...old.sumo, near: id(old.sumo.near), far: id(old.sumo.far) };
    // The app was closed in the middle of a match: give the stakes back
    if (old.pot && Array.isArray(old.pot.who)) for (const w of old.pot.who) { const p = get(id(w)); if (p) p.chips += num(old.pot.stake); }
    save();
  }
  function open(name) { if (now) rooms[now].close?.(); now = name; document.body.dataset.view = name; rooms[name].open(); }

  /* A stage that fits the phone. A phone lying flat can think it has been turned, so it stays fixed to the phone itself. */
  function frame(el, least, widest) {
    const iw = innerWidth, ih = innerHeight, side = iw > ih && ih < 520, angle = screen.orientation?.angle ?? window.orientation ?? 90, q = side ? (angle === 90 ? -90 : 90) : 0;
    const vw = side ? ih : iw, vh = side ? iw : ih, k = Math.min(vw / 390, vh / least), W = Math.min(vw / k, widest), H = vh / k, left = (vw - W * k) / 2, pad = getComputedStyle($('safe'));
    const top = parseFloat(side ? pad.paddingLeft : pad.paddingTop) / k || 0, low = Math.min(34, parseFloat(side ? pad.paddingRight : pad.paddingBottom)) / k || 0;
    el.style.width = W + 'px'; el.style.height = H + 'px'; el.style.transform = `${q === -90 ? `translate(0,${ih}px) rotate(-90deg)` : q ? `translate(${iw}px,0) rotate(90deg)` : ''} translateX(${left}px) scale(${k})`;
    const spot = (e) => { let x = e.clientX, y = e.clientY; if (q === -90) [x, y] = [ih - y, x]; else if (q) [x, y] = [y, iw - x]; return { x: (x - left) / k, y: y / k }; };
    return { W, H, k, top, low, spot };
  }

  /* One sheet for opening, renaming, topping up and closing an account */
  let asking = null, then = null, sure = false;
  function account(id, done) {
    const p = get(id); asking = p; then = done; sure = false; $('personTitle').textContent = p ? p.name : 'New account'; $('who').value = p ? p.name : ''; $('who').placeholder = 'Your name'; $('taken').textContent = '';
    $('stack').textContent = p ? `${p.chips} chips, good for every game.` : 'You start with 500 chips. They’re kept under your name for next time.'; $('sit').textContent = p ? 'Save' : 'Open account'; $('buy').hidden = !p || p.chips >= START;
    $('leave').hidden = !p || now !== 'room'; $('leave').textContent = 'Close this account'; $('person').showModal(); if (!p) $('who').focus();
  }
  function keep() {
    const name = $('who').value.trim().slice(0, 10), same = name && find(name), say = (t) => { $('taken').textContent = t; };
    if (!name) return say('Type a name first.'); if (same && same !== asking) return say(`${same.name} already has an account with ${same.chips} chips. Pick that one, or use another name.`);
    let id; if (asking) { asking.name = name; id = asking.id; } else { id = S.next++; S.people.push({ id, name, chips: START, bet: 20, colour: quietest() }); } shut('kept', id);
  }
  function shut(what, id) { $('person').close(); save(); then?.(what, id); rooms[now].change?.(); }
  function wire() {
    document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
    $('sit').onclick = keep; $('who').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); keep(); } }); $('who').addEventListener('input', () => { $('taken').textContent = ''; });
    $('buy').onclick = () => { asking.chips = START; asking.bet ||= 20; shut('bought', asking.id); };
    $('leave').onclick = () => { if (!sure) { sure = true; $('leave').textContent = `Tap again to close it and lose ${asking.chips} chips`; return; } S.people = S.people.filter((p) => p !== asking); shut('closed', null); };
    let wait; const fit = () => { if (document.querySelector('dialog[open]')) return; clearTimeout(wait); wait = setTimeout(() => rooms[now].fit?.(), 120); };
    addEventListener('resize', fit); addEventListener('orientationchange', fit); screen.orientation?.addEventListener?.('change', fit);
    document.querySelectorAll('dialog').forEach((d) => d.addEventListener('close', () => setTimeout(fit, 300)));
  }
  // A chip with a name under it. With no id it offers to add someone.
  function token(id, { chosen, tap, hue } = {}) {
    const b = document.createElement('button'), house = id === HOUSE, p = house ? { name: 'House' } : get(id); b.type = 'button'; b.className = 'token' + (chosen ? ' chosen' : '');
    const face = document.createElement('span'); if (p) face.append(Art.chip(hue ?? (house ? BRASS : p.colour))); else { face.className = 'none'; face.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>'; }
    const name = document.createElement('b'); name.textContent = p ? p.name : 'New'; b.append(face, name); if (p && !house) { const n = document.createElement('small'); n.textContent = p.chips; b.append(n); }
    if (chosen !== undefined) b.ariaPressed = !!chosen; b.onclick = tap; return b;
  }
  // Fill a row without losing how far along it someone had scrolled
  function fill(row, items) { const at = row.scrollLeft; row.replaceChildren(...items); row.scrollLeft = at; }
  let lock; async function awake() { try { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } catch { /* not allowed here */ } }
  async function boot(kept) { load(kept); try { await Promise.all([document.fonts.load('700 25px Spartan'), document.fonts.load('15px Spartan')]); } catch { /* fallback face */ } wire(); open('room'); }
  return { S, START, LEAST, HOUSE, COLOUR, rooms, get, hues, save, open, frame, account, token, fill, awake, boot, idle: () => !!now && (rooms[now].idle?.() ?? true) && !document.querySelector('dialog[open]') };
})();
