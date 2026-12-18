// main.js — Glass Harbor boot, screen flow, input, animation queue,
// progression saving, deterministic screenshot scenes and the autopilot
// test entry. The duel itself lives in duel-state/duel-rules/opponent-ai;
// this file only conducts it.

import { makeRng, pick, hashSeed, shuffle } from "./rng.js";
import { CARD_CATALOG, SUITS } from "./card-catalog.js";
import { OPPONENTS, RELICS } from "./harbor-roster.js";
import { createDuel, makeCardInstance, beginFoeTurn, findCard } from "./duel-state.js";
import {
  playCard, canPlay, checkLedgerCombo, resolveClash, cardCost,
} from "./duel-rules.js";
import { choosePlay, planIntent, runAutopilotSuite } from "./opponent-ai.js";
import {
  ensureAudio, toggleMute, isMuted, soundClick, soundDraw, soundPlayCard,
  soundFoePlay, soundClash, soundDamage, soundHeal, soundCombo,
  soundCardDeath, soundWin, soundLose, soundFlood,
} from "./audio-synth.js";
import { drawDuelTable } from "./table-render.js";
import {
  drawTitleScreen, drawDraftScreen, drawEndScreen, drawHelpOverlay,
  drawPauseOverlay, drawTestScreen,
} from "./screens.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);
const SHOT = params.get("shot");
const SEED_PARAM = Number(params.get("seed") || 7);

const LANE_CENTERS = [332, 640, 948];

const ui = {
  buttons: [], cardHits: [], laneHits: [],
  mouse: { x: -100, y: -100 },
  hoverUid: null, selectedUid: null,
  floaters: [], particles: [], ghosts: [],
  banner: null, busy: false, muted: false,
  shakeUntil: 0, shakeStrength: 5,
  hiddenUids: new Set(),
};

const app = {
  screen: "title",
  state: null,
  draft: null,
  endInfo: { relicChoices: [], headline: "", primaryLabel: "" },
  overlay: null,
  stormStreak: 0,
  stormHpCarry: null,
  testResult: null,
  progress: loadProgress(),
};

function defaultProgress() {
  return {
    beaten: 0, relics: [], medals: [], stormBest: 0,
    dailyDoneDate: "", counterplaysTotal: 0,
  };
}

function loadProgress() {
  try {
    const raw = window.localStorage.getItem("glassHarbor.progress.v1");
    if (!raw) return defaultProgress();
    return { ...defaultProgress(), ...JSON.parse(raw) };
  } catch (error) {
    return defaultProgress();
  }
}

function saveProgress() {
  try {
    window.localStorage.setItem("glassHarbor.progress.v1", JSON.stringify(app.progress));
  } catch (error) {
    // Private mode or file restrictions: the game still plays.
  }
}

function awardMedal(id) {
  if (!app.progress.medals.includes(id)) {
    app.progress.medals.push(id);
    saveProgress();
    return true;
  }
  return false;
}

// --- Presentation of rule events ------------------------------------------

function addFloater(x, y, text, color, size) {
  ui.floaters.push({ x, y, text, color, size: size || 22, born: performance.now(), life: 1300 });
}

function burstParticles(x, y, colors, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = (0.4 + Math.random()) * (speed || 2.2);
    ui.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 1.4,
      gravity: 0.55,
      size: 2 + Math.random() * 3.4,
      color: colors[i % colors.length],
      shape: i % 3 === 0 ? "fleck" : "dot",
      spin: Math.random() * 2 - 1,
      born: performance.now(),
      life: 750 + Math.random() * 650,
    });
  }
}

