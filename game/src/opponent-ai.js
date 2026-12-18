// opponent-ai.js — how keepers choose plays from their open hand, how
// the foe's intent is telegraphed before your turn, and the autopilot
// that play-tests whole duels headlessly (win path and loss path).
//
// The AI scores every affordable card in every lane: raw power, tide
// favour, counter-wheel bonus, keyword value, lane swing (turning a
// losing lane into overflow, or plugging a leak), combo potential and
// cost efficiency. Skill controls blunder rate; greed controls how hard
// it chases direct keeper damage over board control.

import { nextFloat, pick } from "./rng.js";
import { suitCounters, keywordBase, keywordAmount } from "./card-catalog.js";
import { createDuel, beginFoeTurn, currentTide, energyForTurn } from "./duel-state.js";
import {
  canPlay, cardCost, lanePower, playCard, checkLedgerCombo,
  resolveClash, favouredBonus, otherSide,
} from "./duel-rules.js";

function keywordValue(card, greed) {
  let value = 0;
  for (const keyword of card.keywords) {
    const base = keywordBase(keyword);
    const amount = keywordAmount(keyword);
    if (base === "burn") value += amount * (1.1 + greed);
    else if (base === "swift") value += 0.8 + greed;
    else if (base === "mend") value += amount * 0.55;
    else if (base === "draw") value += amount * 1.6;
    else if (base === "surge") value += amount * 1.1;
    else if (base === "rally") value += 1.4;
    else if (base === "guard") value += 1.2;
    else if (base === "thorn") value += 0.9;
    else if (base === "anchor") value += 0.7;
  }
  return value;
}

export function scorePlay(state, side, card, laneIndex, greed) {
  const rivals = state.lanes[laneIndex][otherSide(side)];
  const allies = state.lanes[laneIndex][side];
  let power = card.power + card.buffPower + favouredBonus(state, side, card);
  if (rivals.some((r) => suitCounters(card.suit, r.suit))) power += 1;

  const myLane = lanePower(state, laneIndex, side);
  const rivalLane = lanePower(state, laneIndex, otherSide(side));
  const before = myLane - rivalLane;
  const after = before + power;
  // Lane swing: crossing from losing to winning is worth overflow damage;
  // plugging a leak is worth the keeper damage it prevents.
  let swing = 0;
  if (before < 0 && after > 0) swing += 2.2 + after * (0.5 + greed * 0.4);
  else if (before < 0) swing += Math.min(power, -before) * 0.85;
  else if (after > 0) swing += power * (0.35 + greed * 0.35);

  let combo = 0;
  const played = (state.playedBySide && state.playedMark &&
    state.playedMark[side] === state.turn) ? state.playedBySide[side] : [];
  if (played.some((c) => c.suit === card.suit)) combo += 1.1;
  if (card.suit === currentTide(state)) combo += 0.7;
  if (allies.some((c) => c.keywords.includes("guard"))) combo += 0.3;
  if (rivals.length === 0 && allies.length > 0) combo -= 0.8; // do not over-stack a won lane

  const cost = Math.max(1, cardCost(state, side, card));
  return power * 1.15 + card.health * 0.45 + keywordValue(card, greed) +
    swing + combo - cost * 0.55;
}

export function choosePlay(state, side, skill, greed) {
  const options = [];
  for (const card of state[side].hand) {
    for (let lane = 0; lane < 3; lane++) {
      if (!canPlay(state, side, card, lane)) continue;
      options.push({ uid: card.uid, lane, score: scorePlay(state, side, card, lane, greed) });
    }
  }
  if (options.length === 0) return null;
  options.sort((a, b) => b.score - a.score);
  // Saving oil for a bigger next turn is sometimes right: weak plays with
  // a nearly-full hand get skipped by careful keepers.
  if (options[0].score < 1.2 && state[side].hand.length >= 4 && nextFloat(state.rng) < skill) {
    return null;
  }
  const blunderChance = (1 - skill) * 0.55;
  if (options.length > 1 && nextFloat(state.rng) < blunderChance) {
    const pool = options.slice(0, Math.min(4, options.length));
    return pick(state.rng, pool);
  }
  return options[0];
}

