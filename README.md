# Club games

Play it: https://archie-club-games.vercel.app

Blackjack (one to five players) and Sumo (two players, or against the house) for people sharing one phone, with one set of chips across both. Works offline once added to the Home Screen.

The site is plain files with no build step: `index.html` is the page, `js/` the games, `sw.js` saves a copy to the phone for offline play.

Phones only fetch an update when the stamp in `sw.js` changes, so run `python3 tools/release.py` with every release.

To check the game: `pip install -r tests/requirements.txt`, then `python3 tests/run.py`. How it all works is in `CLAUDE.md`, and what comes next is in `docs/games.md`.

Every push to `main` goes live on Vercel automatically.