function presentEvents(events, state) {
  for (const event of events) {
    if (event.type === "combo") {
      ui.banner = {
        text: event.name.split(" — ")[0].toUpperCase(),
        sub: event.name.split(" — ")[1] || "",
        born: performance.now(), life: 1500,
      };
      soundCombo();
      burstParticles(640, 300, ["#e8cf8a", "#f3e5c3", "#7fae4c"], 26, 3);
    } else if (event.type === "keeper-damage") {
      const pos = event.side === "player" ? { x: 96, y: 540 } : { x: 96, y: 64 };
      addFloater(pos.x, pos.y - 34, "-" + event.amount, "#ff9a7a", 27);
      soundDamage();
      ui.shakeUntil = performance.now() + 180;
      ui.shakeStrength = 4;
    } else if (event.type === "keeper-heal") {
      const pos = event.side === "player" ? { x: 96, y: 540 } : { x: 96, y: 64 };
      addFloater(pos.x, pos.y - 34, "+" + event.amount, "#9fce6a", 24);
      soundHeal();
    } else if (event.type === "lane-overflow") {
      addFloater(LANE_CENTERS[event.lane], 313, "OVERFLOW " + event.amount, "#ffb48a", 21);
    } else if (event.type === "card-death") {
      burstParticles(LANE_CENTERS[event.lane], event.side === "foe" ? 235 : 405,
        ["#f3e5c3", "#c9973f", "#8a7a5c"], 16, 2.4);
      soundCardDeath();
    } else if (event.type === "clash-start") {
      soundClash();
      ui.shakeUntil = performance.now() + 260;
      ui.shakeStrength = 6;
      LANE_CENTERS.forEach((x) => burstParticles(x, 313, ["#e8cf8a", "#ffffff"], 10, 2));
    } else if (event.type === "flood") {
      ui.banner = {
        text: "THE FLOOD RISES",
        sub: "Wear " + event.amount + " to both lanterns",
        born: performance.now(), life: 1600,
      };
      soundFlood();
    } else if (event.type === "draw" && event.side === "player") {
      soundDraw();
    }
  }
  void state;
}

function ghostCard(card, fromHit, lane, faceDown) {
  const laneX = [188, 496, 804][lane];
  const rowY = card.side === "foe" ? 180 : 351;
  const slotCount = app.state.lanes[lane][card.side].length;
  const totalW = slotCount * 86 + Math.max(0, slotCount - 1) * 8;
  const slotX = laneX + (288 - totalW) / 2 + (slotCount - 1) * 94;
  ui.ghosts.push({
    card,
    x0: fromHit ? fromHit.x : 640, y0: fromHit ? fromHit.y : 300,
    w0: fromHit ? fromHit.w : 90,
    x1: slotX, y1: rowY, w1: 86,
    tilt: card.side === "foe" ? 0.16 : -0.12,
    faceDown: !!faceDown,
    born: performance.now(), life: 460,
    options: {},
  });
  ui.hiddenUids.add(card.uid);
  window.setTimeout(() => ui.hiddenUids.delete(card.uid), 470);
}

// --- Duel flow --------------------------------------------------------------

function startDuel(options) {
  app.state = createDuel(options);
  app.screen = "duel";
  app.overlay = null;
  app.endInfo = { relicChoices: [], headline: "", primaryLabel: "" };
  ui.selectedUid = null;
  ui.busy = false;
  ui.floaters = [];
  ui.particles = [];
  ui.ghosts = [];
  ui.banner = {
    text: app.state.opponent.name.toUpperCase(),
    sub: app.state.opponent.quote,
    born: performance.now(), life: 1900,
  };
  planIntent(app.state);
}

function startMode(modeId) {
  ensureAudio();
  soundClick();
  const progress = app.progress;
  if (modeId === "campaign") {
    const index = Math.min(progress.beaten, 7);
    startDuel({
      mode: "campaign", opponentIndex: index,
      seed: (Date.now() % 100000) + index * 131,
      relics: progress.relics,
    });
  } else if (modeId === "quick") {
    const rng = makeRng(Date.now() % 1000000);
    startDuel({
      mode: "quick", opponentIndex: Math.floor(Math.random() * 8),
      seed: Math.floor(Math.random() * 1000000), relics: progress.relics,
    });
    void rng;
  } else if (modeId === "daily") {
    const today = new Date().toISOString().slice(0, 10);
    const seed = hashSeed("glass-harbor-" + today);
    startDuel({
      mode: "daily", opponentIndex: seed % 8, seed, relics: [],
    });
  } else if (modeId === "storm") {
    app.stormStreak = 0;
    app.stormHpCarry = null;
    startStormDuel();
  } else if (modeId === "draft") {
    app.draft = { picks: [], choices: draftChoices(0) };
    app.screen = "draft";
  }
}

