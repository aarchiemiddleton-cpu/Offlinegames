/* Shared by every game: cards, the shoe and saved data. Knows nothing about blackjack. */
const Cards = (() => {
  const SUITS = ['s', 'h', 'c', 'd'], RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const NAMES = { s: 'spades', h: 'hearts', c: 'clubs', d: 'diamonds' };

  // Unbiased whole number from 0 to n - 1
  function random(n) {
    const box = new Uint32Array(1), limit = Math.floor(4294967296 / n) * n;
    do crypto.getRandomValues(box); while (box[0] >= limit);
    return box[0] % n;
  }

  class Shoe {
    constructor(decks) { this.decks = decks; this.shuffle(); }
    shuffle() {
      this.cards = [];
      for (let d = 0; d < this.decks; d++) for (const suit of SUITS) for (const rank of RANKS) this.cards.push({ rank, suit });
      for (let i = this.cards.length - 1; i > 0; i--) { const j = random(i + 1); [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]]; }
    }
    get low() { return this.cards.length < this.decks * 52 * 0.25; }
    draw() { if (!this.cards.length) this.shuffle(); return this.cards.pop(); }
  }

  const Saved = {
    read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
    write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: play on without saving */ } }
  };
  return { Shoe, Saved, random, name: (c) => c.rank + ' of ' + NAMES[c.suit] };
})();
if (typeof module !== 'undefined') module.exports = Cards;
