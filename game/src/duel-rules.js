// duel-rules.js — how a Glass Harbor duel actually resolves: effective
// power (tide favour + counter wheel), playing cards and their keywords,
// the eight turn combos, the three-lane clash, flood wear and endings.
//
// Turn shape: you play into lanes, the keeper answers from their open
// hand, then every lane clashes at once. Lane power chews through the
// cards opposite; whatever overflows hits the keeper behind them
// (Guards step in front of the overflow). From turn 9 the flood rises
// and both keepers take growing wear, so no duel stalls forever.

import { suitCounters, keywordBase, keywordAmount, LANE_NAMES } from "./card-catalog.js";
import { drawCards, currentTide, beginPlayerTurn, findCard } from "./duel-state.js";

export const LANE_CAPACITY = 3;
export const FLOOD_START_TURN = 9;

export function otherSide(side) {
  return side === "player" ? "foe" : "player";
}

export function favouredBonus(state, side, card) {
  if (card.suit !== currentTide(state)) return 0;
  if (side === "player" && state.relics.includes("tide-compass")) return 3;
  if (side === "foe" && state.opponent.special === "tide-reader") return 3;
  return 2;
}

export function counterBonus(state, card) {
  if (card.lane < 0) return 0;
  const rivals = state.lanes[card.lane][otherSide(card.side)];
  return rivals.some((r) => suitCounters(card.suit, r.suit)) ? 1 : 0;
}

export function effectivePower(state, card) {
  let power = card.power + card.buffPower;
  power += favouredBonus(state, card.side, card);
  power += counterBonus(state, card);
  if (card.side === "foe" && state.opponent.special === "deep-tide" && card.suit === "tide") {
    power += 1;
  }
  return Math.max(0, power);
}

export function lanePower(state, laneIndex, side) {
  return state.lanes[laneIndex][side].reduce(
    (sum, card) => sum + effectivePower(state, card), 0);
}

export function cardCost(state, side, card) {
  let cost = card.cost;
  if (side === "player" && state.relics.includes("ninth-hour") &&
      !state.firstCardDiscountUsed) {
    cost = Math.max(0, cost - 2);
  }
  return cost;
}

export function canPlay(state, side, card, laneIndex) {
  if (state.result) return false;
  if (laneIndex < 0 || laneIndex > 2) return false;
  if (state.lanes[laneIndex][side].length >= LANE_CAPACITY) return false;
  return cardCost(state, side, card) <= state[side].energy;
}

export function damageKeeper(state, side, amount, events, source) {
  if (amount <= 0 || state.result) return;
  state[side].hp -= amount;
  if (side === "foe") state.stats.damageDealt += amount;
  if (side === "player") {
    state.stats.damageTaken += amount;
    state.stats.lowestHp = Math.min(state.stats.lowestHp, state.player.hp);
  }
  if (events) events.push({ type: "keeper-damage", side, amount, source: source || "" });
  checkDuelEnd(state, source);
}

export function healKeeper(state, side, amount, events) {
  const keeper = state[side];
  const healed = Math.min(amount, keeper.maxHp - keeper.hp);
  if (healed <= 0) return;
  keeper.hp += healed;
  if (events) events.push({ type: "keeper-heal", side, amount: healed });
}

export function checkDuelEnd(state, source) {
  if (state.result) return state.result;
  const playerDead = state.player.hp <= 0;
  const foeDead = state.foe.hp <= 0;
  if (!playerDead && !foeDead) return null;
  state.phase = "over";
  if (foeDead && !playerDead) {
    state.result = "win";
    state.cause = "You brought " + state.opponent.name + " to zero under a " +
      currentTide(state) + " tide.";
  } else if (playerDead && !foeDead) {
    state.result = "lose";
    state.cause = state.opponent.name + " emptied your lantern" +
      (source ? " with " + source : "") + ".";
  } else if (state.player.hp > state.foe.hp) {
    state.result = "win";
    state.cause = "Both lanterns guttered — yours burned a breath longer.";
  } else {
    state.result = "lose";
    state.cause = "Both lanterns guttered — the harbour kept the other one.";
  }
  state.log.push(state.result === "win" ? "VICTORY — " + state.cause : "DEFEAT — " + state.cause);
  return state.result;
}

