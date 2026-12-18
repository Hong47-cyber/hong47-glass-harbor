// duel-state.js — building a duel: decks, opening hands, the tide
// forecast, and the plain data shape every other module reads.
//
// A duel is open-hand: both hands live face-up in the state and on the
// table. The puzzle is never "what do they hold?" but "the tide favours
// Ember next turn and their intent is a Thorn in the Night Market —
// what exactly do I play, and where?"

import { makeRng, shuffle, pick, weightedPick } from "./rng.js";
import { CARD_CATALOG, CARD_BY_ID, SUIT_ORDER } from "./card-catalog.js";
import { OPPONENTS } from "./harbor-roster.js";

let nextUid = 1;

export function makeCardInstance(defId, side) {
  const def = CARD_BY_ID[defId];
  return {
    uid: nextUid++,
    defId,
    name: def.name,
    suit: def.suit,
    cost: def.cost,
    power: def.power,
    health: def.health,
    maxHealth: def.health,
    keywords: def.keywords.slice(),
    rarity: def.rarity,
    text: def.text,
    motif: def.motif,
    side,
    lane: -1,
    buffPower: 0,
    buffHealth: 0,
    shieldUsed: false,
  };
}

const RARITY_WEIGHT = { common: 10, rare: 6, epic: 3, legendary: 1 };

function drawFromPool(rng, suits, size, rarityBoost) {
  const pool = CARD_CATALOG.filter((c) => suits.includes(c.suit));
  const ids = [];
  const counts = new Map();
  let guard = 0;
  while (ids.length < size && guard++ < 4000) {
    const def = weightedPick(rng, pool.map((c) => [
      c,
      RARITY_WEIGHT[c.rarity] * (c.rarity === "common" ? 1 : rarityBoost),
    ]));
    const seen = counts.get(def.id) || 0;
    if (seen >= 2) continue; // at most two copies of any named card
    counts.set(def.id, seen + 1);
    ids.push(def.id);
  }
  return ids;
}

export function buildPlayerDeck(rng, draftPicks) {
  if (draftPicks && draftPicks.length) {
    // Drafted cards come in pairs: 12 picks become a 24-card deck.
    return shuffle(rng, draftPicks.concat(draftPicks));
  }
  // The starter keeper deck: six cards of every suit, cost curve 1-7.
  return shuffle(rng, drawFromPool(rng, SUIT_ORDER, 24, 1));
}

export function buildFoeDeck(rng, opponent, ladderIndex) {
  // Later keepers draw from richer rarity pools.
  const boost = 1 + ladderIndex * 0.35;
  const ids = drawFromPool(rng, opponent.suits, 18, boost);
  const splash = drawFromPool(rng, SUIT_ORDER.filter((s) => !opponent.suits.includes(s)), 6, boost);
  return shuffle(rng, ids.concat(splash));
}

function makeKeeper(hp) {
  return {
    hp, maxHp: hp,
    energy: 0, maxEnergy: 0,
    hand: [], deck: [], discard: [],
    cardsPlayedTotal: 0,
  };
}

export function drawCards(state, side, count, events) {
  const keeper = state[side];
  for (let i = 0; i < count; i++) {
    if (keeper.hand.length >= 8) {
      state.log.push(side === "player" ? "Your hand is full — draw skipped." : "Foe hand full.");
      return;
    }
    if (keeper.deck.length === 0) {
      // Fatigue: the harbour itself starts collecting.
      keeper.hp -= 2;
      state.log.push((side === "player" ? "Your" : "Foe") + " deck is empty — fatigue 2.");
      if (events) events.push({ type: "fatigue", side, amount: 2 });
      continue;
    }
    const defId = keeper.deck.pop();
    const card = makeCardInstance(defId, side);
    keeper.hand.push(card);
    if (events) events.push({ type: "draw", side, uid: card.uid });
  }
}

export function tideSequence(rng, length) {
  // A forecast with no immediate repeats, so planning ahead matters.
  const seq = [];
  let previous = null;
  for (let i = 0; i < length; i++) {
    let suit = pick(rng, SUIT_ORDER);
    if (suit === previous) suit = pick(rng, SUIT_ORDER.filter((s) => s !== previous));
    seq.push(suit);
    previous = suit;
  }
  return seq;
}

