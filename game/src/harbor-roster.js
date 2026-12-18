// harbor-roster.js — the eight keepers of the Glass Harbor ladder, the
// twelve relics they guard, eighteen medals, and the five ways to play.
//
// Each keeper has a style you can read from their open hand: a favoured
// suit pair, a special rule, a portrait palette and an AI temperament
// (skill = how rarely they blunder, greed = how hard they chase damage).

export const OPPONENTS = [
  {
    id: "pip", name: "Pip the Netboy", title: "Keeper of the West Dock",
    hp: 30, suits: ["tide", "thorn"], skill: 0.35, greed: 0.3,
    style: "Gentle starter", special: "none",
    specialText: "Still learning the tide tables.",
    palette: { coat: "#3d6e7e", skin: "#e8b48c", hat: "#274b57", trim: "#c9973f" },
    hatKind: "cap", quote: "You can see my whole hand. Fair's fair.",
  },
  {
    id: "marla", name: "Marla Cinder", title: "Kiln-Mistress of Ember Row",
    hp: 33, suits: ["ember", "ember"], skill: 0.5, greed: 0.85,
    style: "All-out burn", special: "first-burn",
    specialText: "Her first card each duel Burns for 2 extra.",
    palette: { coat: "#8c3220", skin: "#c97e56", hat: "#5e2013", trim: "#e0a458" },
    hatKind: "scarf", quote: "Read my hand all you like. It still burns.",
  },
  {
    id: "tomas", name: "Brother Tomas", title: "Bell-Keeper of the Fog Tower",
    hp: 36, suits: ["bell", "tide"], skill: 0.6, greed: 0.45,
    style: "Oil and patience", special: "extra-oil",
    specialText: "Starts every turn with +1 lantern oil.",
    palette: { coat: "#6e5a2e", skin: "#e8c39a", hat: "#4a3c1c", trim: "#e8cf8a" },
    hatKind: "hood", quote: "The bell rings. The tide obeys. Mostly.",
  },
  {
    id: "briar", name: "Widow Briar", title: "Matriarch of the Hedge Maze",
    hp: 38, suits: ["thorn", "thorn"], skill: 0.68, greed: 0.35,
    style: "Thorn wall", special: "thorn-wall",
    specialText: "Begins with a Dockside Bramble in every lane.",
    palette: { coat: "#33512a", skin: "#d9a877", hat: "#223a1b", trim: "#a9c46a" },
    hatKind: "veil", quote: "Come through my garden, dear. Mind the thorns.",
  },
  {
    id: "cass", name: "Captain Cass", title: "Smuggler of the Night Market",
    hp: 40, suits: ["ember", "bell"], skill: 0.75, greed: 0.7,
    style: "Combo smuggler", special: "double-draw",
    specialText: "Draws an extra card on her first two turns.",
    palette: { coat: "#4a3550", skin: "#b97a52", hat: "#2e2033", trim: "#c9973f" },
    hatKind: "tricorn", quote: "Open hands, closed deals. Watch the lanes.",
  },
  {
    id: "odo", name: "Odo the Ferryman", title: "Ferryman of the Mist Crossing",
    hp: 43, suits: ["tide", "bell"], skill: 0.82, greed: 0.5,
    style: "Drowning control", special: "deep-tide",
    specialText: "Tide cards strike at +1 extra power for him.",
    palette: { coat: "#274b57", skin: "#8a5a3b", hat: "#16282e", trim: "#7fb3bd" },
    hatKind: "hood", quote: "I ferry keepers across. Few come back.",
  },
  {
    id: "vera", name: "Vera Ashworth", title: "The Smelter King's Herald",
    hp: 46, suits: ["ember", "thorn"], skill: 0.9, greed: 0.8,
    style: "Relentless pressure", special: "hot-start",
    specialText: "Starts the duel with 5 lantern oil.",
    palette: { coat: "#6e2418", skin: "#e8b48c", hat: "#43150d", trim: "#e0a458" },
    hatKind: "crown", quote: "The King sends his regards. And his furnace.",
  },
  {
    id: "mother", name: "Mother Lowwater", title: "First Keeper of the Glass Harbor",
    hp: 50, suits: ["tide", "ember"], skill: 0.97, greed: 0.65,
    style: "Perfect reader", special: "tide-reader",
    specialText: "Her favoured-suit bonus is +3 instead of +2.",
    palette: { coat: "#1f4a56", skin: "#c98a5e", hat: "#12303a", trim: "#e8cf8a" },
    hatKind: "crown", quote: "I wrote the tide tables, child. Show me your hand.",
  },
];

