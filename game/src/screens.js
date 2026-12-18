// screens.js — everything around the duel table: the harbour title
// screen with five modes and the keeper ladder, the lantern draft, win
// and loss flourishes with stats and relic choices, help/pause overlays
// and the autopilot test report.

import { SUITS, SUIT_ORDER, COMBOS, KEYWORDS, CARD_BY_ID } from "./card-catalog.js";
import { OPPONENTS, RELICS, MEDALS, MODES } from "./harbor-roster.js";
import { duelGrade, duelScore } from "./duel-rules.js";
import {
  INK, PARCHMENT, BRASS, BRASS_LIGHT, fillRoundRect, strokeRoundRect,
  drawSuitGlyph, drawCardFace, drawPortrait, drawLantern,
  drawRelicIcon, drawMedalIcon,
} from "./card-art.js";
import { drawPanel, drawButton, drawParticles } from "./table-render.js";

function drawHarbourBackdrop(ctx, now) {
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, "#1b3038");
  sky.addColorStop(0.52, "#2c4a4a");
  sky.addColorStop(0.72, "#7a5a3a");
  sky.addColorStop(0.78, "#274b57");
  sky.addColorStop(1, "#16282e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);
  // Low sun over the water.
  const sun = ctx.createRadialGradient(640, 548, 10, 640, 548, 340);
  sun.addColorStop(0, "rgba(255,196,110,.75)");
  sun.addColorStop(0.25, "rgba(240,160,90,.32)");
  sun.addColorStop(1, "rgba(240,160,90,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 200, 1280, 520);
  ctx.fillStyle = "#f6c97e";
  ctx.beginPath();
  ctx.arc(640, 548, 42, 0, Math.PI * 2);
  ctx.fill();
  // Water strokes.
  ctx.strokeStyle = "rgba(243,229,195,.28)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = 566 + i * 6;
    const w = 60 + ((i * 53) % 190);
    const x = 640 - w / 2 + Math.sin(now * 0.001 + i) * 9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.stroke();
  }
  // Rooftop silhouettes left and right, lighthouse far right.
  ctx.fillStyle = "#12242c";
  const roofs = [0, 70, 150, 235, 905, 985, 1065, 1150];
  roofs.forEach((x, i) => {
    const h = 120 + (i % 3) * 46;
    ctx.fillRect(x, 720 - h, 92, h);
    ctx.beginPath();
    ctx.moveTo(x - 6, 720 - h);
    ctx.lineTo(x + 46, 720 - h - 42);
    ctx.lineTo(x + 98, 720 - h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,205,120,.85)";
    for (let wy = 0; wy < 3; wy++) {
      for (let wx = 0; wx < 2; wx++) {
        if ((i + wy + wx) % 2 === 0) {
          ctx.fillRect(x + 16 + wx * 38, 720 - h + 26 + wy * 34, 13, 17);
        }
      }
    }
    ctx.fillStyle = "#12242c";
  });
  ctx.fillRect(1216, 330, 34, 390);
  ctx.fillStyle = "#f6e3ba";
  ctx.fillRect(1210, 306, 46, 26);
  const beam = ctx.createLinearGradient(1210, 319, 760, 250);
  beam.addColorStop(0, "rgba(255,230,170,.4)");
  beam.addColorStop(1, "rgba(255,230,170,0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(1212, 308);
  ctx.lineTo(740, 232);
  ctx.lineTo(760, 330);
  ctx.lineTo(1212, 330);
  ctx.closePath();
  ctx.fill();
  // String of harbour lanterns across the top.
  for (let i = 0; i < 13; i++) {
    const x = 70 + i * 95;
    const y = 26 + Math.sin(i * 0.9) * 9;
    ctx.strokeStyle = "rgba(20,30,36,.7)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 48, y - 12);
    ctx.quadraticCurveTo(x, y + 8, x + 48, y - 12);
    ctx.stroke();
    drawLantern(ctx, x, y + 16, 11, true);
  }
}

export function drawTitleScreen(ctx, ui, progress, now) {
  ui.buttons = [];
  ui.cardHits = [];
  ui.laneHits = [];
  drawHarbourBackdrop(ctx, now);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(10,18,22,.55)";
  ctx.font = "bold 76px Georgia, serif";
  ctx.fillText("GLASS HARBOR", 643, 96);
  ctx.fillStyle = "#fff3d6";
  ctx.fillText("GLASS HARBOR", 640, 92);
  ctx.font = "italic 19px Georgia, serif";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.fillText("Open-hand tide duels — every hand face-up, the tide decides.", 640, 140);
  // Four suit glyphs under the title.
  SUIT_ORDER.forEach((suitId, i) => {
    drawSuitGlyph(ctx, suitId, 560 + i * 54, 172, 15);
  });

  // Mode buttons, left column.
  drawPanel(ctx, 36, 202, 348, 342, "rgba(18,32,38,.96)");
  ctx.textAlign = "left";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 14px Georgia, serif";
  ctx.fillText("CHOOSE YOUR WATCH", 56, 226);
  MODES.forEach((mode, i) => {
    const y = 244 + i * 59;
    let label = mode.name;
    if (mode.id === "campaign" && progress.beaten > 0) {
      label += "  ·  " + Math.min(progress.beaten, 8) + "/8 beaten";
    }
    if (mode.id === "storm" && progress.stormBest > 0) {
      label += "  ·  best streak " + progress.stormBest;
    }
    if (mode.id === "daily" && progress.dailyDone) label += "  ·  done today";
    drawButton(ctx, ui, "mode-" + mode.id, 56, y, 308, 50, label, {
      primary: i === 0, fontSize: 17, sub: mode.blurb,
    });
  });

  // How to play, centre column.
  drawPanel(ctx, 404, 202, 452, 342, "rgba(18,32,38,.96)");
  ctx.textAlign = "left";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 14px Georgia, serif";
  ctx.fillText("HOW A DUEL WORKS", 426, 226);
  const steps = [
    ["1 · READ", "Both hands are face-up. The foe's next play is telegraphed."],
    ["2 · PLAY", "Spend lantern oil into 3 lanes: West Dock, Night Market, Lighthouse."],
    ["3 · RIDE THE TIDE", "The forecast favours one suit each turn: those cards strike +2."],
    ["4 · COUNTER", "Ember›Thorn›Bell›Tide›Ember. Countering in-lane adds +1 power."],
    ["5 · CLASH", "Lane power chews through rival cards; overflow hits their lantern."],
    ["6 · COMBO", "Pairs, trios, full spectrum, cost ladders — 8 recipes every turn."],
  ];
  steps.forEach(([head, body], i) => {
    const y = 254 + i * 40;
    ctx.fillStyle = BRASS_LIGHT;
    ctx.font = "bold 13.5px Georgia, serif";
    ctx.fillText(head, 426, y);
    ctx.fillStyle = "rgba(243,229,195,.92)";
    ctx.font = "13px Georgia, serif";
    ctx.fillText(body, 426, y + 17);
  });
  ctx.font = "italic 12.5px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.7)";
  ctx.fillText("36 named cards · 4 suits · 8 keepers · 12 relics · 18 medals · flood from turn 9", 426, 512);
  ctx.fillText("Mouse or keys 1-8 + Q/W/E · Space ends turn · H help · M mute", 426, 532);

  // Card fan preview, right column: one legend per suit.
  drawPanel(ctx, 876, 202, 368, 342, "rgba(18,32,38,.96)");
  ctx.textAlign = "left";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 14px Georgia, serif";
  ctx.fillText("THE FOUR SUITS — 36 CARDS", 898, 226);
  const legends = ["ember-8", "tide-8", "thorn-8", "bell-8"];
  legends.forEach((defId, i) => {
    const def = CARD_BY_ID[defId];
    const card = { ...def, defId, health: def.health, maxHealth: def.health, buffPower: 0, buffHealth: 0, lane: -1, side: "player" };
    const angle = (i - 1.5) * 0.11;
    const cx = 952 + i * 72;
    const cy = 392 + Math.abs(i - 1.5) * 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    drawCardFace(ctx, card, -56, -88, 112, 156, { effPower: def.power, glow: i === 1 });
    ctx.restore();
  });
  SUIT_ORDER.forEach((suitId, i) => {
    const suit = SUITS[suitId];
    const x = 916 + i * 84;
    drawSuitGlyph(ctx, suitId, x, 508, 12);
    ctx.fillStyle = "#fff3d6";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(suit.name, x + 16, 508);
  });

  // Keeper ladder + medals strip along the bottom.
  drawPanel(ctx, 36, 558, 1208, 140, "rgba(18,32,38,.97)");
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillText("THE KEEPER LADDER — BEAT THEM ALL, DRAFT A RELIC AFTER EACH WIN", 56, 580);
  OPPONENTS.forEach((opp, i) => {
    const x = 92 + i * 104;
    const beaten = progress.beaten > i;
    const current = progress.beaten === i;
    drawPortrait(ctx, opp, x, 632, 30);
    if (beaten) {
      ctx.beginPath();
      ctx.arc(x + 24, 610, 11, 0, Math.PI * 2);
      ctx.fillStyle = "#7fae4c";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 12px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("✓", x + 24, 610.5);
    }
    if (current) {
      ctx.beginPath();
      ctx.arc(x, 632, 34, 0, Math.PI * 2);
      ctx.strokeStyle = BRASS_LIGHT;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    ctx.fillStyle = current ? "#fff3d6" : "rgba(243,229,195,.85)";
    ctx.font = "bold 11.5px Georgia, serif";
    ctx.textAlign = "center";
    const shortNames = ["Pip", "Marla", "Tomas", "Briar", "Cass", "Odo", "Vera", "Mother"];
    ctx.fillText(shortNames[i], x, 674);
    ctx.font = "10.5px Georgia, serif";
    ctx.fillStyle = "rgba(243,229,195,.6)";
    ctx.fillText(opp.hp + " HP", x, 689);
    ctx.textAlign = "left";
  });
  // Medals summary at the right of the strip.
  const earned = progress.medals.length;
  drawMedalIcon(ctx, 1168, 622, 24, earned > 0);
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 15px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(earned + " / 18", 1168, 664);
  ctx.font = "11px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.7)";
  ctx.fillText("MEDALS", 1168, 682);
  ctx.textAlign = "left";
  drawParticles(ctx, ui, now);
}

export function drawDraftScreen(ctx, ui, draft, now) {
  ui.buttons = [];
  ui.cardHits = [];
  ui.laneHits = [];
  drawHarbourBackdrop(ctx, now);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 44px Georgia, serif";
  ctx.fillText("LANTERN DRAFT", 640, 74);
  ctx.font = "italic 17px Georgia, serif";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.fillText("Pick " + (draft.picks.length + 1) + " of 12 — each pick enters your deck twice. " +
    "Build for tide, counters and combos.", 640, 112);

  draft.choices.forEach((defId, i) => {
    const def = CARD_BY_ID[defId];
    const card = { ...def, defId, health: def.health, maxHealth: def.health, buffPower: 0, buffHealth: 0, lane: -1, side: "player" };
    const x = 300 + i * 230;
    const hovered = ui.mouse && ui.mouse.x >= x && ui.mouse.x <= x + 170 &&
      ui.mouse.y >= 170 && ui.mouse.y <= 406;
    drawCardFace(ctx, card, x, hovered ? 156 : 170, 170, 236, {
      effPower: def.power, selected: hovered, glow: true,
    });
    ctx.fillStyle = BRASS_LIGHT;
    ctx.font = "bold 15px Georgia, serif";
    ctx.fillText("Pick " + (i + 1) + "  (key " + (i + 1) + ")", x + 85, 436);
    ui.buttons.push({ id: "draft-pick", x, y: 150, w: 170, h: 270, data: i });
  });

  // Picks so far, as a readable strip with suit counts.
  drawPanel(ctx, 140, 472, 1000, 196, "rgba(18,32,38,.9)");
  ctx.textAlign = "left";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 14px Georgia, serif";
  ctx.fillText("YOUR DRAFTED DECK (" + draft.picks.length + " / 12 PICKS = " +
    draft.picks.length * 2 + " CARDS)", 166, 498);
  const counts = { ember: 0, tide: 0, thorn: 0, bell: 0 };
  draft.picks.forEach((defId, i) => {
    const def = CARD_BY_ID[defId];
    counts[def.suit] += 1;
    const card = { ...def, defId, health: def.health, maxHealth: def.health, buffPower: 0, buffHealth: 0, lane: -1, side: "player" };
    drawCardFace(ctx, card, 166 + i * 80, 518, 72, 100, { effPower: def.power });
  });
  if (draft.picks.length === 0) {
    ctx.font = "italic 14px Georgia, serif";
    ctx.fillStyle = "rgba(243,229,195,.65)";
    ctx.fillText("Nothing drafted yet — your first pick sets the suit of the deck.", 166, 570);
  }
  SUIT_ORDER.forEach((suitId, i) => {
    const x = 166 + i * 150;
    drawSuitGlyph(ctx, suitId, x + 12, 644, 11);
    ctx.fillStyle = "#fff3d6";
    ctx.font = "bold 13px Georgia, serif";
    ctx.fillText(SUITS[suitId].name + " × " + counts[suitId] * 2, x + 30, 644);
  });
  drawButton(ctx, ui, "draft-quit", 1010, 622, 104, 38, "Abandon", { fontSize: 14 });
}

function drawStatsGrid(ctx, state, x, y) {
  const rows = [
    ["Turns", String(state.turn)],
    ["Damage dealt", String(state.stats.damageDealt)],
    ["Damage taken", String(state.stats.damageTaken)],
    ["Combos fired", String(state.stats.combos)],
    ["Counterplays", String(state.stats.counterplays)],
    ["Cards played", String(state.stats.cardsPlayed)],
    ["Lowest lantern", String(Math.max(0, state.stats.lowestHp)) + " HP"],
    ["Score", String(duelScore(state))],
  ];
  rows.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = x + col * 230;
    const cy = y + row * 34;
    fillRoundRect(ctx, cx, cy - 14, 214, 29, 7, "rgba(243,229,195,.08)");
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(243,229,195,.75)";
    ctx.font = "13px Georgia, serif";
    ctx.fillText(label, cx + 12, cy);
    ctx.textAlign = "right";
    ctx.fillStyle = "#fff3d6";
    ctx.font = "bold 16px Georgia, serif";
    ctx.fillText(value, cx + 202, cy);
  });
  ctx.textAlign = "left";
}