export function planIntent(state) {
  // The foe's first planned play, shown face-up before you act. It is a
  // real plan: the foe executes it first unless the board makes it illegal.
  if (state.result) { state.intent = null; return null; }
  const savedEnergy = state.foe.energy;
  // Peek with next turn's oil so the telegraph matches what they can afford.
  state.foe.energy = energyForTurn(state.turn) +
    (state.opponent.special === "extra-oil" ? 1 : 0) +
    (state.opponent.special === "hot-start" && state.turn === 1 ? 2 : 0);
  const choice = choosePlay(state, "foe", state.opponent.skill, state.opponent.greed);
  state.foe.energy = savedEnergy;
  state.intent = choice ? { uid: choice.uid, lane: choice.lane } : null;
  return state.intent;
}

export function takeAiTurn(state, side, skill, greed, events) {
  const plays = [];
  let guard = 0;
  while (!state.result && guard++ < 12) {
    let choice = null;
    if (side === "foe" && plays.length === 0 && state.intent) {
      const intentCard = state.foe.hand.find((c) => c.uid === state.intent.uid);
      if (intentCard && canPlay(state, "foe", intentCard, state.intent.lane)) {
        choice = state.intent;
      }
    }
    if (!choice) choice = choosePlay(state, side, skill, greed);
    if (!choice) break;
    if (!playCard(state, side, choice.uid, choice.lane, events)) break;
    plays.push(choice);
  }
  checkLedgerCombo(state, side, events);
  return plays;
}

export function runFoeTurnAndClash(state, events) {
  beginFoeTurn(state);
  takeAiTurn(state, "foe", state.opponent.skill, state.opponent.greed, events);
  if (!state.result) resolveClash(state, events);
  if (!state.result) planIntent(state);
  return state.result;
}

// --- Autopilot play-test -------------------------------------------------
// Plays whole duels through the real handlers (playCard, combos, clash)
// with an AI on both sides. Used by ?test=1 and the build verification.

export function autopilotDuel(seed, opponentIndex, playerSkill, relics) {
  const state = createDuel({
    mode: "quick", seed, opponentIndex, relics: relics || [],
  });
  planIntent(state);
  const events = [];
  let safety = 0;
  while (!state.result && safety++ < 60) {
    takeAiTurn(state, "player", playerSkill, 0.55, events);
    if (state.result) break;
    runFoeTurnAndClash(state, events);
  }
  return {
    result: state.result || "unfinished",
    turns: state.turn,
    playerHp: state.player.hp,
    foeHp: state.foe.hp,
    combos: state.stats.combos,
    damageDealt: state.stats.damageDealt,
    events: events.length,
  };
}

export function runAutopilotSuite() {
  const runs = [];
  // A competent player against early keepers should sometimes win;
  // a careless player against Mother Lowwater should sometimes lose.
  for (let seed = 11; seed <= 30 && !runs.some((r) => r.result === "win"); seed++) {
    runs.push({ seed, foe: 1, ...autopilotDuel(seed, 1, 0.92) });
  }
  for (let seed = 41; seed <= 60 && !runs.some((r) => r.result === "lose"); seed++) {
    runs.push({ seed, foe: 7, ...autopilotDuel(seed, 7, 0.25) });
  }
  // A spread across the whole ladder for balance evidence.
  const ladder = [];
  for (let foe = 0; foe < 8; foe++) {
    let wins = 0;
    for (let seed = 100; seed < 112; seed++) {
      if (autopilotDuel(seed + foe * 977, foe, 0.85).result === "win") wins++;
    }
    ladder.push({ foe, wins, of: 12 });
  }
  return {
    runs,
    ladder,
    sawWin: runs.some((r) => r.result === "win"),
    sawLose: runs.some((r) => r.result === "lose"),
    allFinished: runs.every((r) => r.result === "win" || r.result === "lose"),
  };
}
