// card-catalog.js — the 36 named cards of Glass Harbor, its four suits,
// the counter wheel between them, keyword glossary and combo recipes.
//
// Suits are told apart by colour AND shape, never by text alone:
//   Ember = rust-red flame, Tide = teal wave, Thorn = green spike,
//   Bell  = brass bell.
// Counter wheel: Ember burns Thorn, Thorn dams Bell, Bell stills Tide,
// Tide douses Ember. A card whose suit counters a rival in its lane
// strikes at +1 power in the clash.

export const SUITS = {
  ember: {
    id: "ember", name: "Ember", shape: "flame",
    color: "#b3402a", deep: "#7c2a1a", pale: "#f6d9c8",
    motto: "Burns Thorn", beats: "thorn",
  },
  tide: {
    id: "tide", name: "Tide", shape: "wave",
    color: "#1f7a8c", deep: "#14505e", pale: "#cfe8ec",
    motto: "Douses Ember", beats: "ember",
  },
  thorn: {
    id: "thorn", name: "Thorn", shape: "spike",
    color: "#4a7c3a", deep: "#2f5224", pale: "#ddeac9",
    motto: "Dams Bell", beats: "bell",
  },
  bell: {
    id: "bell", name: "Bell", shape: "bell",
    color: "#b8862b", deep: "#7d5a16", pale: "#f3e3ba",
    motto: "Stills Tide", beats: "tide",
  },
};

export const SUIT_ORDER = ["ember", "tide", "thorn", "bell"];

export function suitCounters(attackerSuit, defenderSuit) {
  return SUITS[attackerSuit].beats === defenderSuit;
}

export const KEYWORDS = {
  burn:   { label: "Burn",   help: "On play: deal damage to the rival keeper." },
  mend:   { label: "Mend",   help: "On play: heal your keeper." },
  draw:   { label: "Draw",   help: "On play: draw cards." },
  surge:  { label: "Surge",  help: "On play: gain lantern oil this turn." },
  swift:  { label: "Swift",  help: "On play: strike the rival keeper for 1." },
  rally:  { label: "Rally",  help: "On play: allies in this lane gain +1/+1." },
  guard:  { label: "Guard",  help: "Lane overflow hits this card before your keeper." },
  thorn:  { label: "Thornskin", help: "Reflects 1 damage to its lane's attackers." },
  anchor: { label: "Anchor", help: "Immune to flood wear; holds its lane." },
};

// Row format: [name, cost, power, health, keywords, rules text, rarity]
const EMBER_CARDS = [
  ["Cinder Imp",        1, 2, 1, ["swift"],        "Swift. A spark with somewhere to be.", "common"],
  ["Lantern Runner",    2, 3, 2, [],               "Carries fire between the docks.", "common"],
  ["Kiln Brute",        3, 4, 3, ["burn1"],        "Burn 1. The kiln door never really closes.", "common"],
  ["Ash Archer",        3, 3, 3, ["swift"],        "Swift. Shoots first, apologises never.", "rare"],
  ["Furnace Widow",     4, 5, 4, ["burn2"],        "Burn 2. She tends the last fire in port.", "rare"],
  ["Coalheart Golem",   5, 6, 6, ["anchor"],       "Anchor. Warm to the touch, immovable.", "rare"],
  ["Pyre Dancer",       5, 7, 4, ["swift"],        "Swift. Every step is a small arson.", "epic"],
  ["The Smelter King",  7, 9, 8, ["burn3"],        "Burn 3. All harbours owe him iron.", "legendary"],
  ["Ember Cartographer",2, 2, 3, ["draw1"],        "Draw 1. Maps only places already burning.", "common"],
];

const TIDE_CARDS = [
  ["Puddle Sprite",     1, 1, 2, ["mend2"],        "Mend 2. Lives in your boot, probably.", "common"],
  ["Net Mender",        2, 2, 3, ["mend3"],        "Mend 3. Knots what the storm tore.", "common"],
  ["Harbour Seal",      2, 3, 3, [],               "Barks at customs officers on principle.", "common"],
  ["Current Reader",    3, 3, 4, ["draw1"],        "Draw 1. Reads tomorrow in the foam.", "rare"],
  ["Mist Ferryman",     4, 4, 5, ["guard"],        "Guard. His fare is one memory, exact change.", "rare"],
  ["Drowned Choir",     5, 5, 6, ["mend4"],        "Mend 4. They sing the water level down.", "epic"],
  ["Undertow Dancer",   5, 6, 5, ["draw1"],        "Draw 1. Beautiful, and pulling you under.", "epic"],
  ["Mother of Low Water",7, 8, 9, ["mend6", "draw1"], "Mend 6, Draw 1. The harbour's first keeper.", "legendary"],
  ["Brine Alchemist",   3, 4, 3, ["surge1"],       "Surge 1. Turns seawater into lamp oil.", "common"],
];