export function drawEndScreen(ctx, state, ui, endInfo, now) {
  // The table is already drawn beneath; dim it and land the flourish.
  const won = state.result === "win";
  ctx.fillStyle = won ? "rgba(24,40,34,.55)" : "rgba(30,22,26,.62)";
  ctx.fillRect(0, 0, 1280, 720);
  if (won) {
    // Sunburst rays behind the panel.
    ctx.save();
    ctx.translate(640, 330);
    ctx.rotate(now * 0.00012);
    for (let i = 0; i < 18; i++) {
      ctx.rotate(Math.PI / 9);
      ctx.fillStyle = i % 2 ? "rgba(246,201,126,.07)" : "rgba(246,201,126,.03)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(560, -34);
      ctx.lineTo(560, 34);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  ui.buttons = [];
  const panelX = 290, panelY = 92, panelW = 700, panelH = 536;
  drawPanel(ctx, panelX, panelY, panelW, panelH,
    won ? "rgba(26,46,40,.96)" : "rgba(44,32,36,.96)");
  strokeRoundRect(ctx, panelX, panelY, panelW, panelH, 10, won ? BRASS_LIGHT : "#a86a5a", 2.4);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  drawPortrait(ctx, state.opponent, 640, panelY + 74, 44);
  ctx.fillStyle = won ? "#ffe9b8" : "#f0c9b8";
  ctx.font = "bold 54px Georgia, serif";
  ctx.fillText(won ? "VICTORY" : "DEFEAT", 640, panelY + 156);
  ctx.font = "italic 15.5px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.92)";
  ctx.fillText(state.cause, 640, panelY + 192);
  if (endInfo.headline) {
    ctx.font = "bold 15px Georgia, serif";
    ctx.fillStyle = BRASS_LIGHT;
    ctx.fillText(endInfo.headline, 640, panelY + 218);
  }

  if (won) {
    // Grade medallion.
    ctx.beginPath();
    ctx.arc(panelX + panelW - 78, panelY + 78, 40, 0, Math.PI * 2);
    ctx.fillStyle = BRASS;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = BRASS_LIGHT;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = "bold 42px Georgia, serif";
    ctx.fillText(duelGrade(state), panelX + panelW - 78, panelY + 80);
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillStyle = BRASS_LIGHT;
    ctx.fillText("GRADE", panelX + panelW - 78, panelY + 132);
  }

  drawStatsGrid(ctx, state, panelX + 118, panelY + 262);

  if (won && endInfo.relicChoices && endInfo.relicChoices.length) {
    ctx.textAlign = "center";
    ctx.fillStyle = BRASS_LIGHT;
    ctx.font = "bold 16px Georgia, serif";
    ctx.fillText("DRAFT A RELIC — CHOOSE 1 OF 3", 640, panelY + 416);
    endInfo.relicChoices.forEach((relic, i) => {
      const x = 356 + i * 196;
      const y = panelY + 434;
      const hovered = ui.mouse && ui.mouse.x >= x && ui.mouse.x <= x + 176 &&
        ui.mouse.y >= y && ui.mouse.y <= y + 78;
      fillRoundRect(ctx, x, y - (hovered ? 3 : 0), 176, 78, 10,
        hovered ? "rgba(61,90,102,.95)" : "rgba(39,75,87,.92)");
      strokeRoundRect(ctx, x, y - (hovered ? 3 : 0), 176, 78, 10, BRASS, 1.6);
      drawRelicIcon(ctx, relic.shape, x + 30, y + 32 - (hovered ? 3 : 0), 15);
      ctx.textAlign = "left";
      ctx.fillStyle = "#fff3d6";
      ctx.font = "bold 13.5px Georgia, serif";
      ctx.fillText(relic.name, x + 54, y + 24 - (hovered ? 3 : 0));
      ctx.font = "11px Georgia, serif";
      ctx.fillStyle = "rgba(243,229,195,.85)";
      const words = relic.text.split(" ");
      let line1 = "", line2 = "";
      for (const word of words) {
        if ((line1 + " " + word).trim().length <= 24 && !line2) line1 = (line1 + " " + word).trim();
        else line2 = (line2 + " " + word).trim();
      }
      ctx.fillText(line1, x + 14, y + 50 - (hovered ? 3 : 0));
      if (line2) ctx.fillText(line2, x + 14, y + 65 - (hovered ? 3 : 0));
      ui.buttons.push({ id: "relic-pick", x, y, w: 176, h: 78, data: relic.id });
    });
  } else {
    const primaryLabel = endInfo.primaryLabel || (won ? "Next Keeper" : "Try Again");
    drawButton(ctx, ui, "end-primary", 440, panelY + 448, 190, 52, primaryLabel, {
      primary: true, fontSize: 17,
    });
    drawButton(ctx, ui, "end-title", 650, panelY + 448, 190, 52, "Back to Title", {
      fontSize: 16,
    });
    if (!won) {
      ctx.textAlign = "center";
      ctx.font = "italic 13px Georgia, serif";
      ctx.fillStyle = "rgba(243,229,195,.75)";
      ctx.fillText("Tip: counter the telegraphed intent suit, and save big cards for their tide.", 640, panelY + 424);
    }
  }
  drawParticles(ctx, ui, now);
}

export function drawHelpOverlay(ctx, ui) {
  ctx.fillStyle = "rgba(12,20,24,.78)";
  ctx.fillRect(0, 0, 1280, 720);
  ui.buttons = [];
  drawPanel(ctx, 190, 56, 900, 608, "rgba(22,38,44,.97)");
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText("Keeper's Handbook", 230, 96);
  ctx.font = "italic 14px Georgia, serif";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.fillText("Glass Harbor — open hands, honest tides. Esc or H closes.", 230, 126);

  ctx.font = "bold 15px Georgia, serif";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.fillText("THE DUEL", 230, 162);
  ctx.font = "13.5px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.94)";
  const duelLines = [
    "Both hands are face-up and the foe's next play is telegraphed with an arrow.",
    "Spend lantern oil (grows 3 to 9) playing cards into the West Dock, Night",
    "Market and Lighthouse Steps — at most 3 cards per side per lane.",
    "The tide forecast favours one suit per turn: favoured cards strike +2.",
    "Counter wheel Ember›Thorn›Bell›Tide›Ember: countering a rival in your",
    "lane adds +1. After the foe answers, lanes clash: power damages rival",
    "cards front-first, overflow hits the keeper, Guards soak overflow first.",
    "From turn 9 the flood wears both lanterns for growing damage.",
  ];
  duelLines.forEach((line, i) => ctx.fillText(line, 230, 188 + i * 21));

  ctx.font = "bold 15px Georgia, serif";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.fillText("KEYWORDS", 230, 376);
  Object.values(KEYWORDS).forEach((kw, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 230 + col * 292;
    const y = 402 + row * 40;
    ctx.font = "bold 13px Georgia, serif";
    ctx.fillStyle = "#fff3d6";
    ctx.fillText(kw.label, x, y);
    ctx.font = "11.5px Georgia, serif";
    ctx.fillStyle = "rgba(243,229,195,.8)";
    const words = kw.help.split(" ");
    let line = "";
    const lines = [];
    for (const word of words) {
      if ((line + " " + word).length > 38 && line) { lines.push(line); line = word; }
      else line = (line + " " + word).trim();
    }
    if (line) lines.push(line);
    lines.slice(0, 2).forEach((l, j) => ctx.fillText(l, x, y + 15 + j * 13));
  });

  ctx.font = "bold 15px Georgia, serif";
  ctx.fillStyle = BRASS_LIGHT;
  ctx.fillText("THE 8 COMBOS (ONCE EACH PER TURN)", 230, 538);
  COMBOS.forEach((combo, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 230 + col * 452;
    const y = 564 + row * 24;
    ctx.font = "bold 12.5px Georgia, serif";
    ctx.fillStyle = "#fff3d6";
    ctx.fillText(combo.name, x, y);
    ctx.font = "12px Georgia, serif";
    ctx.fillStyle = "rgba(243,229,195,.82)";
    ctx.fillText(combo.need + " → " + combo.reward, x + 128, y);
  });
  drawButton(ctx, ui, "help-close", 980, 84, 72, 38, "Close", { fontSize: 14 });
}

export function drawPauseOverlay(ctx, ui) {
  ctx.fillStyle = "rgba(12,20,24,.72)";
  ctx.fillRect(0, 0, 1280, 720);
  ui.buttons = [];
  drawPanel(ctx, 440, 220, 400, 280, "rgba(22,38,44,.97)");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  drawLantern(ctx, 640, 282, 20, true);
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 34px Georgia, serif";
  ctx.fillText("Paused", 640, 336);
  ctx.font = "italic 14px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.8)";
  ctx.fillText("The tide waits for no keeper — except now.", 640, 366);
  drawButton(ctx, ui, "pause-resume", 520, 396, 240, 48, "Resume Duel", { primary: true, fontSize: 17 });
  drawButton(ctx, ui, "pause-title", 520, 456, 240, 42, "Abandon to Title", { fontSize: 15 });
}

export function drawTestScreen(ctx, ui, result) {
  ui.buttons = [];
  ctx.fillStyle = "#16282e";
  ctx.fillRect(0, 0, 1280, 720);
  drawPanel(ctx, 240, 52, 800, 616, "rgba(22,38,44,.97)");
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText("Autopilot Play-Test", 290, 116);
  const pass = result.sawWin && result.sawLose && result.allFinished;
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillStyle = pass ? "#9fce6a" : "#f0a08a";
  ctx.fillText(pass ? "PASS — win path and loss path both reached through real handlers"
    : "FAIL — see runs below", 290, 152);
  ctx.font = "14px Georgia, serif";
  ctx.fillStyle = "rgba(243,229,195,.92)";
  result.runs.slice(0, 8).forEach((run, i) => {
    ctx.fillText("seed " + run.seed + " vs " + OPPONENTS[run.foe].name + ": " +
      run.result.toUpperCase() + " in " + run.turns + " turns · lantern " +
      run.playerHp + " vs " + run.foeHp + " · combos " + run.combos +
      " · events " + run.events, 290, 192 + i * 26);
  });
  ctx.fillStyle = BRASS_LIGHT;
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText("Ladder balance — competent autopilot wins of 12 per keeper:", 290, 430);
  result.ladder.forEach((row, i) => {
    const y = 456 + i * 22;
    ctx.font = "13.5px Georgia, serif";
    ctx.fillStyle = "rgba(243,229,195,.92)";
    ctx.fillText((i + 1) + ". " + OPPONENTS[row.foe].name, 290, y);
    fillRoundRect(ctx, 560, y - 8, 300, 16, 8, "rgba(243,229,195,.14)");
    fillRoundRect(ctx, 560, y - 8, 300 * row.wins / row.of, 16, 8, "#7fae4c");
    ctx.fillStyle = "#fff3d6";
    ctx.font = "bold 13px Georgia, serif";
    ctx.fillText(row.wins + " / " + row.of, 876, y);
  });
  drawButton(ctx, ui, "test-title", 540, 622, 200, 38, "Back to Title", { fontSize: 15 });
}

export function medalName(id) {
  const medal = MEDALS.find((m) => m.id === id);
  return medal ? medal.name : id;
}

export { PARCHMENT };