export function createDuel(options) {
  const {
    mode = "quick",
    seed = 1,
    opponentIndex = 0,
    relics = [],
    draftPicks = null,
    playerHpCarry = null,
    foeHpBonus = 0,
  } = options;
  const opponent = OPPONENTS[opponentIndex];
  const rng = makeRng(seed);
  const hasRelic = (id) => relics.includes(id);

  const playerMaxHp = 34 + (hasRelic("salt-heart") ? 6 : 0);
  const state = {
    mode,
    seed,
    rng,
    opponent,
    opponentIndex,
    relics: relics.slice(),
    turn: 1,
    phase: "play", // play -> foe -> clash -> play ... -> over
    player: makeKeeper(playerHpCarry === null ? playerMaxHp : Math.min(playerHpCarry, playerMaxHp)),
    foe: makeKeeper(opponent.hp + foeHpBonus),
    lanes: [0, 1, 2].map(() => ({ player: [], foe: [] })),
    tide: tideSequence(rng, 40),
    playedThisTurn: [],
    combosFiredThisTurn: [],
    intent: null,
    log: [],
    stats: {
      damageDealt: 0, damageTaken: 0, combos: 0, counterplays: 0,
      cardsPlayed: 0, lowestHp: playerMaxHp, floodReached: false,
      legendaryPlayed: false, perfectLedger: false, spectrum: false, trio: false,
    },
    result: null,
    cause: "",
    firstCardDiscountUsed: false,
    foeFirstCardPlayed: false,
  };
  state.player.maxHp = playerMaxHp;
  if (playerHpCarry !== null) state.stats.lowestHp = state.player.hp;

  state.player.deck = buildPlayerDeck(rng, draftPicks);
  state.foe.deck = buildFoeDeck(rng, opponent, opponentIndex);

  drawCards(state, "player", 5);
  // The keeper opens with six: you move first and read their intent,
  // so the harbour spots them a card.
  drawCards(state, "foe", 6);
  if (hasRelic("ledger-quill")) drawCards(state, "player", 1);

  if (opponent.special === "thorn-wall") {
    for (let lane = 0; lane < 3; lane++) {
      const bramble = makeCardInstance("thorn-1", "foe");
      bramble.lane = lane;
      state.lanes[lane].foe.push(bramble);
    }
    state.log.push("Widow Briar's brambles already hold every lane.");
  }

  beginPlayerTurn(state, true);
  state.log.push(opponent.name + " shows their hand. The tide favours " +
    state.tide[0].toUpperCase() + " this turn.");
  return state;
}

export function currentTide(state) {
  return state.tide[Math.min(state.turn - 1, state.tide.length - 1)];
}

export function tideForecast(state, count) {
  const start = state.turn - 1;
  return state.tide.slice(start, start + count);
}

export function energyForTurn(turn) {
  // Lantern oil grows 3, 4, 5, 6, 6, 7, 8, 8... so big legends arrive
  // around the flood, not on turn three.
  return Math.min(8, 2 + Math.ceil(turn * 0.8));
}

export function beginPlayerTurn(state, firstTurn) {
  state.phase = "play";
  state.playedThisTurn = [];
  state.combosFiredThisTurn = [];
  state.player.maxEnergy = energyForTurn(state.turn);
  state.player.energy = state.player.maxEnergy +
    (state.relics.includes("brass-lamp") && firstTurn ? 1 : 0);
  if (!firstTurn) drawCards(state, "player", 1);
  if (state.relics.includes("menders-kit") && !firstTurn) {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
  }
}

export function beginFoeTurn(state) {
  state.phase = "foe";
  state.foe.maxEnergy = energyForTurn(state.turn);
  state.foe.energy = state.foe.maxEnergy;
  if (state.opponent.special === "extra-oil") state.foe.energy += 1;
  if (state.opponent.special === "hot-start" && state.turn === 1) state.foe.energy = 5;
  if (state.turn > 1) {
    drawCards(state, "foe", 1);
    if (state.opponent.special === "double-draw" && state.turn <= 3) drawCards(state, "foe", 1);
  }
}

export function findCard(state, uid) {
  for (const side of ["player", "foe"]) {
    const inHand = state[side].hand.find((c) => c.uid === uid);
    if (inHand) return inHand;
  }
  for (const lane of state.lanes) {
    for (const side of ["player", "foe"]) {
      const onBoard = lane[side].find((c) => c.uid === uid);
      if (onBoard) return onBoard;
    }
  }
  return null;
}

export function boardCount(state, side) {
  return state.lanes.reduce((sum, lane) => sum + lane[side].length, 0);
}