export const RELICS = [
  { id: "brass-lamp",    name: "Brass Lamp",      shape: "lamp",   text: "Start each duel with +1 oil." },
  { id: "salt-heart",    name: "Salt Heart",      shape: "heart",  text: "+6 keeper health." },
  { id: "tide-compass",  name: "Tide Compass",    shape: "compass", text: "Favoured suit strikes +3, not +2." },
  { id: "ledger-quill",  name: "Ledger Quill",    shape: "quill",  text: "Draw an extra card on turn 1." },
  { id: "ember-glove",   name: "Ember Glove",     shape: "glove",  text: "Your Burn deals +1 damage." },
  { id: "menders-kit",   name: "Mender's Kit",    shape: "kit",    text: "Heal 1 at the start of your turn." },
  { id: "thorn-brooch",  name: "Thorn Brooch",    shape: "brooch", text: "Your Guards gain +2 health." },
  { id: "bell-clapper",  name: "Bell Clapper",    shape: "bell",   text: "Rally also gives +1 oil." },
  { id: "glass-lens",    name: "Glass Lens",      shape: "lens",   text: "Counterplay combo gives +3/+3." },
  { id: "storm-anchor",  name: "Storm Anchor",    shape: "anchor", text: "Flood wear never hurts your keeper." },
  { id: "market-purse",  name: "Market Purse",    shape: "purse",  text: "Combos also heal you for 1." },
  { id: "ninth-hour",    name: "The Ninth Hour",  shape: "hour",   text: "Your first card each duel costs 2 less." },
];

export const MEDALS = [
  { id: "first-light",  name: "First Light",     need: "Win your first duel" },
  { id: "ladder-4",     name: "Halfway Keeper",  need: "Beat 4 keepers on the ladder" },
  { id: "ladder-8",     name: "Glass Harbor Master", need: "Beat all 8 keepers" },
  { id: "untouched",    name: "Untouched",       need: "Win a duel at full health" },
  { id: "comeback",     name: "Low-Water Comeback", need: "Win after dropping to 5 health or less" },
  { id: "spectrum",     name: "Full Spectrum",   need: "Trigger the Full Spectrum combo" },
  { id: "trio",         name: "Three of a Suit", need: "Trigger the Suit Trio combo" },
  { id: "counter",      name: "Read Like Glass", need: "Trigger Counterplay 5 times" },
  { id: "ledger",      name: "Perfect Ledger",  need: "Spend every drop of oil in a turn" },
  { id: "flood-win",    name: "Flood Survivor",  need: "Win a duel that reached the flood" },
  { id: "swift-end",    name: "Quick Tide",      need: "Win by turn 6" },
  { id: "marathon",     name: "Long Watch",      need: "Win a duel lasting 12+ turns" },
  { id: "draft-win",    name: "Draft Keeper",    need: "Win a Draft duel" },
  { id: "daily-win",    name: "Today's Tide",    need: "Win the Daily Tide" },
  { id: "storm-3",      name: "Storm Streak",    need: "Win 3 Endless Storm duels in a row" },
  { id: "storm-6",      name: "Hurricane Keeper", need: "Win 6 Endless Storm duels in a row" },
  { id: "relic-6",      name: "Relic Shelf",     need: "Hold 6 relics at once" },
  { id: "legendary",    name: "Legend Played",   need: "Play a legendary card" },
];

export const MODES = [
  { id: "campaign", name: "Keeper Ladder",  blurb: "Climb 8 keepers, draft a relic after each win." },
  { id: "quick",    name: "Quick Duel",     blurb: "One open-hand duel against a random keeper." },
  { id: "draft",    name: "Lantern Draft",  blurb: "Pick 12 cards from triples, then duel with them." },
  { id: "daily",    name: "Daily Tide",     blurb: "Today's seeded tide, keeper and hands. One score." },
  { id: "storm",    name: "Endless Storm",  blurb: "Win, heal a little, face a harder keeper. How far?" },
];

export const PLAYER_PORTRAIT = {
  name: "You, the New Keeper",
  palette: { coat: "#31556b", skin: "#e8b48c", hat: "#1d3547", trim: "#e8cf8a" },
  hatKind: "cap",
};