function startStormDuel() {
  const index = Math.min(7, app.stormStreak);
  startDuel({
    mode: "storm", opponentIndex: index,
    seed: Math.floor(Math.random() * 1000000),
    relics: app.progress.relics,
    playerHpCarry: app.stormHpCarry,
    foeHpBonus: Math.max(0, app.stormStreak - 7) * 3,
  });
  app.endInfo.headline = "";
}

function draftChoices(pickIndex) {
  const rng = makeRng((Date.now() % 100000) + pickIndex * 733);
  const pool = shuffle(rng, CARD_CATALOG.map((c) => c.id));
  const choices = [];
  for (const id of pool) {
    if (choices.length >= 3) break;
    if (!choices.includes(id)) choices.push(id);
  }
  return choices;
}

function finishDraft() {
  const picks = app.draft.picks.slice();
  app.draft = null;
  startDuel({
    mode: "draft", opponentIndex: 2 + Math.floor(Math.random() * 4),
    seed: Math.floor(Math.random() * 1000000),
    relics: [], draftPicks: picks,
  });
}

function tryPlaySelected(lane) {
  const state = app.state;
  if (!state || ui.busy || state.result || state.phase !== "play") return;
  const card = state.player.hand.find((c) => c.uid === ui.selectedUid);
  if (!card || !canPlay(state, "player", card, lane)) return;
  const hit = ui.cardHits.find((h) => h.uid === card.uid && h.zone === "hand");
  const events = [];
  if (playCard(state, "player", card.uid, lane, events)) {
    soundPlayCard();
    ghostCard(card, hit, lane, false);
    ui.selectedUid = null;
    presentEvents(events, state);
    if (state.result) window.setTimeout(() => showEndScreen(), 950);
  }
}

function endTurn() {
  const state = app.state;
  if (!state || ui.busy || state.result || state.phase !== "play") return;
  ensureAudio();
  soundClick();
  ui.selectedUid = null;
  const ledgerEvents = [];
  checkLedgerCombo(state, "player", ledgerEvents);
  presentEvents(ledgerEvents, state);
  if (state.result) { showEndScreen(); return; }
  ui.busy = true;
  ui.banner = {
    text: state.opponent.name.split(" ")[0].toUpperCase() + " ANSWERS",
    sub: "Watch their open hand",
    born: performance.now(), life: 950,
  };
  window.setTimeout(() => foeStep(), 620);
}

function foeStep() {
  const state = app.state;
  if (!state) return;
  if (state.phase === "play") beginFoeTurn(state);
  if (state.result) { ui.busy = false; showEndScreen(); return; }

  let choice = null;
  if (state.intent) {
    const intentCard = state.foe.hand.find((c) => c.uid === state.intent.uid);
    if (intentCard && canPlay(state, "foe", intentCard, state.intent.lane)) {
      choice = state.intent;
      state.intent = null;
    }
  }
  if (!choice) choice = choosePlay(state, "foe", state.opponent.skill, state.opponent.greed);

  if (!choice) {
    const ledgerEvents = [];
    checkLedgerCombo(state, "foe", ledgerEvents);
    presentEvents(ledgerEvents, state);
    window.setTimeout(() => clashStep(), 520);
    return;
  }
  const card = state.foe.hand.find((c) => c.uid === choice.uid);
  const hit = ui.cardHits.find((h) => h.uid === choice.uid && h.zone === "foe-hand");
  const events = [];
  if (playCard(state, "foe", choice.uid, choice.lane, events)) {
    soundFoePlay();
    if (card) ghostCard(card, hit, choice.lane, true);
    presentEvents(events, state);
  }
  if (state.result) {
    ui.busy = false;
    window.setTimeout(() => showEndScreen(), 950);
    return;
  }
  window.setTimeout(() => foeStep(), 720);
}

