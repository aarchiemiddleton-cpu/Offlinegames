# The club

Offline games for people sharing one iPhone laid flat on a table. Live at https://archie-club-games.vercel.app and installed from Safari with Add to Home Screen.

Games so far: **Blackjack** (1 to 5 players against the dealer) and **Sumo** (2 players, or 1 against the house). What comes next is in `docs/games.md`; read it before starting a game.

## Never break these

1. **The save key is `club-blackjack-v1`.** Changing it, or the shape of what is saved without converting old saves, wipes everyone's names and chips. `Club.load` in `js/club.js` already converts one older shape; add to it, never remove.
2. **Run `python3 tools/release.py` after any change to the game.** Phones play from a saved copy and only fetch a new one when the stamp in `sw.js` changes. The tool also lists every file to save for offline play. The cache prefix `blackjack-` stays.
3. **Everything works with no signal.** No CDNs, web fonts, analytics or outside requests. New files go in `js/`, `fonts/`, `img/` or `sounds/`, or the release tool will not see them.
4. **The live address stays the same.** Saves belong to the address.
5. **Merging to `main` puts it live.** Work on a branch. Merge only when the owner has said yes to that change.
6. This repo is public: no personal details, keys or private notes.

## Working with the owner

- He works from his phone and judges by look and feel. Lead with what he will see and feel, and leave files and functions out unless he asks.
- Keep replies compact but complete: what changed, how to try it, what is untested, one question at most.
- For anything visual, show 3 or 4 designs as pictures on the real table and let him choose before building it in. He likes comparing.
- Get a rough version playable early. Feel comes before polish, and only he can judge it on a real phone.
- When he asks for a change, change that and leave the rest alone.
- Say plainly what has not been checked. A real iPhone never has been, by you.
- Give him the Vercel preview link for the branch to try. It may ask him to sign in to Vercel. Chips there are separate from the live game.

## The look (decided, do not drift)

- A luxury club at night: lamplit green baize, walnut rail, brass and gold foil, deep red. `Art.foil` is the gold.
- **League Spartan everywhere**, regular and bold, bundled in `fonts/` as `Spartan`. Sentence case, except the CLUB sign and the engraved DEAL and NEXT HAND plates.
- Everything belongs on a casino table. The sumo ring is a roulette wheel.
- Movement is smooth and has weight: cards slide and turn, chips stack. Nothing snaps into place.
- Nothing decorative may distract from play. Things thrown into the sumo ring were removed for this.
- Pictures are drawn in code on canvas (`js/art.js`, `js/paint.js`) and sounds are made with WebAudio. No image or sound files so far.
- Respect `prefers-reduced-motion`.

## How it is played

- Phone flat, portrait. Players sit round it, so anything a player reads faces that player.
- Two-player games: near end and far end, one thumb each, both at once. Touch targets of 44px or more, well clear of the home bar.
- One purse of chips across every game. Accounts are by name, start on 500, smallest bet 10, and can top up to 500 when low.
- Bets come out of accounts when play starts and are paid at the end. If the app closes mid-match, stakes go back.
- No real money, ever.

## How it is built

Plain HTML, CSS and JavaScript. No framework, no build step, no packages in the game. Scripts load in order from `index.html` and share globals.

| File | What it does |
|---|---|
| `js/cards.js` | `Cards`: shoe, fair shuffle, `Cards.Saved` (reads and writes the save) |
| `js/blackjack.js` | `Blackjack`: rules only, nothing drawn |
| `js/bout.js` | `Sumo`: physics and the computer wrestler, nothing drawn. All tuning is in `FEEL` |
| `js/club.js` | `Club`: accounts, chips, save, moving between rooms, fitting the phone |
| `js/art.js` | `Art`: felt, cards, chips, shoe, brass plates |
| `js/paint.js` | `Paint`: the sumo ring, wrestlers and end panels |
| `js/room.js` | Front room and the bulb sign |
| `js/table.js` | Blackjack table, seating and dealing |
| `js/sumo.js` | Sumo screen: thumbs, stakes, match flow, sounds |
| `sw.js` | Offline copy and updates. Stamped by `tools/release.py` |

Keep rules and physics in their own file with no drawing, so they can be tested without a browser.

### Adding a game called `x`

1. `<main id="x">` in `index.html`, and its scripts after `js/club.js`, `js/art.js` and `js/paint.js`.
2. In `style.css`, add `body[data-view=x] #x` to the rule that shows the current room, and `#x` to the `#room,#sumo` layout rule.
3. Register it: `Club.rooms.x = { open, close, fit, change, idle }`. `close` must stop loops and return open stakes. `change` runs when accounts change. `idle` returns false during play, so an update never interrupts.
4. Use `Club.frame(el, leastHeight, widest)` to fit the phone, and its `spot(event)` for touches. It handles notches and a flat phone that thinks it has been turned.
5. `Club.token`, `Club.fill`, `Club.hues` and `Club.account` make the player pickers. Copy how `js/sumo.js` uses them.
6. **`Club.load` only restores settings it knows about.** Anything new you save on `Club.S` needs a line there or it is lost on the next open.
7. Stakes: `S.pot = { who, stake }` while a match is open. `payOut` in `js/sumo.js` settles it. When a second game needs stakes, move that into `Club` and share it.
8. The front room is laid out for **two** games (`#games` in `style.css`, `head` in `js/room.js`). A third needs that screen redesigned, on short phones too. Show him options.
9. Add a check to `tests/run.py` and its screens to `pictures`.

## Checking

```
pip install -r tests/requirements.txt     # once per session; uses the Chrome already installed
python3 tests/run.py                      # all checks, about two minutes
python3 tests/run.py pictures             # screenshots into tests/out/
```

All checks pass before anything is merged. After a visual change, open the screenshots and look at them. After a sumo change, compare the balance numbers printed by `tests/run.py sumo`.

## Releasing

1. `python3 tools/release.py`
2. `python3 tests/run.py`
3. Commit to a branch, push, open a pull request, and give him the preview link.
4. When he says yes, merge. Vercel puts it live in under a minute, and phones update themselves between hands.
