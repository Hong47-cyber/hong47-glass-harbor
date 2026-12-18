// card-art.js — all of Glass Harbor's artwork is drawn in code: card
// faces with big suit glyphs (flame, wave, spike, bell — shape and
// colour together), keeper portraits, relic and medal icons, lanterns.
// No image files; the parchment-and-brass look is pure canvas paths.

import { SUITS, RARITY, KEYWORDS, keywordBase, keywordAmount } from "./card-catalog.js";

export const INK = "#22303a";
export const PARCHMENT = "#f3e5c3";
export const PARCHMENT_DARK = "#e3cd9c";
export const BRASS = "#c9973f";
export const BRASS_LIGHT = "#e8cf8a";

export function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function fillRoundRect(ctx, x, y, w, h, r, fill) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function strokeRoundRect(ctx, x, y, w, h, r, stroke, width) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width || 1;
  ctx.stroke();
}

export function drawSuitGlyph(ctx, suitId, cx, cy, size, color) {
  const suit = SUITS[suitId];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color || suit.color;
  ctx.strokeStyle = color || suit.color;
  const s = size;
  if (suit.shape === "flame") {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.75, -s * 0.25, s * 0.62, s * 0.55, 0, s * 0.92);
    ctx.bezierCurveTo(-s * 0.62, s * 0.55, -s * 0.75, -s * 0.25, 0, -s);
    ctx.fill();
    ctx.fillStyle = "rgba(255,214,140,.9)";
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.28);
    ctx.bezierCurveTo(s * 0.36, s * 0.12, s * 0.3, s * 0.55, 0, s * 0.74);
    ctx.bezierCurveTo(-s * 0.3, s * 0.55, -s * 0.36, s * 0.12, 0, -s * 0.28);
    ctx.fill();
  } else if (suit.shape === "wave") {
    ctx.lineWidth = s * 0.34;
    ctx.lineCap = "round";
    for (const dy of [-s * 0.48, 0, s * 0.48]) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.95, dy + s * 0.18);
      ctx.bezierCurveTo(-s * 0.45, dy - s * 0.42, -s * 0.1, dy + s * 0.5, s * 0.35, dy);
      ctx.bezierCurveTo(s * 0.62, dy - s * 0.3, s * 0.8, dy - s * 0.18, s * 0.95, dy + s * 0.05);
      ctx.stroke();
    }
  } else if (suit.shape === "spike") {
    // A thorn branch: curved stem with three sharp spikes and a leaf.
    ctx.lineWidth = s * 0.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-s * 0.55, s * 0.95);
    ctx.quadraticCurveTo(-s * 0.1, 0, s * 0.35, -s * 0.95);
    ctx.stroke();
    for (const [tx, ty, angle] of [[-s * 0.32, s * 0.45, -0.9], [-s * 0.08, -s * 0.05, 0.7], [s * 0.16, -s * 0.5, -0.8]]) {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.62);
      ctx.lineTo(s * 0.2, s * 0.18);
      ctx.lineTo(-s * 0.2, s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.ellipse(s * 0.42, s * 0.42, s * 0.42, s * 0.2, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Bell: dome, skirt, clapper and crown loop.
    ctx.beginPath();
    ctx.arc(0, -s * 0.78, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, -s * 0.62);
    ctx.bezierCurveTo(-s * 0.62, -s * 0.1, -s * 0.66, s * 0.38, -s * 0.85, s * 0.62);
    ctx.lineTo(s * 0.85, s * 0.62);
    ctx.bezierCurveTo(s * 0.66, s * 0.38, s * 0.62, -s * 0.1, s * 0.28, -s * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-s * 0.9, s * 0.62, s * 1.8, s * 0.16);
    ctx.beginPath();
    ctx.arc(0, s * 0.95, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,240,200,.55)";
    ctx.beginPath();
    ctx.ellipse(-s * 0.3, -s * 0.05, s * 0.14, s * 0.42, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMotifScene(ctx, card, x, y, w, h) {
  const suit = SUITS[card.suit];
  // Pale suit-tinted sky with a low sun/moon disc.
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, suit.pale);
  grad.addColorStop(1, "#f7ecd2");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "rgba(255,250,230,.85)";
  ctx.beginPath();
  ctx.arc(x + w * 0.78, y + h * 0.3, h * 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Distant harbour silhouette depends on the card's motif variant.
  ctx.fillStyle = suit.deep;
  ctx.globalAlpha = 0.55;
  if (card.motif === 0) {
    // Lighthouse on rocks.
    const lx = x + w * 0.16;
    ctx.fillRect(lx, y + h * 0.32, w * 0.09, h * 0.68);
    ctx.beginPath();
    ctx.moveTo(lx - w * 0.03, y + h * 0.32);
    ctx.lineTo(lx + w * 0.045, y + h * 0.14);
    ctx.lineTo(lx + w * 0.12, y + h * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + w * 0.34, y + h * 0.82);
    ctx.lineTo(x + w * 0.5, y + h);
    ctx.closePath();
    ctx.fill();
  } else if (card.motif === 1) {
    // A little boat with a triangular sail.
    const bx = x + w * 0.2, by = y + h * 0.78;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + w * 0.34, by);
    ctx.lineTo(bx + w * 0.27, by + h * 0.16);
    ctx.lineTo(bx + w * 0.07, by + h * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(bx + w * 0.16, by - h * 0.52, w * 0.025, h * 0.52);
    ctx.beginPath();
    ctx.moveTo(bx + w * 0.19, by - h * 0.52);
    ctx.lineTo(bx + w * 0.19, by - h * 0.04);
    ctx.lineTo(bx + w * 0.34, by - h * 0.04);
    ctx.closePath();
    ctx.fill();
  } else {
    // Rooftops of the night market.
    for (let i = 0; i < 4; i++) {
      const rx = x + i * w * 0.24;
      const rh = h * (0.34 + (i % 2) * 0.16);
      ctx.fillRect(rx, y + h - rh, w * 0.22, rh);
      ctx.beginPath();
      ctx.moveTo(rx - w * 0.02, y + h - rh);
      ctx.lineTo(rx + w * 0.11, y + h - rh - h * 0.16);
      ctx.lineTo(rx + w * 0.24, y + h - rh);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Waterline strokes at the foot of the scene.
  ctx.strokeStyle = suit.color;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const wy = y + h - 5 - i * 5;
    ctx.beginPath();
    ctx.moveTo(x + 6 + i * 9, wy);
    ctx.quadraticCurveTo(x + w * 0.5, wy - 4, x + w - 8 - i * 7, wy);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function keywordLine(card) {
  if (!card.keywords.length) return SUITS[card.suit].name + " suit";
  return card.keywords.map((kw) => {
    const base = keywordBase(kw);
    const amount = keywordAmount(kw);
    const label = KEYWORDS[base] ? KEYWORDS[base].label : base;
    return amount ? label + " " + amount : label;
  }).join(" · ");
}

// Draws one card face. opts: {effPower, favoured, counter, selected,
// dimmed, costShown, glow} — display values computed by the caller so
// this module stays pure art.
export function drawCardFace(ctx, card, x, y, w, h, opts) {
  const o = opts || {};
  const suit = SUITS[card.suit];
  const scale = w / 118;

  ctx.save();
  // Drop shadow.
  ctx.fillStyle = "rgba(0,0,0,.38)";
  roundRectPath(ctx, x + 3, y + 5, w, h, 9 * scale);
  ctx.fill();

  // Parchment body and suit frame.
  fillRoundRect(ctx, x, y, w, h, 9 * scale, PARCHMENT);
  strokeRoundRect(ctx, x + 1, y + 1, w - 2, h - 2, 8 * scale, suit.deep, 2.4 * scale);
  strokeRoundRect(ctx, x + 4.5 * scale, y + 4.5 * scale, w - 9 * scale, h - 9 * scale,
    6 * scale, suit.color, 1.1 * scale);

  // Header band with the card name.
  const headerH = h * 0.19;
  ctx.save();
  roundRectPath(ctx, x + 3, y + 3, w - 6, headerH, 7 * scale);
  ctx.clip();
  ctx.fillStyle = suit.color;
  ctx.fillRect(x, y, w, headerH + 4);
  ctx.fillStyle = "rgba(255,255,255,.14)";
  ctx.fillRect(x, y, w, headerH * 0.42);
  ctx.restore();

  ctx.fillStyle = "#fff7e6";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Fit the whole name between cost orb and rarity gem: shrink first,
  // then wrap to two lines. A truncated name reads as a broken card.
  const nameMaxW = w - 48 * scale;
  let nameSize = 13.5 * scale;
  ctx.font = "bold " + nameSize + "px Georgia, serif";
  while (ctx.measureText(card.name).width > nameMaxW && nameSize > 10 * scale) {
    nameSize -= 0.6 * scale;
    ctx.font = "bold " + nameSize + "px Georgia, serif";
  }
  if (ctx.measureText(card.name).width > nameMaxW) {
    ctx.font = "bold " + 10.5 * scale + "px Georgia, serif";
    const nameLines = wrapText(ctx, card.name, nameMaxW + 14 * scale);
    ctx.fillText(nameLines[0], x + w / 2 + 4 * scale, y + headerH * 0.30);
    ctx.fillText(nameLines.slice(1).join(" "), x + w / 2 + 4 * scale, y + headerH * 0.72);
  } else {
    ctx.fillText(card.name, x + w / 2 + 4 * scale, y + headerH / 2 + 1);
  }

  // Art window with the big suit glyph.
  const artX = x + 8 * scale, artY = y + headerH + 5 * scale;
  const artW = w - 16 * scale, artH = h * 0.40;
  ctx.save();
  roundRectPath(ctx, artX, artY, artW, artH, 5 * scale);
  ctx.clip();
  drawMotifScene(ctx, card, artX, artY, artW, artH);
  drawSuitGlyph(ctx, card.suit, x + w / 2, artY + artH / 2, artH * 0.34);
  ctx.restore();
  strokeRoundRect(ctx, artX, artY, artW, artH, 5 * scale, suit.deep, 1.2 * scale);

  // Keyword line.
  const kwY = artY + artH + 11 * scale;
  ctx.fillStyle = suit.deep;
  ctx.font = "bold " + 10.5 * scale + "px Georgia, serif";
  ctx.fillText(keywordLine(card), x + w / 2, kwY);

  // Flavour / rules text on larger cards.
  if (h >= 128) {
    ctx.fillStyle = "#4c4232";
    ctx.font = "italic " + 9.3 * scale + "px Georgia, serif";
    const lines = wrapText(ctx, card.text, w - 20 * scale).slice(0, 3);
    lines.forEach((line, i) => {
      ctx.fillText(line, x + w / 2, kwY + 13 * scale + i * 11 * scale);
    });
  }

  // Cost orb, top-left, overlapping the frame.
  const cost = o.costShown !== undefined ? o.costShown : card.cost;
  const orbR = 13.5 * scale;
  const orbX = x + 11 * scale, orbY = y + 11 * scale;
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
  ctx.fillStyle = "#274b57";
  ctx.fill();
  ctx.lineWidth = 2 * scale;
  ctx.strokeStyle = BRASS_LIGHT;
  ctx.stroke();
  // Little lantern flame inside the orb, behind the number.
  ctx.fillStyle = "rgba(232,207,138,.35)";
  ctx.beginPath();
  ctx.arc(orbX, orbY + 2 * scale, orbR * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold " + 16 * scale + "px Georgia, serif";
  ctx.fillText(String(cost), orbX, orbY + 1);

  // Rarity gem, top-right.
  const rarity = RARITY[card.rarity];
  ctx.save();
  ctx.translate(x + w - 12 * scale, y + 12 * scale);
  ctx.fillStyle = rarity.color;
  ctx.strokeStyle = "#fff7e6";
  ctx.lineWidth = 1.2 * scale;
  const g = 6.5 * scale;
  ctx.beginPath();
  if (rarity.gem === "diamond" || rarity.gem === "crown") {
    ctx.moveTo(0, -g); ctx.lineTo(g, 0); ctx.lineTo(0, g); ctx.lineTo(-g, 0);
  } else if (rarity.gem === "star") {
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const radius = i % 2 === 0 ? g : g * 0.45;
      const px = Math.cos(angle) * radius, py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
  } else {
    ctx.arc(0, 0, g * 0.8, 0, Math.PI * 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Power (bottom-left, crossed blades disc) and health (shield).
  const effPower = o.effPower !== undefined ? o.effPower : card.power + (card.buffPower || 0);
  const basePower = card.power + (card.buffPower || 0);
  const statR = 14 * scale;
  const powerX = x + 15 * scale, statY = y + h - 15 * scale;
  ctx.beginPath();
  ctx.arc(powerX, statY, statR, 0, Math.PI * 2);
  ctx.fillStyle = effPower > basePower ? "#2f6e3e" : "#8c3220";
  ctx.fill();
  ctx.lineWidth = 2 * scale;
  ctx.strokeStyle = "#fff7e6";
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold " + 17 * scale + "px Georgia, serif";
  ctx.fillText(String(effPower), powerX, statY + 1);

  const healthX = x + w - 15 * scale;
  ctx.beginPath();
  ctx.moveTo(healthX, statY - statR);
  ctx.quadraticCurveTo(healthX + statR, statY - statR * 0.7, healthX + statR * 0.92, statY + statR * 0.25);
  ctx.quadraticCurveTo(healthX + statR * 0.6, statY + statR * 0.95, healthX, statY + statR * 1.12);
  ctx.quadraticCurveTo(healthX - statR * 0.6, statY + statR * 0.95, healthX - statR * 0.92, statY + statR * 0.25);
  ctx.quadraticCurveTo(healthX - statR, statY - statR * 0.7, healthX, statY - statR);
  ctx.closePath();
  ctx.fillStyle = card.health < card.maxHealth ? "#a03a2a" : "#31556b";
  ctx.fill();
  ctx.lineWidth = 2 * scale;
  ctx.strokeStyle = "#fff7e6";
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold " + 16 * scale + "px Georgia, serif";
  ctx.fillText(String(card.health), healthX, statY + 1);

  // Favoured-by-tide ribbon and counter badge.
  if (o.favoured) {
    ctx.save();
    ctx.translate(x + w / 2, y + h - 4 * scale);
    ctx.rotate(-0.03);
    fillRoundRect(ctx, -34 * scale, -9 * scale, 68 * scale, 17 * scale, 8 * scale, suit.color);
    ctx.fillStyle = "#fff7e6";
    ctx.font = "bold " + 10 * scale + "px Georgia, serif";
    ctx.fillText("TIDE +" + (o.favouredBonus || 2), 0, 0.5);
    ctx.restore();
  }
  if (o.counter) {
    ctx.beginPath();
    ctx.arc(x + w - 13 * scale, y + h - 40 * scale, 10 * scale, 0, Math.PI * 2);
    ctx.fillStyle = "#2f6e3e";
    ctx.fill();
    ctx.lineWidth = 1.6 * scale;
    ctx.strokeStyle = "#fff7e6";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold " + 10 * scale + "px Georgia, serif";
    ctx.fillText("+1", x + w - 13 * scale, y + h - 39.5 * scale);
  }

  if (o.selected || o.glow) {
    strokeRoundRect(ctx, x - 2.5, y - 2.5, w + 5, h + 5, 11 * scale,
      o.selected ? BRASS_LIGHT : "rgba(232,207,138,.75)", 3 * scale);
  }
  if (o.dimmed) {
    fillRoundRect(ctx, x, y, w, h, 9 * scale, "rgba(24,34,40,.45)");
  }
  ctx.restore();
}

export function drawCardBack(ctx, x, y, w, h) {
  const scale = w / 118;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.38)";
  roundRectPath(ctx, x + 3, y + 5, w, h, 9 * scale);
  ctx.fill();
  fillRoundRect(ctx, x, y, w, h, 9 * scale, "#274b57");
  strokeRoundRect(ctx, x + 1, y + 1, w - 2, h - 2, 8 * scale, BRASS, 2 * scale);
  strokeRoundRect(ctx, x + 7 * scale, y + 7 * scale, w - 14 * scale, h - 14 * scale,
    6 * scale, "rgba(232,207,138,.6)", 1.2 * scale);
  // Compass rose of the four suits.
  const cx = x + w / 2, cy = y + h / 2;
  drawSuitGlyph(ctx, "ember", cx, cy - h * 0.24, 13 * scale, "#e08a6a");
  drawSuitGlyph(ctx, "tide", cx, cy + h * 0.26, 13 * scale, "#7fb3bd");
  drawSuitGlyph(ctx, "thorn", cx - w * 0.26, cy, 12 * scale, "#a9c46a");
  drawSuitGlyph(ctx, "bell", cx + w * 0.26, cy, 12 * scale, BRASS_LIGHT);
  ctx.beginPath();
  ctx.arc(cx, cy, 7 * scale, 0, Math.PI * 2);
  ctx.fillStyle = BRASS_LIGHT;
  ctx.fill();
  ctx.fillStyle = "rgba(243,229,195,.85)";
  ctx.font = "bold " + 10 * scale + "px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("GLASS HARBOR", cx, y + h - 14 * scale);
  ctx.restore();
}

export function drawPortrait(ctx, portrait, cx, cy, radius) {
  const { palette, hatKind } = portrait;
  const r = radius;
  ctx.save();
  // Round harbour-window backdrop.
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const grad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  grad.addColorStop(0, "#39525c");
  grad.addColorStop(1, "#1d3038");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  // Shoulders / coat.
  ctx.fillStyle = palette.coat;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 1.02, r * 0.78, r * 0.62, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.trim;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.16, cy + r * 0.52);
  ctx.lineTo(cx, cy + r * 0.86);
  ctx.lineTo(cx + r * 0.16, cy + r * 0.52);
  ctx.lineTo(cx + r * 0.07, cy + r * 0.46);
  ctx.lineTo(cx - r * 0.07, cy + r * 0.46);
  ctx.closePath();
  ctx.fill();
  // Neck and face.
  ctx.fillStyle = palette.skin;
  ctx.fillRect(cx - r * 0.13, cy + r * 0.28, r * 0.26, r * 0.3);
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.08, r * 0.4, r * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.arc(cx - r * 0.4, cy - r * 0.05, r * 0.1, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.4, cy - r * 0.05, r * 0.1, 0, Math.PI * 2);
  ctx.fill();
  // Eyes, brows, nose, mouth.
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx - r * 0.16, cy - r * 0.12, r * 0.045, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.16, cy - r * 0.12, r * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(34,48,58,.75)";
  ctx.lineWidth = r * 0.035;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.24, cy - r * 0.24);
  ctx.quadraticCurveTo(cx - r * 0.16, cy - r * 0.29, cx - r * 0.08, cy - r * 0.24);
  ctx.moveTo(cx + r * 0.08, cy - r * 0.24);
  ctx.quadraticCurveTo(cx + r * 0.16, cy - r * 0.29, cx + r * 0.24, cy - r * 0.24);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.08);
  ctx.quadraticCurveTo(cx + r * 0.05, cy + r * 0.06, cx, cy + r * 0.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.16, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Cheek warmth.
  ctx.fillStyle = "rgba(210,120,90,.28)";
  ctx.beginPath();
  ctx.arc(cx - r * 0.27, cy + r * 0.06, r * 0.1, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.27, cy + r * 0.06, r * 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Headwear per keeper.
  ctx.fillStyle = palette.hat;
  if (hatKind === "cap") {
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.42, r * 0.44, r * 0.3, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - r * 0.44, cy - r * 0.46, r * 0.88, r * 0.1);
    ctx.fillStyle = palette.trim;
    ctx.fillRect(cx - r * 0.44, cy - r * 0.38, r * 0.88, r * 0.05);
  } else if (hatKind === "scarf") {
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.4, r * 0.46, r * 0.34, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx + r * 0.3, cy - r * 0.42, r * 0.18, r * 0.62);
    ctx.fillStyle = palette.trim;
    ctx.beginPath();
    ctx.arc(cx - r * 0.3, cy - r * 0.52, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatKind === "hood") {
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.18, r * 0.56, r * 0.66, 0, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(cx + r * 0.56, cy + r * 0.55);
    ctx.lineTo(cx + r * 0.4, cy + r * 0.55);
    ctx.ellipse(cx, cy - r * 0.1, r * 0.42, r * 0.52, 0, 0, Math.PI * 2, true);
    ctx.closePath();
    ctx.fill();
  } else if (hatKind === "veil") {
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.34, r * 0.5, r * 0.4, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(40,60,35,.45)";
    ctx.fillRect(cx - r * 0.46, cy - r * 0.4, r * 0.92, r * 0.78);
    ctx.fillStyle = palette.trim;
    for (const dx of [-0.3, 0, 0.3]) {
      ctx.beginPath();
      ctx.arc(cx + dx * r, cy - r * 0.62, r * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (hatKind === "tricorn") {
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.44, r * 0.62, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.56, r * 0.4, r * 0.26, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.trim;
    ctx.lineWidth = r * 0.045;
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.44, r * 0.62, r * 0.2, 0, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (hatKind === "crown") {
    ctx.fillStyle = BRASS;
    ctx.beginPath();
    const baseY = cy - r * 0.42;
    ctx.moveTo(cx - r * 0.42, baseY);
    ctx.lineTo(cx - r * 0.42, baseY - r * 0.3);
    ctx.lineTo(cx - r * 0.21, baseY - r * 0.12);
    ctx.lineTo(cx, baseY - r * 0.38);
    ctx.lineTo(cx + r * 0.21, baseY - r * 0.12);
    ctx.lineTo(cx + r * 0.42, baseY - r * 0.3);
    ctx.lineTo(cx + r * 0.42, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#a03a2a";
    ctx.beginPath();
    ctx.arc(cx, baseY - r * 0.08, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Brass rim.
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

export function drawLantern(ctx, cx, cy, size, lit) {
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  if (lit) {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 2.4);
    glow.addColorStop(0, "rgba(255,196,96,.5)");
    glow.addColorStop(1, "rgba(255,196,96,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, s * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = Math.max(1.4, s * 0.12);
  ctx.beginPath();
  ctx.arc(0, -s * 0.95, s * 0.3, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#3a2c18";
  ctx.fillRect(-s * 0.42, -s * 0.72, s * 0.84, s * 0.18);
  ctx.fillRect(-s * 0.42, s * 0.58, s * 0.84, s * 0.18);
  ctx.fillStyle = lit ? "rgba(255,214,140,.92)" : "rgba(120,130,135,.5)";
  roundRectPath(ctx, -s * 0.36, -s * 0.54, s * 0.72, s * 1.12, s * 0.16);
  ctx.fill();
  if (lit) {
    ctx.fillStyle = "#e07b2a";
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.34);
    ctx.bezierCurveTo(s * 0.2, -s * 0.05, s * 0.16, s * 0.3, 0, s * 0.42);
    ctx.bezierCurveTo(-s * 0.16, s * 0.3, -s * 0.2, -s * 0.05, 0, -s * 0.34);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(58,44,24,.8)";
  ctx.lineWidth = Math.max(1, s * 0.07);
  ctx.strokeRect(-s * 0.36, -s * 0.54, s * 0.72, s * 1.12);
  ctx.restore();
}

export function drawRelicIcon(ctx, shape, cx, cy, size, color) {
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color || BRASS_LIGHT;
  ctx.strokeStyle = color || BRASS_LIGHT;
  ctx.lineWidth = Math.max(1.6, s * 0.16);
  ctx.lineCap = "round";
  if (shape === "lamp") {
    drawLantern(ctx, 0, 0, s * 0.8, true);
  } else if (shape === "heart") {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.8);
    ctx.bezierCurveTo(-s * 1.1, 0, -s * 0.55, -s * 0.95, 0, -s * 0.35);
    ctx.bezierCurveTo(s * 0.55, -s * 0.95, s * 1.1, 0, 0, s * 0.8);
    ctx.fill();
  } else if (shape === "compass") {
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.75); ctx.lineTo(s * 0.22, 0); ctx.lineTo(0, s * 0.75); ctx.lineTo(-s * 0.22, 0);
    ctx.closePath();
    ctx.fill();
  } else if (shape === "quill") {
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, s * 0.85);
    ctx.bezierCurveTo(-s * 0.5, -s * 0.3, s * 0.25, -s * 0.85, s * 0.85, -s * 0.9);
    ctx.bezierCurveTo(s * 0.8, -s * 0.1, s * 0.1, s * 0.55, -s * 0.7, s * 0.85);
    ctx.fill();
  } else if (shape === "glove") {
    ctx.beginPath();
    ctx.ellipse(0, s * 0.1, s * 0.55, s * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-s * 0.55, s * 0.62, s * 1.1, s * 0.34);
  } else if (shape === "kit") {
    roundRectPath(ctx, -s * 0.85, -s * 0.5, s * 1.7, s * 1.15, s * 0.2);
    ctx.fill();
    ctx.fillStyle = "#274b57";
    ctx.fillRect(-s * 0.14, -s * 0.32, s * 0.28, s * 0.8);
    ctx.fillRect(-s * 0.42, -s * 0.06, s * 0.84, s * 0.28);
  } else if (shape === "brooch") {
    drawSuitGlyph(ctx, "thorn", 0, 0, s * 0.85, color || "#a9c46a");
  } else if (shape === "bell") {
    drawSuitGlyph(ctx, "bell", 0, 0, s * 0.85, color || BRASS_LIGHT);
  } else if (shape === "lens") {
    ctx.beginPath();
    ctx.arc(-s * 0.15, -s * 0.15, s * 0.65, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.32, s * 0.32);
    ctx.lineTo(s * 0.85, s * 0.85);
    ctx.stroke();
  } else if (shape === "anchor") {
    ctx.beginPath();
    ctx.arc(0, -s * 0.62, s * 0.26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.36); ctx.lineTo(0, s * 0.8);
    ctx.moveTo(-s * 0.55, -s * 0.05); ctx.lineTo(s * 0.55, -s * 0.05);
    ctx.moveTo(-s * 0.8, s * 0.25);
    ctx.quadraticCurveTo(-s * 0.75, s * 0.85, 0, s * 0.85);
    ctx.quadraticCurveTo(s * 0.75, s * 0.85, s * 0.8, s * 0.25);
    ctx.stroke();
  } else if (shape === "purse") {
    ctx.beginPath();
    ctx.ellipse(0, s * 0.28, s * 0.72, s * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.25);
    ctx.lineTo(0, -s * 0.85);
    ctx.lineTo(s * 0.3, -s * 0.25);
    ctx.closePath();
    ctx.fill();
  } else {
    // hour: a little clock face.
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.62);
    ctx.moveTo(0, 0); ctx.lineTo(s * 0.45, s * 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawMedalIcon(ctx, cx, cy, size, earned) {
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = earned ? "#8c3220" : "rgba(120,130,135,.5)";
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, -s * 1.05);
  ctx.lineTo(-s * 0.1, -s * 0.25);
  ctx.lineTo(-s * 0.62, s * 0.35);
  ctx.lineTo(-s * 0.95, -s * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = earned ? "#31556b" : "rgba(110,120,125,.5)";
  ctx.beginPath();
  ctx.moveTo(s * 0.42, -s * 1.05);
  ctx.lineTo(s * 0.1, -s * 0.25);
  ctx.lineTo(s * 0.62, s * 0.35);
  ctx.lineTo(s * 0.95, -s * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, s * 0.32, s * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = earned ? BRASS : "rgba(140,145,148,.55)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = earned ? BRASS_LIGHT : "rgba(200,205,208,.5)";
  ctx.stroke();
  ctx.fillStyle = earned ? "#fff3d6" : "rgba(230,235,238,.6)";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const radius = (i % 2 === 0 ? 0.44 : 0.2) * s;
    const px = Math.cos(angle) * radius, py = s * 0.32 + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