function clashStep() {
  const state = app.state;
  if (!state) return;
  const events = [];
  resolveClash(state, events);
  presentEvents(events, state);
  if (state.result) {
    ui.busy = false;
    window.setTimeout(() => showEndScreen(), 1100);
    return;
  }
  planIntent(state);
  ui.banner = {
    text: "TURN " + state.turn,
    sub: "Tide favours " + SUITS[state.tide[state.turn - 1]].name +
      " — read the intent, then play",
    born: performance.now(), life: 1250,
  };
  soundDraw();
  ui.busy = false;
}

function showEndScreen() {
  const state = app.state;
  if (!state || !state.result) return;
  const won = state.result === "win";
  const progress = app.progress;
  app.screen = "end";
  ui.busy = false;
  if (won) {
    soundWin();
    for (let i = 0; i < 5; i++) {
      window.setTimeout(() => burstParticles(
        340 + i * 150, 240, ["#e8cf8a", "#f3e5c3", "#7fae4c", "#e08a6a"], 30, 3.4), i * 130);
    }
  } else {
    soundLose();
  }

  // Medals and progression.
  progress.counterplaysTotal += state.stats.counterplays;
  if (won) {
    awardMedal("first-light");
    if (state.player.hp >= state.player.maxHp) awardMedal("untouched");
    if (state.stats.lowestHp <= 5) awardMedal("comeback");
    if (state.turn <= 6) awardMedal("swift-end");
    if (state.turn >= 12) awardMedal("marathon");
    if (state.stats.floodReached) awardMedal("flood-win");
    if (state.mode === "draft") awardMedal("draft-win");
    if (state.mode === "daily") {
      awardMedal("daily-win");
      progress.dailyDoneDate = new Date().toISOString().slice(0, 10);
    }
  }
  if (state.stats.spectrum) awardMedal("spectrum");
  if (state.stats.trio) awardMedal("trio");
  if (state.stats.perfectLedger) awardMedal("ledger");
  if (state.stats.legendaryPlayed) awardMedal("legendary");
  if (progress.counterplaysTotal >= 5) awardMedal("counter");

  app.endInfo = { relicChoices: [], headline: "", primaryLabel: "" };
  if (state.mode === "campaign") {
    if (won) {
      const wasIndex = state.opponentIndex;
      if (progress.beaten === wasIndex) progress.beaten = Math.min(8, wasIndex + 1);
      if (progress.beaten >= 4) awardMedal("ladder-4");
      if (progress.beaten >= 8) awardMedal("ladder-8");
      app.endInfo.headline = progress.beaten >= 8
        ? "The whole ladder is beaten — you are the Glass Harbor Master."
        : "Keeper " + (wasIndex + 1) + " of 8 beaten. Ladder progress saved.";
      const unowned = RELICS.filter((r) => !progress.relics.includes(r.id));
      if (unowned.length) {
        const rng = makeRng(Date.now() % 100000);
        app.endInfo.relicChoices = shuffle(rng, unowned).slice(0, 3);
      } else {
        app.endInfo.primaryLabel = progress.beaten >= 8 ? "Play Again" : "Next Keeper";
      }
    } else {
      app.endInfo.headline = "Ladder progress kept: " + progress.beaten + " of 8 keepers beaten.";
      app.endInfo.primaryLabel = "Try Again";
    }
  } else if (state.mode === "storm") {
    if (won) {
      app.stormStreak += 1;
      progress.stormBest = Math.max(progress.stormBest, app.stormStreak);
      if (app.stormStreak >= 3) awardMedal("storm-3");
      if (app.stormStreak >= 6) awardMedal("storm-6");
      app.stormHpCarry = Math.min(state.player.maxHp, state.player.hp + 8);
      app.endInfo.headline = "Storm streak " + app.stormStreak +
        " — you heal 8 and face a harder keeper.";
      app.endInfo.primaryLabel = "Next Storm Duel";
    } else {
      app.endInfo.headline = "The storm ends at streak " + app.stormStreak +
        " (best " + progress.stormBest + ").";
      app.endInfo.primaryLabel = "New Storm Run";
      app.stormStreak = 0;
      app.stormHpCarry = null;
    }
  } else if (state.mode === "daily") {
    app.endInfo.headline = won
      ? "Daily Tide cleared. Come back tomorrow for a new tide."
      : "The Daily Tide keeps its secret today.";
    app.endInfo.primaryLabel = "Quick Duel";
  } else if (state.mode === "draft") {
    app.endInfo.headline = won ? "Your drafted deck holds the harbour." : "The draft sinks — pick again.";
    app.endInfo.primaryLabel = "New Draft";
  } else {
    app.endInfo.headline = won ? "A clean open-hand win." : "Read the intent, ride the tide, retry.";
    app.endInfo.primaryLabel = won ? "Another Duel" : "Try Again";
  }
  saveProgress();
}

