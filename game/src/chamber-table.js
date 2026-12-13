// Chamber definitions: 9 floors that get harder for a reason — bigger grids,
// faster tides, more wardens, more locked doors, tighter par.
export const CHAMBERS = [
  { name: "I · The Intake",        w: 15, h: 11, tideSec: 95, wardens: 1, doors: 1, traps: 2, par: 55 },
  { name: "II · Salt Stairs",      w: 17, h: 11, tideSec: 90, wardens: 1, doors: 1, traps: 3, par: 65 },
  { name: "III · The Ledger Vault",w: 17, h: 13, tideSec: 85, wardens: 2, doors: 1, traps: 4, par: 78 },
  { name: "IV · Eel Gallery",      w: 19, h: 13, tideSec: 80, wardens: 2, doors: 2, traps: 5, par: 92 },
  { name: "V · The Drowned Choir", w: 19, h: 13, tideSec: 75, wardens: 2, doors: 2, traps: 6, par: 104 },
  { name: "VI · Pressure Chapel",  w: 21, h: 13, tideSec: 70, wardens: 3, doors: 2, traps: 7, par: 118 },
  { name: "VII · The Long Sluice", w: 21, h: 15, tideSec: 65, wardens: 3, doors: 2, traps: 8, par: 132 },
  { name: "VIII · Widow's Cistern",w: 23, h: 15, tideSec: 60, wardens: 3, doors: 3, traps: 9, par: 148 },
  { name: "IX · The Floodline",    w: 25, h: 15, tideSec: 55, wardens: 3, doors: 3, traps: 10, par: 165 },
];
export const RELIC_NAMES = ["Brass Astrolabe", "Tide Pearl", "Cartographer's Seal"];
export const TOOLS = [
  { key: "1", name: "Chalk mark", hint: "SPACE mark / Q rope back" },
  { key: "2", name: "Lantern", hint: "E widen the ink light" },
  { key: "3", name: "Compass", hint: "needle + tiles to the gate" },
  { key: "4", name: "Sprint", hint: "SHIFT, drains stamina" },
];
