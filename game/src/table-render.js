// table-render.js — the duel table itself: both open hands, three lanes,
// tide forecast, foe intent arrow, combo tracker, ladder rail, log and
// every button/hit-region the input layer needs. The screenshot is the
// product, so this frame carries the whole game at a glance: hands,
// board, life totals, energy, forecast, intent and progression.

import { SUITS, COMBOS, LANE_NAMES } from "./card-catalog.js";
import { OPPONENTS, RELICS, PLAYER_PORTRAIT } from "./harbor-roster.js";
import { currentTide, tideForecast } from "./duel-state.js";
import {
  effectivePower, lanePower, cardCost, canPlay, favouredBonus, counterBonus,
} from "./duel-rules.js";
import {
  INK, PARCHMENT, BRASS, BRASS_LIGHT, roundRectPath, fillRoundRect,
  strokeRoundRect, drawSuitGlyph, drawCardFace, drawCardBack,
  drawPortrait, drawLantern, drawRelicIcon,
} from "./card-art.js";

export const VIEW_W = 1280;
export const VIEW_H = 720;

export function drawPanel(ctx, x, y, w, h, fill) {
  fillRoundRect(ctx, x, y, w, h, 10, fill || "rgba(20,34,40,.82)");
  strokeRoundRect(ctx, x, y, w, h, 10, "rgba(201,151,63,.55)", 1.4);
}

export function drawButton(ctx, ui, id, x, y, w, h, label, options) {
  const o = options || {};
  const hovered = ui.mouse && ui.mouse.x >= x && ui.mouse.x <= x + w &&
    ui.mouse.y >= y && ui.mouse.y <= y + h;
  const fill = o.disabled ? "#4a4238"
    : o.primary ? (hovered ? "#c05a34" : "#a8482a")
    : hovered ? "#3d5a66" : "#2b454f";
  fillRoundRect(ctx, x, y + (hovered && !o.disabled ? -1 : 0), w, h, 9, fill);
  strokeRoundRect(ctx, x, y + (hovered && !o.disabled ? -1 : 0), w, h, 9,
    o.primary ? BRASS_LIGHT : "rgba(201,151,63,.7)", o.primary ? 2 : 1.4);
  ctx.fillStyle = o.disabled ? "#9a8f7a" : "#fff3d6";
  ctx.font = "bold " + (o.fontSize || 16) + "px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2,
    y + h / 2 + (hovered && !o.disabled ? -1 : 0) + 1 - (o.sub ? 8 : 0));
  if (o.sub) {
    ctx.font = "11px Georgia, serif";
    ctx.fillStyle = "rgba(255,243,214,.75)";
    ctx.fillText(o.sub, x + w / 2, y + h - 12);
  }
  if (!o.disabled) ui.buttons.push({ id, x, y, w, h, data: o.data });
}