function endPrimaryAction() {
  const state = app.state;
  soundClick();
  if (!state) { app.screen = "title"; return; }
  if (state.mode === "campaign") startMode("campaign");
  else if (state.mode === "storm") {
    if (state.result === "win") startStormDuel();
    else startMode("storm");
  } else if (state.mode === "draft") startMode("draft");
  else startMode("quick");
}

function pickRelic(relicId) {
  if (!app.progress.relics.includes(relicId)) {
    app.progress.relics.push(relicId);
    if (app.progress.relics.length >= 6) awardMedal("relic-6");
    saveProgress();
  }
  soundCombo();
  startMode("campaign");
}

// --- Input ------------------------------------------------------------------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * 1280 / rect.width,
    y: (event.clientY - rect.top) * 720 / rect.height,
  };
}

function hitButton(point) {
  for (let i = ui.buttons.length - 1; i >= 0; i--) {
    const b = ui.buttons[i];
    if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
      return b;
    }
  }
  return null;
}

function handleButton(button) {
  ensureAudio();
  const id = button.id;
  if (id.startsWith("mode-")) startMode(id.slice(5));
  else if (id === "end-turn") endTurn();
  else if (id === "help") { app.overlay = "help"; soundClick(); }
  else if (id === "help-close") { app.overlay = null; soundClick(); }
  else if (id === "pause") { app.overlay = "pause"; soundClick(); }
  else if (id === "pause-resume") { app.overlay = null; soundClick(); }
  else if (id === "pause-title" || id === "quit" || id === "end-title" || id === "test-title") {
    app.screen = "title"; app.overlay = null; app.state = null; soundClick();
  } else if (id === "mute") { ui.muted = toggleMute(); }
  else if (id === "draft-pick") {
    soundPlayCard();
    app.draft.picks.push(app.draft.choices[button.data]);
    if (app.draft.picks.length >= 12) finishDraft();
    else app.draft.choices = draftChoices(app.draft.picks.length);
  } else if (id === "draft-quit") { app.screen = "title"; app.draft = null; soundClick(); }
  else if (id === "relic-pick") pickRelic(button.data);
  else if (id === "end-primary") endPrimaryAction();
}

canvas.addEventListener("pointermove", (event) => {
  ui.mouse = canvasPoint(event);
  ui.hoverUid = null;
  if (app.screen === "duel" && !app.overlay) {
    for (let i = ui.cardHits.length - 1; i >= 0; i--) {
      const hit = ui.cardHits[i];
      if (hit.zone !== "hand") continue;
      if (ui.mouse.x >= hit.x && ui.mouse.x <= hit.x + hit.w &&
          ui.mouse.y >= hit.y && ui.mouse.y <= hit.y + hit.h) {
        ui.hoverUid = hit.uid;
        break;
      }
    }
  }
});

