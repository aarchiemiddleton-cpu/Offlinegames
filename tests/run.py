#!/usr/bin/env python3
"""Plays the game in a real browser and checks it.

    pip install -r tests/requirements.txt
    python3 tests/run.py                 everything
    python3 tests/run.py accounts sumo   just those
    python3 tests/run.py pictures        screenshots into tests/out/ to look at

Checks: stamp, accounts, blackjack, sumo, offline, update, pictures
"""
import functools, http.server, json, os, pathlib, random, re, shutil, subprocess, sys, tempfile, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'
KEY = 'club-blackjack-v1'
NAMES = ['Archie', 'Sam', 'Priya', 'Dee', 'Eli', 'Jo', 'Mo']

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-cache'); super().end_headers()

class Site:
    """The game on a local address, until closed."""
    def __init__(self, folder=ROOT):
        self.s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(folder)))
        threading.Thread(target=self.s.serve_forever, daemon=True).start(); self.url = f'http://localhost:{self.s.server_port}/'
    def close(self): self.s.shutdown(); self.s.server_close()

def launch(p):
    try: return p.chromium.launch()
    except Exception:
        chrome = os.environ.get('CHROME_PATH') or shutil.which('google-chrome') or shutil.which('chromium')
        if not chrome: raise
        return p.chromium.launch(executable_path=chrome)

def people(n, chips=(480, 350, 500, 615, 455, 700, 20)):
    return {'people': [{'id': i + 1, 'name': NAMES[i], 'chips': chips[i], 'bet': [20, 50, 20, 100, 40, 20, 20][i], 'colour': [0, 1, 2, 3, 4, 6, 7][i]} for i in range(n)], 'next': n + 1, 'sound': False}

def phone(b, url, data=None, w=390, h=844, notch=False, fast=False):
    """A phone with this save on it. fast squeezes every pause in the game."""
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2); g = c.new_page(); g.errs = []
    g.on('pageerror', lambda e: g.errs.append(str(e)))
    # Service workers off here, so tests never read an old saved copy
    g.add_init_script("delete Navigator.prototype.serviceWorker")
    if data: g.add_init_script(f"if(!localStorage.getItem('{KEY}'))localStorage.setItem('{KEY}',JSON.stringify({json.dumps(data)}))")
    if notch: g.add_init_script("addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='#safe{padding:59px 0 34px!important}';document.head.append(s)})")
    if fast: g.add_init_script("const st=setTimeout;window.setTimeout=(f,m,...a)=>st(f,m/25,...a)")
    g.goto(url); g.wait_for_timeout(700); return g

def saved(g): return json.loads(g.evaluate(f"localStorage.getItem('{KEY}')"))
def chips(g): return {p['name']: p['chips'] for p in saved(g)['people']}
def texts(g, sel): return g.eval_on_selector_all(sel, 'e=>e.map(x=>x.textContent)')
def rig(g, cards): g.evaluate("a=>{const q=a.split(' ').map(x=>({rank:x.slice(0,-1),suit:x.slice(-1)}));Cards.Shoe.prototype.draw=function(){return q.length?q.shift():this.cards.pop()}}", cards)

def seat(g, n):
    g.click('#playCards'); g.wait_for_timeout(250); g.click(f'#many button:nth-child({n})')
    while g.is_disabled('#begin'): g.click('#roster .token:not(.chosen) >> nth=0')
    g.click('#begin'); g.wait_for_timeout(500)

def expect(what, got, want=True):
    if got != want: raise AssertionError(f'{what}: got {got!r}, wanted {want!r}')

# ---------------------------------------------------------------- checks

def stamp(b):
    r = subprocess.run([sys.executable, str(ROOT / 'tools' / 'release.py'), '--check'], capture_output=True, text=True)
    expect('release stamp ' + (r.stdout + r.stderr).strip(), r.returncode, 0)

def accounts(b):
    site = Site()
    # A save from before accounts existed, with a sumo match left open: seats become accounts and the stake comes back
    g = phone(b, site.url, {'seats': [{'name': 'Archie', 'chips': 440, 'bet': 20}, None, {'name': 'Sam', 'chips': 350, 'bet': 50}, {'name': 'sam', 'chips': 90, 'bet': 10}, None], 'sound': False, 'sumo': {'near': 0, 'far': 5, 'stake': 60}, 'pot': {'who': [0], 'stake': 60}})
    expect('old save', chips(g), {'Archie': 500, 'Sam': 350, 'sam 2': 90}); expect('stake returned once', saved(g)['pot'], None); g.context.close()
    # A new phone
    g = phone(b, site.url); g.click('#playCards'); g.wait_for_timeout(250); g.click('#many button:nth-child(2)')
    for n in ('Archie', 'Sam'): g.click('#roster .token:last-child'); g.wait_for_timeout(250); g.fill('#who', n); g.press('#who', 'Enter'); g.wait_for_timeout(250)
    expect('new accounts', chips(g), {'Archie': 500, 'Sam': 500})
    g.click('#roster .token:last-child'); g.wait_for_timeout(250); g.fill('#who', ' sam '); g.click('#sit'); expect('same name refused', 'already has an account' in g.inner_text('#taken')); g.click('#person [data-close]')
    g.reload(); g.wait_for_timeout(700); expect('kept after closing the app', chips(g), {'Archie': 500, 'Sam': 500}); expect('errors', g.errs, []); g.context.close(); site.close()