function playedList(state, side) {
  if (!state.playedBySide) state.playedBySide = { player: [], foe: [] };
  if (!state.playedMark) state.playedMark = { player: 0, foe: 0 };
  if (state.playedMark[side] !== state.turn) {
    state.playedMark[side] = state.turn;
    state.playedBySide[side] = [];
    if (!state.combosBySide) state.combosBySide = { player: [], foe: [] };
    state.combosBySide[side] = [];
  }
  return state.playedBySide[side];
}

function fireCombo(state, side, comboId, name, events, apply) {
  if (!state.combosBySide) state.combosBySide = { player: [], foe: [] };
  if (state.combosBySide[side].includes(comboId)) return false;
  state.combosBySide[side].push(comboId);
  if (side === "player") {
    state.stats.combos += 1;
    if (comboId === "spectrum") state.stats.spectrum = true;
    if (comboId === "trio") state.stats.trio = true;
    if (comboId === "counter") state.stats.counterplays += 1;
    if (comboId === "ledger") state.stats.perfectLedger = true;
    if (state.relics.includes("market-purse")) healKeeper(state, "player", 1, events);
  }
  state.log.push((side === "player" ? "COMBO " : "Foe combo ") + name + "!");
  if (events) events.push({ type: "combo", side, comboId, name });
  apply();
  return true;
}

function checkCombos(state, side, justPlayed, events) {
  const played = playedList(state, side);
  const suits = played.map((c) => c.suit);
  const suitCounts = {};
  for (const suit of suits) suitCounts[suit] = (suitCounts[suit] || 0) + 1;
  const maxSuit = Math.max(0, ...Object.values(suitCounts));
  const distinctSuits = Object.keys(suitCounts).length;
  const costs = played.map((c) => c.cost);

  if (maxSuit >= 2) {
    fireCombo(state, side, "pair", "Suit Pair — draw 1", events,
      () => drawCards(state, side, 1, events));
  }
  if (maxSuit >= 3) {
    fireCombo(state, side, "trio", "Suit Trio — 3 damage", events,
      () => damageKeeper(state, otherSide(side), 3, events, "Suit Trio"));
  }
  if (distinctSuits >= 3) {
    fireCombo(state, side, "spectrum", "Full Spectrum — +2 oil", events,
      () => { state[side].energy += 2; });
  }
  const costSet = new Set(costs);
  const hasLadder = [...costSet].some((c) => costSet.has(c + 1) && costSet.has(c + 2));
  if (hasLadder) {
    fireCombo(state, side, "ladder", "Cost Ladder — heal 4", events,
      () => healKeeper(state, side, 4, events));
  }
  const twinCost = costs.find((c, i) => costs.indexOf(c) !== i);
  if (twinCost !== undefined) {
    fireCombo(state, side, "twins", "Twin Costs — both +1/+1", events, () => {
      for (const card of played.filter((c) => c.cost === twinCost)) {
        card.buffPower += 1;
        card.buffHealth += 1;
        card.health += 1;
        card.maxHealth += 1;
      }
    });
  }
  const favouredCount = suits.filter((s) => s === currentTide(state)).length;
  if (favouredCount >= 2) {
    fireCombo(state, side, "flood", "Riding the Tide — 2 damage", events,
      () => damageKeeper(state, otherSide(side), 2, events, "Riding the Tide"));
  }
  if (side === "player" && state.intent) {
    const intentCard = findCard(state, state.intent.uid);
    if (intentCard && suitCounters(justPlayed.suit, intentCard.suit)) {
      const amount = state.relics.includes("glass-lens") ? 3 : 2;
      fireCombo(state, side, "counter", "Counterplay — +" + amount + "/+" + amount, events, () => {
        justPlayed.buffPower += amount;
        justPlayed.buffHealth += amount;
        justPlayed.health += amount;
        justPlayed.maxHealth += amount;
      });
    }
  }
}

export function checkLedgerCombo(state, side, events) {
  const played = playedList(state, side);
  if (played.length > 0 && state[side].energy === 0) {
    fireCombo(state, side, "ledger", "Perfect Ledger — draw 1, heal 2", events, () => {
      drawCards(state, side, 1, events);
      healKeeper(state, side, 2, events);
    });
  }
}