canvas.addEventListener("pointerdown", (event) => {
  ensureAudio();
  const point = canvasPoint(event);
  ui.mouse = point;
  const button = hitButton(point);
  if (button) { handleButton(button); return; }
  if (app.screen !== "duel" || app.overlay || ui.busy) return;
  const state = app.state;
  if (!state || state.result) return;
  // Lane click plays the selected card.
  if (ui.selectedUid) {
    const laneHit = ui.laneHits.find((h) =>
      point.x >= h.x && point.x <= h.x + h.w && point.y >= h.y && point.y <= h.y + h.h);
    if (laneHit) { tryPlaySelected(laneHit.lane); return; }
  }
  // Hand click selects / deselects.
  for (let i = ui.cardHits.length - 1; i >= 0; i--) {
    const hit = ui.cardHits[i];
    if (hit.zone !== "hand") continue;
    if (point.x >= hit.x && point.x <= hit.x + hit.w &&
        point.y >= hit.y && point.y <= hit.y + hit.h) {
      const card = state.player.hand.find((c) => c.uid === hit.uid);
      if (card && cardCost(state, "player", card) <= state.player.energy) {
        ui.selectedUid = ui.selectedUid === hit.uid ? null : hit.uid;
        soundClick();
      }
      return;
    }
  }
  ui.selectedUid = null;
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  ensureAudio();
  if (key === "m") { ui.muted = toggleMute(); return; }
  if (key === "h") {
    app.overlay = app.overlay === "help" ? null : "help";
    return;
  }
  if (key === "escape") {
    if (app.overlay) app.overlay = null;
    else ui.selectedUid = null;
    return;
  }
  if (key === "p" && app.screen === "duel") {
    app.overlay = app.overlay === "pause" ? null : "pause";
    return;
  }
  if (app.overlay) return;
  if (app.screen === "draft" && app.draft) {
    const index = Number(key) - 1;
    if (index >= 0 && index < 3) {
      handleButton({ id: "draft-pick", data: index });
    }
    return;
  }
  if (app.screen === "title") {
    const modes = ["campaign", "quick", "draft", "daily", "storm"];
    const index = Number(key) - 1;
    if (index >= 0 && index < modes.length) startMode(modes[index]);
    return;
  }
  if (app.screen !== "duel" || !app.state || ui.busy) return;
  if (key === " " || key === "enter") {
    event.preventDefault();
    endTurn();
    return;
  }
  const handIndex = Number(key) - 1;
  if (handIndex >= 0 && handIndex < app.state.player.hand.length) {
    const card = app.state.player.hand[handIndex];
    if (cardCost(app.state, "player", card) <= app.state.player.energy) {
      ui.selectedUid = card.uid;
      soundClick();
    }
    return;
  }
  const laneKeys = { q: 0, w: 1, e: 2 };
  if (key in laneKeys && ui.selectedUid) tryPlaySelected(laneKeys[key]);
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = Math.floor(1280 * scale) + "px";
  canvas.style.height = Math.floor(720 * scale) + "px";
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

// --- Deterministic screenshot scenes ----------------------------------------
// Real renders of the game's own code with composed mid-duel states, so
// the four screenshots show a complete card game: cover table, title,
// victory with relic draft, defeat with retry.

function placeCard(state, defId, side, lane, damage) {
  const card = makeCardInstance(defId, side);
  card.lane = lane;
  if (damage) card.health = Math.max(1, card.health - damage);
  state.lanes[lane][side].push(card);
  return card;
}

function handCards(state, defIds, side) {
  state[side].hand = defIds.map((defId) => makeCardInstance(defId, side));
  return state[side].hand;
}

function buildCoverScene() {
  const state = createDuel({
    mode: "campaign", opponentIndex: 4, seed: SEED_PARAM,
    relics: ["brass-lamp", "salt-heart", "tide-compass", "ember-glove"],
  });
  state.turn = 6;
  state.tide = ["bell", "tide", "thorn", "bell", "tide", "ember", "tide", "bell", "thorn", "ember"];
  state.player.hp = 21;
  state.foe.hp = 18;
  state.player.energy = 6;
  state.player.maxEnergy = 7;
  state.player.deck = state.player.deck.slice(0, 11);
  state.foe.deck = state.foe.deck.slice(0, 13);
  state.lanes = [0, 1, 2].map(() => ({ player: [], foe: [] }));
  placeCard(state, "ember-2", "foe", 0);
  placeCard(state, "thorn-2", "foe", 0, 2);
  placeCard(state, "thorn-4", "player", 0, 1);
  placeCard(state, "ember-1", "player", 0);
  placeCard(state, "ember-6", "foe", 1, 2);
  placeCard(state, "bell-1", "foe", 1);
  placeCard(state, "tide-5", "player", 1, 1);
  placeCard(state, "thorn-3", "player", 1);
  placeCard(state, "bell-2", "foe", 2);
  placeCard(state, "tide-6", "player", 2, 2);
  placeCard(state, "ember-9", "player", 2);
  const playerHand = handCards(state,
    ["ember-5", "tide-4", "thorn-5", "bell-4", "ember-7", "tide-2"], "player");
  const foeHand = handCards(state,
    ["ember-3", "ember-4", "bell-4", "thorn-2", "tide-9"], "foe");
  state.intent = { uid: foeHand[0].uid, lane: 1 };
  state.playedBySide = {
    player: [makeCardInstance("ember-1", "player"), makeCardInstance("tide-3", "player"),
      makeCardInstance("bell-2", "player")],
    foe: [],
  };
  state.playedMark = { player: 6, foe: 0 };
  state.combosBySide = { player: ["spectrum", "pair"], foe: [] };
  state.log = [
    "Captain Cass plays Coalheart Golem to the Night Market.",
    "COMBO Full Spectrum — +2 oil!",
    "Night Market overflow: 3 to the foe lantern.",
  ];
  state.stats = {
    damageDealt: 16, damageTaken: 15, combos: 4, counterplays: 2,
    cardsPlayed: 11, lowestHp: 21, floodReached: false,
    legendaryPlayed: false, perfectLedger: true, spectrum: true, trio: false,
  };
  app.state = state;
  app.screen = "duel";
  app.progress = { ...defaultProgress(), beaten: 4, relics: state.relics.slice(), medals: ["a", "b", "c", "d", "e", "f", "g"] };
  ui.selectedUid = playerHand[4].uid;
  ui.banner = {
    text: "FULL SPECTRUM", sub: "Three suits in one turn — +2 lantern oil",
    born: 100000, life: 2600,
  };
  ui.floaters = [
    { x: 640, y: 268, text: "-3", color: "#ff9a7a", size: 27, born: 100000, life: 2600 },
    { x: 332, y: 392, text: "+1/+1", color: "#9fce6a", size: 20, born: 100000, life: 2600 },
    { x: 1012, y: 214, text: "COUNTER +1", color: "#bfe3a8", size: 18, born: 100000, life: 2600 },
  ];
  const rng = makeRng(99);
  ui.particles = [];
  for (let i = 0; i < 42; i++) {
    ui.particles.push({
      x: 430 + rng.s % 420, y: 210 + (rng.s >> 3) % 190,
      vx: (i % 5 - 2) * 0.7, vy: -1 - (i % 4) * 0.5, gravity: 0.55,
      size: 2 + (i % 4), color: ["#e8cf8a", "#f3e5c3", "#7fae4c", "#e08a6a"][i % 4],
      shape: i % 3 === 0 ? "fleck" : "dot", spin: (i % 7 - 3) * 0.4,
      born: 100000 - (i % 10) * 40, life: 100000,
    });
    rng.s = (rng.s * 1103515245 + 12345) >>> 0;
  }
}

function buildTitleScene() {
  app.screen = "title";
  app.progress = {
    ...defaultProgress(), beaten: 4,
    relics: ["brass-lamp", "salt-heart", "tide-compass", "ember-glove"],
    medals: ["first-light", "ladder-4", "spectrum", "ledger", "counter", "swift-end", "draft-win"],
    stormBest: 3,
  };
}

function buildEndScene(won) {
  buildCoverScene();
  const state = app.state;
  ui.banner = null;
  ui.floaters = [];
  ui.selectedUid = null;
  state.turn = won ? 8 : 10;
  state.result = won ? "win" : "lose";
  state.phase = "over";
  if (won) {
    state.foe.hp = 0;
    state.player.hp = 14;
    state.cause = "You brought Captain Cass to zero under a bell tide.";
    state.stats = {
      damageDealt: 34, damageTaken: 22, combos: 6, counterplays: 3,
      cardsPlayed: 17, lowestHp: 9, floodReached: false,
      legendaryPlayed: true, perfectLedger: true, spectrum: true, trio: true,
    };
    app.endInfo = {
      headline: "Keeper 5 of 8 beaten. Ladder progress saved.",
      relicChoices: RELICS.filter((r) => ["glass-lens", "storm-anchor", "ninth-hour"].includes(r.id)),
      primaryLabel: "",
    };
    const rng = makeRng(7);
    ui.particles = [];
    for (let i = 0; i < 90; i++) {
      ui.particles.push({
        x: 180 + rng.s % 920, y: 60 + (rng.s >> 4) % 520,
        vx: (i % 7 - 3) * 0.55, vy: 0.4 + (i % 5) * 0.4, gravity: 0.3,
        size: 2.4 + (i % 4), color: ["#e8cf8a", "#f3e5c3", "#7fae4c", "#e08a6a", "#7fb3bd"][i % 5],
        shape: i % 2 ? "fleck" : "dot", spin: (i % 9 - 4) * 0.35,
        born: 100000, life: 100000,
      });
      rng.s = (rng.s * 1103515245 + 12345) >>> 0;
    }
  } else {
    state.opponent = OPPONENTS[6];
    state.opponentIndex = 6;
    app.progress.beaten = 6;
    state.player.hp = 0;
    state.foe.hp = 11;
    state.foe.maxHp = OPPONENTS[6].hp;
    state.cause = "Vera Ashworth emptied your lantern with The Smelter King.";
    state.stats = {
      damageDealt: 29, damageTaken: 36, combos: 4, counterplays: 2,
      cardsPlayed: 19, lowestHp: 0, floodReached: true,
      legendaryPlayed: false, perfectLedger: false, spectrum: true, trio: false,
    };
    app.endInfo = {
      headline: "Ladder progress kept: 6 of 8 keepers beaten.",
      relicChoices: [], primaryLabel: "Try Again",
    };
    ui.particles = [];
  }
  app.screen = "end";
}

// --- Boot -------------------------------------------------------------------

if (SHOT === "cover" || SHOT === "play") buildCoverScene();
else if (SHOT === "title" || SHOT === "start") buildTitleScene();
else if (SHOT === "win") buildEndScene(true);
else if (SHOT === "lose" || SHOT === "end") buildEndScene(false);
else if (params.get("test") === "1") {
  app.testResult = runAutopilotSuite();
  app.screen = "test";
  window.__glassHarborTest = app.testResult;
}

window.__glassHarbor = { app, ui, startMode, findCard };

function frame(now) {
  const renderNow = SHOT ? 100400 : now;
  if (app.screen === "title") {
    drawTitleScreen(ctx, ui, app.progress, renderNow);
  } else if (app.screen === "draft" && app.draft) {
    drawDraftScreen(ctx, ui, app.draft, renderNow);
  } else if (app.screen === "test" && app.testResult) {
    drawTestScreen(ctx, ui, app.testResult);
  } else if (app.state) {
    drawDuelTable(ctx, app.state, ui, app.progress, renderNow);
    if (app.screen === "end") {
      drawEndScreen(ctx, app.state, ui, app.endInfo, renderNow);
    }
  }
  if (app.overlay === "help") drawHelpOverlay(ctx, ui);
  if (app.overlay === "pause") drawPauseOverlay(ctx, ui);
  // Prune finished effects.
  ui.floaters = ui.floaters.filter((f) => renderNow - f.born < f.life);
  ui.particles = ui.particles.filter((p) => renderNow - p.born < p.life);
  ui.ghosts = ui.ghosts.filter((g) => renderNow - g.born < g.life);
  if (ui.banner && renderNow - ui.banner.born > ui.banner.life) ui.banner = null;
  if (!SHOT) requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