PLAY = """(a)=>{const v=s=>[...document.querySelectorAll(s)],m=document.querySelector('#medal');if(m.classList.contains('show')&&!m.disabled){const r={k:m.textContent,notes:v('.view.small.show').map(e=>[...e.firstChild.children].map(x=>x.textContent))};m.click();return r}
 const n=v('.view.big.show nav:not(.wait) button:not([hidden])');if(n.length){const t=n.find(x=>x.textContent=='Split')||n[Math.floor(a*n.length)];t.click();return{k:t.textContent}}return{k:''}}"""

def blackjack(b):
    """Random play at every table size: what each player is told they won must match what their account gained."""
    site = Site()
    for n in range(1, 6):
        random.seed(n); g = phone(b, site.url, people(5, [5000] * 7), h=780, fast=True); seat(g, n); rounds = idle = 0; before = chips(g)
        while rounds < 15:
            o = g.evaluate(PLAY, random.random()); idle = 0 if o['k'] else idle + 1; expect(f'{n} players still moving', idle < 300)
            if o['k'] == 'Deal': before = chips(g)
            if o['k'] == 'Next hand':
                rounds += 1; g.wait_for_timeout(60); gain = sum(chips(g).values()) - sum(before.values())
                said = sum((1 if m[1] == 'Won' else -1) * int(m[2]) for x in o['notes'] for y in x if (m := re.fullmatch(r'(Won|Lost) (\d+)', y)))
                expect(f'{n} players, round {rounds} payout', gain, said)
            g.wait_for_timeout(12)
        expect('errors', g.errs, []); expect('cards cleared', g.evaluate("document.querySelectorAll('.card').length") < 30); g.context.close()
    # Fixed hands: a win and the 3 to 2 blackjack
    g = phone(b, site.url, people(1, [500] * 7), fast=True); seat(g, 1); rig(g, 'As 9h Kd 9c'); g.click('#medal')
    g.wait_for_function("document.querySelector('#medal').textContent=='Next hand'&&document.querySelector('#medal').classList.contains('show')", timeout=20000); g.click('#medal'); g.wait_for_timeout(300)
    expect('blackjack pays 3 to 2 on 20', chips(g), {'Archie': 530}); g.context.close(); site.close()

T = 'Club.rooms.sumo.test'
def sumo(b):
    site = Site(); g = phone(b, site.url, people(2, [500] * 7)); g.click('#playSumo'); g.wait_for_timeout(300); g.click('#fight'); g.wait_for_timeout(200)
    expect('stakes taken', chips(g), {'Archie': 480, 'Sam': 480}); expect('match blocks updates', g.evaluate('Club.idle()'), False)
    g.evaluate(T + '.wins=[2,0]'); g.evaluate(f'{T}.press(0);{T}.press(1)'); g.wait_for_function(T + ".state=='fight'")
    g.evaluate(f"const m={T}.bout.men[1];m.x=0;m.y=-172;m.vy=-300"); g.wait_for_selector('#sheet:not([hidden])', timeout=9000)
    expect('winner paid', chips(g), {'Archie': 520, 'Sam': 480}); g.click('#sheetDo button:first-child'); g.wait_for_timeout(300); expect('rematch staked', chips(g), {'Archie': 500, 'Sam': 460})
    g.reload(); g.wait_for_timeout(700); expect('app closed mid-match: stakes back', chips(g), {'Archie': 520, 'Sam': 480}); expect('errors', g.errs, []); g.context.close(); site.close()
    if shutil.which('node'): print(subprocess.run(['node', str(ROOT / 'tests' / 'sumo_balance.js')], capture_output=True, text=True, check=True).stdout.rstrip())

