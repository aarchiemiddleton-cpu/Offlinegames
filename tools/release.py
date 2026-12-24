#!/usr/bin/env python3
"""Stamp a release. Run after ANY change to the game, before committing.

    python3 tools/release.py           rewrite the stamp and file list in sw.js
    python3 tools/release.py --check   say whether sw.js is up to date

Phones play from a saved copy and only fetch a new one when the stamp in sw.js changes.
Every file the game needs must be in the list, or that file is missing with no signal.
"""
import hashlib, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOP = {'index.html', 'style.css', 'manifest.webmanifest'}          # game files at the top level
FOLDERS = ('js', 'fonts', 'img', 'sounds')                         # and everything inside these

def files():
    top = [p for p in ROOT.iterdir() if p.name in TOP or (p.name.startswith('icon-') and p.suffix == '.png')]
    deep = [p for f in FOLDERS if (ROOT / f).is_dir() for p in (ROOT / f).rglob('*') if p.is_file() and not p.name.startswith('.')]
    return sorted(p.relative_to(ROOT).as_posix() for p in top + deep)

def stamped(text):
    names = files()
    stamp = hashlib.sha256(b''.join((ROOT / n).read_bytes() for n in names)).hexdigest()[:10]
    saved = json.dumps(['./'] + [n for n in names if n != 'index.html'], indent=2)
    text, a = re.subn(r"const VERSION = 'blackjack-[^']*';", f"const VERSION = 'blackjack-{stamp}';", text, count=1)
    text, b = re.subn(r'const FILES = \[.*?\];', lambda _: f'const FILES = {saved};', text, count=1, flags=re.S)
    if not (a and b): sys.exit('sw.js no longer has the VERSION and FILES lines this tool fills in')
    return text, stamp

def main():
    sw = ROOT / 'sw.js'; now = sw.read_text(); new, stamp = stamped(now)
    if '--check' in sys.argv:
        if now != new: sys.exit('sw.js is out of date: run python3 tools/release.py')
        print('sw.js is up to date:', stamp); return
    sw.write_text(new); print('unchanged:' if now == new else 'stamped:', stamp)

if __name__ == '__main__': main()