const THORN_CARDS = [
  ["Dockside Bramble",  1, 1, 3, ["thorn"],        "Thornskin. It chose this pier. It stays.", "common"],
  ["Hedge Warden",      2, 2, 4, ["guard"],        "Guard. Prunes smugglers and hedges alike.", "common"],
  ["Thorn Slinger",     3, 4, 3, ["thorn"],        "Thornskin. Ammunition grows on him.", "common"],
  ["Rootbound Ox",      4, 4, 7, ["anchor"],       "Anchor. Ploughs the same furrow since 1890.", "rare"],
  ["Briar Matriarch",   5, 5, 7, ["guard", "thorn"], "Guard, Thornskin. Ask before entering her garden.", "epic"],
  ["Venom Gardener",    4, 5, 4, ["burn1"],        "Burn 1. Her roses are not for picking.", "rare"],
  ["The Hedge Maze",    6, 6, 9, ["guard", "anchor"], "Guard, Anchor. Three keepers went in. One waves.", "epic"],
  ["Old Man Wintergreen",7, 8, 10, ["thorn", "mend3"], "Thornskin, Mend 3. Older than the harbour wall.", "legendary"],
  ["Seedling Scout",    2, 3, 2, ["draw1"],        "Draw 1. Reports back by growing taller.", "common"],
];

const BELL_CARDS = [
  ["Chime Ringer",      1, 2, 2, ["surge1"],       "Surge 1. Rings the hour, borrows the echo.", "common"],
  ["Brass Acolyte",     2, 3, 3, ["rally"],        "Rally. Polishes courage until it shines.", "common"],
  ["Fog Bell Keeper",   3, 3, 5, ["guard"],        "Guard. His bell has never missed a ship.", "common"],
  ["Clockwork Cantor",  4, 5, 4, ["surge1"],       "Surge 1. Sings in perfect, ticking time.", "rare"],
  ["Gilded Herald",     4, 4, 5, ["rally"],        "Rally. Announces victories slightly early.", "rare"],
  ["The Ninth Bell",    6, 7, 7, ["rally", "guard"], "Rally, Guard. It rings only for turning tides.", "epic"],
  ["Tower Widow",       5, 6, 5, ["draw1", "surge1"], "Draw 1, Surge 1. Keeps the tower, and its secrets.", "epic"],
  ["Saint of the Hour", 7, 9, 9, ["rally", "mend3"], "Rally, Mend 3. Every hour is hers to spend.", "legendary"],
  ["Copper Busker",     2, 2, 3, ["mend2"],        "Mend 2. Plays for coins and calm weather.", "common"],
];

function buildCatalog() {
  const bySuit = { ember: EMBER_CARDS, tide: TIDE_CARDS, thorn: THORN_CARDS, bell: BELL_CARDS };
  const cards = [];
  for (const suit of SUIT_ORDER) {
    bySuit[suit].forEach((row, index) => {
      const [name, cost, power, health, keywords, text, rarity] = row;
      cards.push({
        id: suit + "-" + (index + 1),
        name, suit, cost, power, health, keywords, text, rarity,
        motif: index % 3,
      });
    });
  }
  return cards;
}

export const CARD_CATALOG = buildCatalog();

export const CARD_BY_ID = Object.fromEntries(CARD_CATALOG.map((c) => [c.id, c]));

export const RARITY = {
  common:    { label: "Common",    color: "#8a7a5c", gem: "circle" },
  rare:      { label: "Rare",      color: "#2e6f8e", gem: "diamond" },
  epic:      { label: "Epic",      color: "#7a3b69", gem: "star" },
  legendary: { label: "Legendary", color: "#c9973f", gem: "crown" },
};

// Combos: recipes over the cards you play in a single turn. Each fires
// once per turn and is announced with a banner, so a hand is a puzzle.
export const COMBOS = [
  { id: "pair",     name: "Suit Pair",      need: "2 cards of one suit",     reward: "Draw 1 card" },
  { id: "trio",     name: "Suit Trio",      need: "3 cards of one suit",     reward: "Deal 3 to the rival keeper" },
  { id: "spectrum", name: "Full Spectrum",  need: "3 different suits",       reward: "Gain 2 lantern oil" },
  { id: "ladder",   name: "Cost Ladder",    need: "3 costs in a row (2-3-4)", reward: "Heal your keeper for 4" },
  { id: "twins",    name: "Twin Costs",     need: "2 cards of equal cost",   reward: "Both gain +1/+1" },
  { id: "counter",  name: "Counterplay",    need: "Play a suit that counters the foe's intent", reward: "That card gains +2/+2" },
  { id: "flood",    name: "Riding the Tide", need: "2 cards of the favoured suit", reward: "Deal 2 to the rival keeper" },
  { id: "ledger",   name: "Perfect Ledger", need: "Spend every drop of oil", reward: "Draw 1 and heal 2" },
];

export const LANE_NAMES = ["West Dock", "Night Market", "Lighthouse Steps"];

export function keywordAmount(keyword) {
  const match = /(\d+)$/.exec(keyword);
  return match ? Number(match[1]) : 0;
}

export function keywordBase(keyword) {
  return keyword.replace(/\d+$/, "");
}
