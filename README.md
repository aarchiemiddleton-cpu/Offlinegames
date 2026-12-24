# Club games

Play it: https://archie-club-games.vercel.app

Blackjack (one to five players) and Sumo (two players, or against the house) for people sharing one phone, with one set of chips across both. Works offline once added to the Home Screen.

The site is plain files with no build step: `index.html` is the page, `js/` the games, `sw.js` saves a copy to the phone for offline play.

`sw.js` holds a version stamp made from the files. Phones only fetch an update when that stamp changes, so change it with every release.

Every push to `main` goes live on Vercel automatically.
