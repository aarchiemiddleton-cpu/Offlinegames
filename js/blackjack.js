/* Blackjack rules only. Nothing here draws or animates.
   Six decks, dealer stands on every 17, blackjack pays 3 to 2, double on any two cards,
   split a pair once, split aces take one card each. */
const Blackjack = (() => {
  const worth = (c) => c.rank === 'A' ? 11 : 'JQK'.includes(c.rank) ? 10 : +c.rank;
  function total(cards) {
    let t = 0, aces = 0;
    for (const c of cards) { t += worth(c); if (c.rank === 'A') aces++; }
    while (t > 21 && aces) { t -= 10; aces--; }
    return t;
  }

  class Round {
    // bets: [{ seat, bet }] in the order they are dealt
    constructor(shoe, bets) {
      this.shoe = shoe; this.dealer = []; this.at = 0;
      this.hands = bets.map((b) => ({ seat: b.seat, bet: b.bet, cards: [], done: false, split: false }));
    }
    give(hand) { const card = this.shoe.draw(); hand.cards.push(card); return card; }
    // The opening deal, one card at a time
    opening() {
      const steps = [];
      for (let pass = 0; pass < 2; pass++) {
        for (const hand of this.hands) steps.push({ hand, card: this.give(hand), up: true });
        const card = this.shoe.draw(); this.dealer.push(card);
        steps.push({ hand: null, card, up: pass === 0 });
      }
      for (const hand of this.hands) if (this.natural(hand)) hand.done = true;
      return steps;
    }
    natural(hand) { return !hand.split && hand.cards.length === 2 && total(hand.cards) === 21; }
    get dealerNatural() { return this.dealer.length === 2 && total(this.dealer) === 21; }
    get dealerPeeks() { return worth(this.dealer[0]) >= 10; }
    get current() { return this.dealerNatural ? null : this.hands.find((h) => !h.done) || null; }
    of(seat) { return this.hands.filter((h) => h.seat === seat); }
    can(chips) {
      const h = this.current; if (!h) return {};
      const two = h.cards.length === 2, rich = chips >= h.bet;
      return { hit: true, stand: true, double: two && rich, split: two && rich && !h.split && worth(h.cards[0]) === worth(h.cards[1]) };
    }
    hit() { const h = this.current, card = this.give(h); if (total(h.cards) >= 21) h.done = true; return { hand: h, card }; }
    stand() { this.current.done = true; }
    double() { const h = this.current; h.bet *= 2; const card = this.give(h); h.done = true; return { hand: h, card }; }
    split() {
      const a = this.current, b = { seat: a.seat, bet: a.bet, cards: [a.cards.pop()], done: false, split: true };
      a.split = true; this.hands.splice(this.hands.indexOf(a) + 1, 0, b);
      const cards = [{ hand: a, card: this.give(a) }, { hand: b, card: this.give(b) }], aces = a.cards[0].rank === 'A';
      for (const h of [a, b]) if (aces || total(h.cards) === 21) h.done = true;
      return { a, b, cards };
    }
    // The dealer only draws when a hand still depends on it
    dealerDraw() {
      const live = this.hands.some((h) => total(h.cards) <= 21 && !this.natural(h));
      if (!live || total(this.dealer) >= 17) return null;
      const card = this.shoe.draw(); this.dealer.push(card); return card;
    }
    // back = chips returned to the player, stake included
    result(h) {
      const t = total(h.cards), d = total(this.dealer), mine = this.natural(h);
      if (t > 21) return { kind: 'bust', back: 0 };
      if (mine && !this.dealerNatural) return { kind: 'blackjack', back: h.bet * 2.5 };
      if (this.dealerNatural && !mine) return { kind: 'lose', back: 0 };
      if (d > 21 || t > d) return { kind: 'win', back: h.bet * 2 };
      return t === d ? { kind: 'push', back: h.bet } : { kind: 'lose', back: 0 };
    }
  }
  return { Round, total, worth };
})();
if (typeof module !== 'undefined') module.exports = Blackjack;