function drawTableBackground(ctx, now) {
  // Wooden rail around a deep harbour-green felt.
  ctx.fillStyle = "#3a2a1c";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = "#4a3623";
  for (let i = 0; i < 26; i++) {
    ctx.globalAlpha = 0.25;
    ctx.fillRect(0, i * 28 + ((i * 37) % 9), VIEW_W, 2);
  }
  ctx.globalAlpha = 1;
  const felt = ctx.createRadialGradient(640, 340, 120, 640, 360, 820);
  felt.addColorStop(0, "#26504a");
  felt.addColorStop(0.55, "#1d403c");
  felt.addColorStop(1, "#142e2c");
  fillRoundRect(ctx, 10, 10, VIEW_W - 20, VIEW_H - 20, 16, felt);
  strokeRoundRect(ctx, 10, 10, VIEW_W - 20, VIEW_H - 20, 16, BRASS, 2);
  strokeRoundRect(ctx, 17, 17, VIEW_W - 34, VIEW_H - 34, 13, "rgba(232,207,138,.28)", 1);

  // Faint chart lines and a compass rose under the lanes.
  ctx.strokeStyle = "rgba(243,229,195,.07)";
  ctx.lineWidth = 1;
  for (let x = 80; x < VIEW_W; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, 18); ctx.lineTo(x, VIEW_H - 18); ctx.stroke();
  }
  for (let y = 70; y < VIEW_H; y += 70) {
    ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(VIEW_W - 18, y); ctx.stroke();
  }
  ctx.save();
  ctx.translate(640, 292);
  ctx.strokeStyle = "rgba(232,207,138,.16)";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 84, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4 + now * 0.00002;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 20, Math.sin(angle) * 20);
    ctx.lineTo(Math.cos(angle) * 118, Math.sin(angle) * 118);
    ctx.stroke();
  }
  ctx.restore();

  // Warm lantern pools in the corners (flicker is time-based, subtle).
  const flicker = 0.92 + Math.sin(now * 0.006) * 0.05 + Math.sin(now * 0.017) * 0.03;
  for (const [lx, ly] of [[52, 52], [1228, 52], [52, 668], [1228, 668]]) {
    const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 190);
    glow.addColorStop(0, "rgba(255,190,100," + 0.20 * flicker + ")");
    glow.addColorStop(1, "rgba(255,190,100,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 190, ly - 190, 380, 380);
  }
}

function drawHealthBar(ctx, x, y, w, hp, maxHp, label) {
  const frac = Math.max(0, Math.min(1, hp / maxHp));
  fillRoundRect(ctx, x, y, w, 17, 8, "rgba(10,18,22,.75)");
  const barColor = frac > 0.45 ? "#7fae4c" : frac > 0.22 ? "#d99a35" : "#c0452f";
  if (frac > 0) fillRoundRect(ctx, x + 2, y + 2, (w - 4) * frac, 13, 6, barColor);
  strokeRoundRect(ctx, x, y, w, 17, 8, "rgba(232,207,138,.65)", 1.2);
  ctx.fillStyle = "#fff7e6";
  ctx.font = "bold 12.5px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label + "  " + hp + " / " + maxHp, x + w / 2, y + 9);
}

function drawEnergyOrbs(ctx, x, y, energy, maxEnergy) {
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 12px Georgia, serif";
  ctx.fillText("LANTERN OIL", x, y - 13);
  const shown = Math.max(maxEnergy, energy);
  for (let i = 0; i < shown; i++) {
    drawLantern(ctx, x + 9 + i * 15, y + 8, 8.5, i < energy);
  }
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 16px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(energy + " / " + maxEnergy, x + 134, y + 9);
  ctx.textAlign = "left";
}

function cardDisplayOptions(state, card) {
  const favoured = card.suit === currentTide(state);
  return {
    effPower: effectivePower(state, card),
    favoured,
    favouredBonus: favoured ? favouredBonus(state, card.side, card) : 0,
    counter: counterBonus(state, card) > 0,
  };
}