def offline(b):
    site = Site(); c = b.new_context(viewport={'width': 390, 'height': 844}); g = c.new_page(); g.goto(site.url)
    g.evaluate(f"localStorage.setItem('{KEY}',JSON.stringify({json.dumps(people(2))}))"); g.evaluate('navigator.serviceWorker.ready.then(()=>1)'); g.wait_for_timeout(700); g.close()
    site.close(); c.set_offline(True); errs = []; g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.on('requestfailed', lambda r: errs.append(r.url)); g.goto(site.url); g.wait_for_timeout(900)
    expect('accounts offline', chips(g), {'Archie': 480, 'Sam': 350})
    for name in g.evaluate("Object.keys(Club.rooms).filter(r=>r!='room')"): g.evaluate('n=>Club.open(n)', name); g.wait_for_timeout(400); g.evaluate("Club.open('room')"); g.wait_for_timeout(200)
    seat(g, 1); g.click('#medal'); g.wait_for_timeout(2500); expect('cards dealt offline', g.evaluate("document.querySelectorAll('.card').length") >= 4); expect('nothing missing offline', errs, []); c.close()

def update(b):
    """A new release reaches an installed phone by itself, but never in the middle of a hand, and chips survive."""
    d = pathlib.Path(tempfile.mkdtemp()) / 'site'; shutil.copytree(ROOT, d, ignore=shutil.ignore_patterns('.git', 'tests', 'node_modules')); site = Site(d)
    c = b.new_context(viewport={'width': 390, 'height': 844}); g = c.new_page(); g.goto(site.url); g.evaluate(f"localStorage.setItem('{KEY}',JSON.stringify({json.dumps(people(1))}))"); g.evaluate('navigator.serviceWorker.ready.then(()=>1)'); g.wait_for_timeout(600); g.close()
    g = c.new_page(); g.goto(site.url); g.wait_for_timeout(700); seat(g, 1); rig(g, '10h 9s 9d 9c'); g.click('#medal'); g.wait_for_timeout(400)
    f = d / 'index.html'; f.write_text(f.read_text().replace('<title>Club games', '<title>New version')); subprocess.run([sys.executable, str(d / 'tools' / 'release.py')], check=True, capture_output=True)
    g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_selector('#stage nav:not(.wait) button:visible', timeout=15000); g.wait_for_timeout(3000)
    expect('hand not interrupted', g.title(), 'Club games'); g.click('.view.big.show button[data-a=stand]'); g.wait_for_function("document.querySelector('#medal').textContent=='Next hand'&&document.querySelector('#medal').classList.contains('show')", timeout=20000); g.click('#medal')
    g.wait_for_function("document.title=='New version'", timeout=9000); g.wait_for_timeout(700); expect('chips kept', chips(g), {'Archie': 500}); c.close(); site.close(); shutil.rmtree(d.parent)

def pictures(b):
    """Every screen on a tall phone with a notch and on a short one. Look at these after any visual change."""
    OUT.mkdir(exist_ok=True); site = Site()
    for tag, w, h, notch in (('tall', 390, 844, True), ('short', 375, 620, False)):
        g = phone(b, site.url, people(4), w, h, notch); g.wait_for_timeout(1500); shot = lambda n: g.screenshot(path=str(OUT / f'{tag}-{n}.png')); shot('room')
        g.click('#playCards'); g.wait_for_timeout(500); shot('blackjack-setup'); g.click('#planExit'); g.wait_for_timeout(200); g.click('#playSumo'); g.wait_for_timeout(500); shot('sumo-setup'); g.click('#fight'); g.wait_for_timeout(500); shot('sumo'); g.context.close()
        for n in range(1, 6):
            g = phone(b, site.url, people(5), w, h, notch); seat(g, n); shot(f'blackjack-{n}'); rig(g, ' '.join(['8s', '7h', '9d', '6c'] * 5)); g.click('#medal'); g.wait_for_selector('#stage nav:not(.wait) button:visible', timeout=25000); g.wait_for_timeout(500); shot(f'blackjack-{n}-turn'); expect('errors', g.errs, []); g.context.close()
    site.close(); print('  saved in', OUT.relative_to(ROOT))

CHECKS = dict(stamp=stamp, accounts=accounts, blackjack=blackjack, sumo=sumo, offline=offline, update=update, pictures=pictures)
if __name__ == '__main__':
    names = sys.argv[1:] or list(CHECKS); bad = [n for n in names if n not in CHECKS]
    if bad: sys.exit(f'No check called {", ".join(bad)}. There is: {", ".join(CHECKS)}')
    failed = 0
    with sync_playwright() as p:
        b = launch(p)
        for n in names:
            try: CHECKS[n](b); print('PASS', n, flush=True)
            except Exception as e: failed += 1; print('FAIL', n, '-', e, flush=True)
        b.close()
    sys.exit(1 if failed else 0)