function applyOnPlayKeywords(state, side, card, events) {
  for (const keyword of card.keywords) {
    const base = keywordBase(keyword);
    const amount = keywordAmount(keyword);
    if (base === "burn") {
      let damage = amount;
      if (side === "player" && state.relics.includes("ember-glove")) damage += 1;
      if (side === "foe" && state.opponent.special === "first-burn" &&
          !state.foeFirstCardPlayed) damage += 2;
      damageKeeper(state, otherSide(side), damage, events, card.name);
    } else if (base === "mend") {
      healKeeper(state, side, amount, events);
    } else if (base === "draw") {
      drawCards(state, side, amount, events);
    } else if (base === "surge") {
      state[side].energy += amount;
    } else if (base === "swift") {
      damageKeeper(state, otherSide(side), 1, events, card.name);
    } else if (base === "rally") {
      for (const ally of state.lanes[card.lane][side]) {
        if (ally.uid === card.uid) continue;
        ally.buffPower += 1;
        ally.buffHealth += 1;
        ally.health += 1;
        ally.maxHealth += 1;
      }
      if (side === "player" && state.relics.includes("bell-clapper")) {
        state.player.energy += 1;
      }
    }
  }
  if (side === "player" && card.keywords.includes("guard") &&
      state.relics.includes("thorn-brooch")) {
    card.health += 2;
    card.maxHealth += 2;
  }
}

export function playCard(state, side, uid, laneIndex, events) {
  const keeper = state[side];
  const handIndex = keeper.hand.findIndex((c) => c.uid === uid);
  if (handIndex < 0) return false;
  const card = keeper.hand[handIndex];
  if (!canPlay(state, side, card, laneIndex)) return false;

  keeper.energy -= cardCost(state, side, card);
  if (side === "player") state.firstCardDiscountUsed = true;
  keeper.hand.splice(handIndex, 1);
  card.lane = laneIndex;
  state.lanes[laneIndex][side].push(card);
  keeper.cardsPlayedTotal += 1;
  playedList(state, side).push(card);
  if (side === "player") {
    state.stats.cardsPlayed += 1;
    if (card.rarity === "legendary") state.stats.legendaryPlayed = true;
  }
  state.log.push((side === "player" ? "You play " : state.opponent.name + " plays ") +
    card.name + " to the " + LANE_NAMES[laneIndex] + ".");
  if (events) events.push({ type: "play", side, uid: card.uid, lane: laneIndex });

  applyOnPlayKeywords(state, side, card, events);
  if (side === "foe") state.foeFirstCardPlayed = true;
  checkCombos(state, side, card, events);
  checkDuelEnd(state, card.name);
  return true;
}

function damageLaneCards(state, laneIndex, side, amount, events) {
  // Front cards soak the clash first; Thornskin reflects to the rival keeper.
  let remaining = amount;
  const cards = state.lanes[laneIndex][side];
  for (const card of cards) {
    if (remaining <= 0) break;
    const dealt = Math.min(remaining, card.health);
    card.health -= dealt;
    remaining -= dealt;
    if (events) events.push({ type: "card-damage", uid: card.uid, amount: dealt, lane: laneIndex });
    if (dealt > 0 && card.keywords.includes("thorn")) {
      damageKeeper(state, otherSide(side), 1, events, card.name + "'s thorns");
    }
  }
}

function sweepDeadCards(state, events) {
  for (let laneIndex = 0; laneIndex < 3; laneIndex++) {
    for (const side of ["player", "foe"]) {
      const alive = [];
      for (const card of state.lanes[laneIndex][side]) {
        if (card.health <= 0) {
          card.lane = -1;
          state[side].discard.push(card.defId);
          state.log.push(card.name + " leaves the " + LANE_NAMES[laneIndex] + ".");
          if (events) events.push({ type: "card-death", uid: card.uid, lane: laneIndex, side });
        } else {
          alive.push(card);
        }
      }
      state.lanes[laneIndex][side] = alive;
    }
  }
}