function drawFoeHeader(ctx, state, ui) {
  const foe = state.opponent;
  drawPortrait(ctx, foe, 62, 64, 46);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillText(foe.name, 118, 34);
  ctx.font = "italic 12.5px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.8)";
  ctx.fillText(foe.title + " · " + foe.style, 118, 55);
  drawHealthBar(ctx, 118, 68, 196, state.foe.hp, state.foe.maxHp, "LANTERN");
  ctx.textAlign = "left";
  ctx.font = "11.5px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.75)";
  ctx.fillText(foe.specialText, 118, 100);

  // The foe's open hand, face-up and readable.
  const hand = state.foe.hand;
  const cardW = 76, cardH = 106, gap = 7;
  const totalW = hand.length * cardW + Math.max(0, hand.length - 1) * gap;
  const startX = Math.max(330, 648 - totalW / 2);
  ctx.fillStyle = "rgba(243,229,195,.85)";
  ctx.font = "bold 11px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("FOE HAND — FACE UP, READ IT", startX + totalW / 2, 16);
  hand.forEach((card, i) => {
    const x = startX + i * (cardW + gap);
    const isIntent = state.intent && state.intent.uid === card.uid;
    const lift = isIntent ? -4 : 0;
    drawCardFace(ctx, card, x, 24 + lift, cardW, cardH, {
      ...cardDisplayOptions(state, card),
      glow: isIntent,
      costShown: card.cost,
    });
    if (isIntent) {
      fillRoundRect(ctx, x + cardW / 2 - 31, 24 + lift + cardH - 9, 62, 17, 8, "#a8482a");
      ctx.fillStyle = "#fff3d6";
      ctx.font = "bold 10.5px Georgia, serif";
      ctx.fillText("INTENT", x + cardW / 2, 24 + lift + cardH);
    }
    ui.cardHits.push({ uid: card.uid, x, y: 24 + lift, w: cardW, h: cardH, zone: "foe-hand" });
  });

  // Foe deck and discard piles.
  drawCardBack(ctx, 1078, 22, 62, 88);
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(String(state.foe.deck.length), 1109, 122);
  ctx.font = "10.5px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.75)";
  ctx.fillText("FOE DECK", 1109, 136);

  // Intent panel: what they will play, and where.
  drawPanel(ctx, 1156, 20, 112, 118, "rgba(74,34,24,.88)");
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 12px Georgia, serif";
  ctx.fillText("NEXT PLAY", 1212, 38);
  if (state.intent) {
    const intentCard = state.foe.hand.find((c) => c.uid === state.intent.uid);
    if (intentCard) {
      drawSuitGlyph(ctx, intentCard.suit, 1212, 66, 17);
      ctx.fillStyle = "#fff3d6";
      ctx.font = "bold 12.5px Georgia, serif";
      const words = intentCard.name.split(" ");
      ctx.fillText(words.slice(0, 2).join(" "), 1212, 94);
      if (words.length > 2) ctx.fillText(words.slice(2).join(" "), 1212, 108);
      ctx.font = "bold 11.5px Georgia, serif";
      ctx.fillStyle = "#f0b48a";
      ctx.fillText("→ " + LANE_NAMES[state.intent.lane], 1212, 126);
    }
  } else {
    ctx.fillStyle = "rgba(243,229,195,.7)";
    ctx.font = "italic 12px Georgia, serif";
    ctx.fillText("no play planned", 1212, 74);
  }
}

function drawLeftRail(ctx, state, ui, progress) {
  drawPanel(ctx, 18, 148, 158, 330);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 12.5px Georgia, serif";
  ctx.fillText("KEEPER LADDER", 30, 166);
  OPPONENTS.forEach((opp, i) => {
    const y = 188 + i * 27;
    const beaten = progress && progress.beaten > i;
    const current = state.opponentIndex === i;
    if (current) fillRoundRect(ctx, 24, y - 11, 146, 22, 6, "rgba(168,72,42,.55)");
    ctx.beginPath();
    ctx.arc(38, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = beaten ? "#7fae4c" : current ? BRASS : "rgba(243,229,195,.3)";
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = "bold 10px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(beaten ? "✓" : String(i + 1), 38, y + 0.5);
    ctx.textAlign = "left";
    ctx.fillStyle = current ? "#fff3d6" : "rgba(243,229,195,.82)";
    ctx.font = (current ? "bold " : "") + "11.5px Georgia, serif";
    const shortName = opp.name.replace(" the ", " ").replace("Mother Lowwater", "Mother L.");
    ctx.fillText(shortName, 52, y);
    ctx.textAlign = "right";
    ctx.font = "11px Georgia, serif";
    ctx.fillStyle = "rgba(243,229,195,.6)";
    ctx.fillText(opp.hp + " HP", 166, y);
    ctx.textAlign = "left";
  });

  const relicY = 188 + 8 * 27 + 8;
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 12.5px Georgia, serif";
  ctx.fillText("RELICS  " + state.relics.length + " / 12", 30, relicY);
  if (state.relics.length === 0) {
    ctx.font = "italic 11.5px Georgia, serif";
    ctx.fillStyle = "rgba(243,229,195,.65)";
    ctx.fillText("Win a ladder duel to draft one.", 30, relicY + 18);
  } else {
    state.relics.slice(0, 12).forEach((relicId, i) => {
      const relic = RELICS.find((r) => r.id === relicId);
      const x = 42 + (i % 6) * 24;
      const y = relicY + 24 + Math.floor(i / 6) * 26;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(39,75,87,.9)";
      ctx.fill();
      ctx.strokeStyle = "rgba(201,151,63,.7)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (relic) drawRelicIcon(ctx, relic.shape, x, y, 7.5);
    });
  }
  void ui;
}

function drawRightRail(ctx, state) {
  drawPanel(ctx, 1104, 148, 158, 330);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 12.5px Georgia, serif";
  ctx.fillText("TIDE FORECAST", 1116, 166);
  const forecast = tideForecast(state, 3);
  const labels = ["NOW", "NEXT", "THEN"];
  forecast.forEach((suitId, i) => {
    const y = 192 + i * 46;
    const suit = SUITS[suitId];
    fillRoundRect(ctx, 1114, y - 19, 138, 40, 8,
      i === 0 ? suit.color : "rgba(243,229,195,.12)");
    if (i === 0) strokeRoundRect(ctx, 1114, y - 19, 138, 40, 8, BRASS_LIGHT, 1.8);
    drawSuitGlyph(ctx, suitId, 1138, y, 13, i === 0 ? "#fff7e6" : suit.color);
    ctx.fillStyle = i === 0 ? "#fff7e6" : "rgba(243,229,195,.9)";
    ctx.font = "bold 14px Georgia, serif";
    ctx.fillText(suit.name.toUpperCase() + " +2", 1160, y - 7);
    ctx.font = "10.5px Georgia, serif";
    ctx.fillStyle = i === 0 ? "rgba(255,247,230,.85)" : "rgba(243,229,195,.6)";
    ctx.fillText(labels[i] + (i === 0 ? " — strikes harder" : " turn"), 1160, y + 10);
  });

  // Counter wheel reminder.
  const wheelY = 192 + 3 * 46 + 16;
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 12.5px Georgia, serif";
  ctx.fillText("COUNTER WHEEL +1", 1116, wheelY);
  const wheel = ["ember", "thorn", "bell", "tide"];
  wheel.forEach((suitId, i) => {
    const angle = -Math.PI / 2 + i * Math.PI / 2;
    const x = 1183 + Math.cos(angle) * 34;
    const y = wheelY + 52 + Math.sin(angle) * 34;
    drawSuitGlyph(ctx, suitId, x, y, 12);
    const nextAngle = -Math.PI / 2 + (i + 0.55) * Math.PI / 2;
    const ax = 1183 + Math.cos(nextAngle) * 34;
    const ay = wheelY + 52 + Math.sin(nextAngle) * 34;
    ctx.fillStyle = "rgba(232,207,138,.8)";
    ctx.font = "bold 13px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("›", ax, ay);
    ctx.textAlign = "left";
  });
  ctx.font = "10.5px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.7)";
  ctx.textAlign = "center";
  ctx.fillText("Ember›Thorn›Bell›Tide›Ember", 1183, wheelY + 108);
  ctx.textAlign = "left";

  if (state.turn >= 7) {
    const floodIn = 9 - state.turn;
    ctx.fillStyle = floodIn <= 0 ? "#f0a08a" : BRASS_LIGHT;
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(floodIn > 0 ? "FLOOD IN " + floodIn + (floodIn === 1 ? " TURN" : " TURNS") :
      "FLOOD WEAR " + (state.turn - 8) + " / TURN", 1183, 462);
    ctx.textAlign = "left";
  }
}

function drawLanes(ctx, state, ui, now) {
  const laneX = [188, 496, 804];
  const laneW = 288;
  const laneY = 148;
  const laneH = 330;
  const selected = ui.selectedUid
    ? state.player.hand.find((c) => c.uid === ui.selectedUid) : null;

  for (let lane = 0; lane < 3; lane++) {
    const x = laneX[lane];
    const isIntentLane = state.intent && state.intent.lane === lane;
    const canDrop = selected && canPlay(state, "player", selected, lane);
    fillRoundRect(ctx, x, laneY, laneW, laneH, 12, "rgba(16,30,34,.55)");
    strokeRoundRect(ctx, x, laneY, laneW, laneH, 12,
      canDrop ? BRASS_LIGHT : isIntentLane ? "rgba(220,120,80,.85)" : "rgba(201,151,63,.4)",
      canDrop ? 2.6 : 1.6);
    ui.laneHits.push({ lane, x, y: laneY, w: laneW, h: laneH });

    // Lane header with both power totals.
    const foePower = lanePower(state, lane, "foe");
    const myPower = lanePower(state, lane, "player");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff3d6";
    ctx.font = "bold 15px Georgia, serif";
    ctx.fillText(LANE_NAMES[lane].toUpperCase(),
      x + laneW / 2 - (isIntentLane ? 34 : 0), laneY + 17);
    if (isIntentLane) {
      fillRoundRect(ctx, x + laneW - 92, laneY + 7, 84, 19, 9, "#a8482a");
      ctx.fillStyle = "#fff3d6";
      ctx.font = "bold 10.5px Georgia, serif";
      ctx.fillText("FOE INTENT", x + laneW - 50, laneY + 17);
    }

    // Board cards: foe row above the clash line, yours below.
    const cardW = 86, cardH = 117, gap = 8;
    const drawRow = (cards, rowY) => {
      const totalW = cards.length * cardW + Math.max(0, cards.length - 1) * gap;
      const startX = x + (laneW - totalW) / 2;
      cards.forEach((card, i) => {
        const cx = startX + i * (cardW + gap);
        const bob = Math.sin(now * 0.002 + card.uid * 1.7) * 1.2;
        if (ui.hiddenUids && ui.hiddenUids.has(card.uid)) return;
        drawCardFace(ctx, card, cx, rowY + bob, cardW, cardH, cardDisplayOptions(state, card));
        ui.cardHits.push({ uid: card.uid, x: cx, y: rowY + bob, w: cardW, h: cardH, zone: "board" });
      });
      if (cards.length === 0) {
        ctx.strokeStyle = "rgba(243,229,195,.22)";
        ctx.setLineDash([5, 5]);
        roundRectPath(ctx, x + laneW / 2 - 43, rowY, cardW, cardH, 9);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(243,229,195,.4)";
        ctx.font = "italic 12px Georgia, serif";
        ctx.fillText("empty", x + laneW / 2, rowY + cardH / 2);
      }
    };
    drawRow(state.lanes[lane].foe, laneY + 32);

    // Clash divider: the two totals, big enough to read at thumbnail size.
    const clashY = laneY + 32 + cardH + 17;
    ctx.strokeStyle = "rgba(201,151,63,.55)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 14, clashY);
    ctx.lineTo(x + laneW - 14, clashY);
    ctx.stroke();
    const winning = myPower > foePower;
    const losing = foePower > myPower;
    fillRoundRect(ctx, x + laneW / 2 - 74, clashY - 16, 148, 32, 16,
      winning ? "#2f6e3e" : losing ? "#8c3220" : "#3d4a4a");
    strokeRoundRect(ctx, x + laneW / 2 - 74, clashY - 16, 148, 32, 16, BRASS_LIGHT, 1.6);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 19px Georgia, serif";
    ctx.fillText(foePower + "  vs  " + myPower, x + laneW / 2, clashY + 1);
    ctx.font = "bold 10.5px Georgia, serif";
    if (canDrop) {
      const added = selected.power + selected.buffPower +
        favouredBonus(state, "player", selected) +
        (state.lanes[lane].foe.some((r) => SUITS[selected.suit].beats === r.suit) ? 1 : 0);
      fillRoundRect(ctx, x + laneW / 2 - 88, clashY + 17, 176, 21, 10, "rgba(20,34,40,.94)");
      strokeRoundRect(ctx, x + laneW / 2 - 88, clashY + 17, 176, 21, 10, BRASS_LIGHT, 1.4);
      ctx.fillStyle = BRASS_LIGHT;
      ctx.font = "bold 12px Georgia, serif";
      ctx.fillText("Play here: +" + added + " power", x + laneW / 2, clashY + 28);
    } else {
      ctx.fillStyle = "rgba(255,243,214,.85)";
      ctx.fillText(winning ? "YOU WIN LANE +" + (myPower - foePower)
        : losing ? "FOE WINS LANE +" + (foePower - myPower) : "LANE HELD",
        x + laneW / 2, clashY + 27);
    }

    drawRow(state.lanes[lane].player, clashY + 42);
  }

  // Intent arrow from the foe's telegraphed card down to its lane.
  if (state.intent) {
    const hit = ui.cardHits.find((h) => h.uid === state.intent.uid && h.zone === "foe-hand");
    if (hit) {
      const fromX = hit.x + hit.w / 2;
      const fromY = hit.y + hit.h + 8;
      const toX = laneX[state.intent.lane] + laneW / 2;
      const toY = laneY - 4;
      ctx.save();
      ctx.strokeStyle = "rgba(240,150,90,.9)";
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 6]);
      ctx.lineDashOffset = -now * 0.03;
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.quadraticCurveTo((fromX + toX) / 2, fromY + 26, toX, toY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(240,150,90,.95)";
      ctx.beginPath();
      ctx.moveTo(toX, toY + 8);
      ctx.lineTo(toX - 7, toY - 4);
      ctx.lineTo(toX + 7, toY - 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawComboTracker(ctx, state, ui) {
  const fired = (state.combosBySide && state.playedMark &&
    state.playedMark.player === state.turn) ? state.combosBySide.player : [];
  const played = (state.playedBySide && state.playedMark &&
    state.playedMark.player === state.turn) ? state.playedBySide.player : [];
  drawPanel(ctx, 188, 486, 620, 52);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 12px Georgia, serif";
  ctx.fillText("COMBOS THIS TURN", 202, 502);
  ctx.font = "11.5px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.75)";
  const suitPips = played.map((c) => SUITS[c.suit].name).join(" + ") || "nothing played yet";
  ctx.fillText("Played: " + suitPips, 202, 522);
  // Eight combo chips, lit when fired.
  COMBOS.forEach((combo, i) => {
    const x = 452 + (i % 4) * 88;
    const y = 490 + Math.floor(i / 4) * 23;
    const lit = fired.includes(combo.id);
    fillRoundRect(ctx, x, y, 82, 20, 10, lit ? "#2f6e3e" : "rgba(243,229,195,.10)");
    if (lit) strokeRoundRect(ctx, x, y, 82, 20, 10, BRASS_LIGHT, 1.2);
    ctx.fillStyle = lit ? "#ffffff" : "rgba(243,229,195,.62)";
    ctx.font = "bold 10px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText((lit ? "✓ " : "") + combo.name, x + 41, y + 10.5);
    ctx.textAlign = "left";
  });
  void ui;
}

function drawLogStrip(ctx, state) {
  drawPanel(ctx, 820, 486, 272, 52);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 11px Georgia, serif";
  ctx.fillText("HARBOUR LOG", 834, 499);
  ctx.font = "11.5px Georgia, serif";
  const lines = state.log.slice(-2);
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? "#fff3d6" : "rgba(243,229,195,.62)";
    const shown = line.length > 36 ? line.slice(0, 35) + "…" : line;
    ctx.fillText(shown, 834, 515 + i * 15);
  });
}

function drawPlayerZone(ctx, state, ui, now) {
  // Keeper panel bottom-left.
  drawPanel(ctx, 18, 486, 158, 224);
  drawPortrait(ctx, PLAYER_PORTRAIT, 62, 540, 38);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("You", 108, 522);
  ctx.font = "italic 11px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.75)";
  ctx.fillText("New Keeper", 108, 540);
  drawHealthBar(ctx, 30, 590, 134, state.player.hp, state.player.maxHp, "LANTERN");
  drawEnergyOrbs(ctx, 30, 640, state.player.energy, state.player.maxEnergy);
  ctx.font = "11.5px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.75)";
  ctx.fillText("Deck " + state.player.deck.length + " · Discard " +
    state.player.discard.length, 30, 678);
  ctx.fillText("Turn " + state.turn + " · " + state.mode.toUpperCase(), 30, 696);

  // Your hand, large and readable; hover/selection lifts the card.
  const hand = state.player.hand;
  const cardW = 118, cardH = 164, gap = 8;
  const totalW = hand.length * cardW + Math.max(0, hand.length - 1) * gap;
  const startX = 640 - totalW / 2;
  const baseY = 546;
  ctx.textAlign = "center";
  hand.forEach((card, i) => {
    const x = startX + i * (cardW + gap);
    const cost = cardCost(state, "player", card);
    const affordable = cost <= state.player.energy && state.phase === "play" && !state.result;
    const isSelected = ui.selectedUid === card.uid;
    const isHover = ui.hoverUid === card.uid;
    const lift = isSelected ? -20 : isHover ? -10 : 0;
    const sway = Math.sin(now * 0.0016 + i * 0.9) * 0.8;
    drawCardFace(ctx, card, x, baseY + lift + sway, cardW, cardH, {
      ...cardDisplayOptions(state, card),
      costShown: cost,
      selected: isSelected,
      glow: affordable && !isSelected,
      dimmed: !affordable,
    });
    // Number key badge.
    ctx.beginPath();
    ctx.arc(x + cardW - 13, baseY + lift + sway + cardH - 40, 10, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(20,34,40,.88)";
    ctx.fill();
    ctx.strokeStyle = "rgba(232,207,138,.7)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = BRASS_LIGHT;
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillText(String(i + 1), x + cardW - 13, baseY + lift + sway + cardH - 39.5);
    ui.cardHits.push({ uid: card.uid, x, y: baseY + lift + sway, w: cardW, h: cardH, zone: "hand" });
  });

  // Action column bottom-right.
  const busy = ui.busy || state.phase !== "play" || !!state.result;
  drawButton(ctx, ui, "end-turn", 1104, 546, 158, 58,
    state.result ? "DUEL OVER" : busy ? "RESOLVING…" : "END TURN", {
      primary: true, disabled: busy, fontSize: 19,
      sub: busy ? "" : "Space · clash all lanes",
    });
  drawButton(ctx, ui, "help", 1104, 614, 74, 38, "Help", { fontSize: 14 });
  drawButton(ctx, ui, "pause", 1188, 614, 74, 38, "Pause", { fontSize: 14 });
  drawButton(ctx, ui, "mute", 1104, 660, 74, 38, ui.muted ? "Unmute" : "Mute", { fontSize: 14 });
  drawButton(ctx, ui, "quit", 1188, 660, 74, 38, "Title", { fontSize: 14 });
}

export function drawFloaters(ctx, ui, now) {
  for (const floater of ui.floaters) {
    const age = (now - floater.born) / floater.life;
    if (age < 0 || age > 1) continue;
    ctx.save();
    ctx.globalAlpha = age < 0.75 ? 1 : 1 - (age - 0.75) / 0.25;
    ctx.fillStyle = floater.color;
    ctx.strokeStyle = "rgba(16,24,28,.85)";
    ctx.lineWidth = 3.5;
    ctx.font = "bold " + (floater.size || 22) + "px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const y = floater.y - age * 46;
    ctx.strokeText(floater.text, floater.x, y);
    ctx.fillText(floater.text, floater.x, y);
    ctx.restore();
  }
}

export function drawParticles(ctx, ui, now) {
  for (const particle of ui.particles) {
    const age = (now - particle.born) / particle.life;
    if (age < 0 || age > 1) continue;
    const x = particle.x + particle.vx * age * particle.life / 16;
    const y = particle.y + particle.vy * age * particle.life / 16 +
      particle.gravity * age * age * 90;
    ctx.save();
    ctx.globalAlpha = 1 - age * 0.85;
    ctx.translate(x, y);
    ctx.rotate(particle.spin * age * 6);
    ctx.fillStyle = particle.color;
    if (particle.shape === "fleck") {
      ctx.fillRect(-particle.size, -particle.size * 0.4, particle.size * 2, particle.size * 0.8);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawBanner(ctx, ui, now) {
  if (!ui.banner) return;
  const age = (now - ui.banner.born) / ui.banner.life;
  if (age < 0 || age > 1) return;
  const scaleIn = age < 0.14 ? 0.8 + (age / 0.14) * 0.2 : 1;
  const alpha = age > 0.8 ? 1 - (age - 0.8) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(640, 300);
  ctx.scale(scaleIn, scaleIn);
  ctx.rotate(-0.018);
  fillRoundRect(ctx, -228, -34, 456, 68, 14, "rgba(24,38,44,.94)");
  strokeRoundRect(ctx, -228, -34, 456, 68, 14, BRASS_LIGHT, 2.2);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 26px Georgia, serif";
  ctx.fillText(ui.banner.text, 0, ui.banner.sub ? -11 : 0);
  if (ui.banner.sub) {
    ctx.fillStyle = "#fff3d6";
    ctx.font = "14px Georgia, serif";
    ctx.fillText(ui.banner.sub, 0, 17);
  }
  ctx.restore();
}

export function drawGhostCards(ctx, ui, now) {
  for (const ghost of ui.ghosts) {
    const t = Math.min(1, Math.max(0, (now - ghost.born) / ghost.life));
    const ease = 1 - Math.pow(1 - t, 3);
    const x = ghost.x0 + (ghost.x1 - ghost.x0) * ease;
    const y = ghost.y0 + (ghost.y1 - ghost.y0) * ease - Math.sin(t * Math.PI) * 34;
    const w = ghost.w0 + (ghost.w1 - ghost.w0) * ease;
    const h = w * 1.395;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(Math.sin(t * Math.PI) * ghost.tilt);
    ctx.translate(-w / 2, -h / 2);
    if (ghost.faceDown && t < 0.5) drawCardBack(ctx, 0, 0, w, h);
    else drawCardFace(ctx, ghost.card, 0, 0, w, h, ghost.options || {});
    ctx.restore();
  }
}

export function drawDuelTable(ctx, state, ui, progress, now) {
  ui.buttons = [];
  ui.cardHits = [];
  ui.laneHits = [];
  ctx.save();
  if (ui.shakeUntil && now < ui.shakeUntil) {
    const strength = ui.shakeStrength || 5;
    ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
  }
  drawTableBackground(ctx, now);
  drawFoeHeader(ctx, state, ui);
  drawLeftRail(ctx, state, ui, progress);
  drawRightRail(ctx, state);
  drawLanes(ctx, state, ui, now);
  drawComboTracker(ctx, state, ui);
  drawLogStrip(ctx, state);
  drawPlayerZone(ctx, state, ui, now);
  drawGhostCards(ctx, ui, now);
  drawParticles(ctx, ui, now);
  drawFloaters(ctx, ui, now);
  drawBanner(ctx, ui, now);
  ctx.restore();
}