function applyOverflow(state, laneIndex, attackingSide, excess, events) {
  if (excess <= 0) return;
  const defendingSide = otherSide(attackingSide);
  let remaining = excess;
  // Guards step in front of their keeper and soak the overflow.
  for (const card of state.lanes[laneIndex][defendingSide]) {
    if (remaining <= 0) break;
    if (!card.keywords.includes("guard")) continue;
    const dealt = Math.min(remaining, card.health);
    card.health -= dealt;
    remaining -= dealt;
    if (events) events.push({ type: "card-damage", uid: card.uid, amount: dealt, lane: laneIndex });
    state.log.push(card.name + " guards the " + LANE_NAMES[laneIndex] + " overflow.");
  }
  sweepDeadCards(state, events);
  if (remaining > 0) {
    state.log.push(LANE_NAMES[laneIndex] + " overflow: " + remaining + " to the " +
      (defendingSide === "player" ? "your lantern" : "foe lantern") + ".");
    if (events) events.push({ type: "lane-overflow", lane: laneIndex, side: defendingSide, amount: remaining });
    damageKeeper(state, defendingSide, remaining, events, LANE_NAMES[laneIndex]);
  }
}

export function resolveClash(state, events) {
  state.phase = "clash";
  const powers = [0, 1, 2].map((lane) => ({
    player: lanePower(state, lane, "player"),
    foe: lanePower(state, lane, "foe"),
  }));
  if (events) events.push({ type: "clash-start", powers });
  const healthBeforeClash = [0, 1, 2].map((lane) => ({
    player: state.lanes[lane].player.reduce((sum, c) => sum + Math.max(0, c.health), 0),
    foe: state.lanes[lane].foe.reduce((sum, c) => sum + Math.max(0, c.health), 0),
  }));

  for (let lane = 0; lane < 3; lane++) {
    damageLaneCards(state, lane, "foe", powers[lane].player, events);
    damageLaneCards(state, lane, "player", powers[lane].foe, events);
  }
  sweepDeadCards(state, events);

  for (let lane = 0; lane < 3; lane++) {
    // Overflow is the power left after chewing through the defending
    // cards' health — an empty lane lets everything through, a tanky
    // lane can hold the keeper safe even while losing the power race.
    if (powers[lane].player > powers[lane].foe) {
      const soaked = healthBeforeClash[lane].foe;
      applyOverflow(state, lane, "player",
        Math.max(0, powers[lane].player - soaked), events);
    } else if (powers[lane].foe > powers[lane].player) {
      const soaked = healthBeforeClash[lane].player;
      applyOverflow(state, lane, "foe",
        Math.max(0, powers[lane].foe - soaked), events);
    }
    if (state.result) return state.result;
  }

  if (state.turn >= FLOOD_START_TURN) {
    const flood = state.turn - FLOOD_START_TURN + 1;
    state.stats.floodReached = true;
    state.log.push("The flood rises — wear " + flood + " to both lanterns.");
    if (events) events.push({ type: "flood", amount: flood });
    if (!state.relics.includes("storm-anchor")) {
      damageKeeper(state, "player", flood, events, "the flood");
    }
    damageKeeper(state, "foe", flood, events, "the flood");
    for (const lane of state.lanes) {
      for (const side of ["player", "foe"]) {
        for (const card of lane[side]) {
          if (!card.keywords.includes("anchor")) card.health -= 1;
        }
      }
    }
    sweepDeadCards(state, events);
  }

  if (checkDuelEnd(state, "the clash")) return state.result;

  state.turn += 1;
  state.intent = null;
  beginPlayerTurn(state, false);
  state.log.push("Turn " + state.turn + " — tide favours " +
    currentTide(state).toUpperCase() + ".");
  return null;
}

export function duelGrade(state) {
  if (state.result !== "win") return "—";
  let score = state.player.hp * 2 + state.stats.combos * 6 +
    Math.max(0, 14 - state.turn) * 4 + state.stats.damageDealt;
  if (state.stats.lowestHp <= 5) score += 25;
  if (score >= 130) return "S";
  if (score >= 105) return "A";
  if (score >= 80) return "B";
  return "C";
}

export function duelScore(state) {
  return Math.max(0,
    state.stats.damageDealt * 10 +
    state.stats.combos * 45 +
    state.stats.counterplays * 30 +
    (state.result === "win" ? 400 + state.player.hp * 12 : 0) -
    Math.max(0, state.turn - 8) * 8);
}
