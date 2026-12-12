// SHIFTMAZE level table: seven districts, each harder for a stated reason.
// Bigger mazes, faster warden, faster wall shifts, more keys, tighter clock.
export const DISTRICTS = [
  { name: "EMBER GATE",    cols: 15, rows: 11, keys: 1, shards: 10, time: 70,  par: 32,  wardenSpeed: 1.55, shiftEvery: 16, gates: 5,  cracked: 2, pings: 3, phases: 1 }, // gentle intro
  { name: "COPPER VEINS",  cols: 17, rows: 12, keys: 1, shards: 13, time: 80,  par: 40,  wardenSpeed: 1.80, shiftEvery: 15, gates: 7,  cracked: 3, pings: 3, phases: 1 },
  { name: "THE GLASSWORKS",cols: 19, rows: 13, keys: 2, shards: 16, time: 95,  par: 50,  wardenSpeed: 2.05, shiftEvery: 13, gates: 9,  cracked: 3, pings: 3, phases: 2 },
  { name: "DROWNED ARCADE",cols: 21, rows: 14, keys: 2, shards: 19, time: 105, par: 60,  wardenSpeed: 2.30, shiftEvery: 12, gates: 11, cracked: 4, pings: 2, phases: 2 },
  { name: "VAULT OF ECHOES",cols: 23, rows: 15, keys: 3, shards: 22, time: 120, par: 72, wardenSpeed: 2.55, shiftEvery: 11, gates: 13, cracked: 5, pings: 2, phases: 2 },
  { name: "THE FURNACE MAW",cols: 25, rows: 16, keys: 3, shards: 25, time: 130, par: 84, wardenSpeed: 2.85, shiftEvery: 10, gates: 15, cracked: 6, pings: 2, phases: 3 },
  { name: "HEART OF THE SHIFT",cols: 27, rows: 17, keys: 3, shards: 28, time: 145, par: 96, wardenSpeed: 3.15, shiftEvery: 9, gates: 17, cracked: 7, pings: 1, phases: 3 },
];

export const PALETTE = {
  bg: "#0d1020", panel: "#171c33", panelEdge: "#2c3560", ink: "#f4f1e6",
  dim: "#a7add0", floor: "#1b2140", floorSeen: "#3a4a8a", heat: "#7a4a9e",
  wall: "#e8e3d0", wallShadow: "#8f96b8", gold: "#ffc93c", amber: "#ff9f2e",
  teal: "#2ee6c8", red: "#ff4d6d", violet: "#b388ff", green: "#7ee787",
  blue: "#57b8ff", cracked: "#ff7a59",
};

export const SCORE = {
  shard: 100, key: 500, timeOrb: 150, exitBase: 2000,
  perSecondLeft: 25, perHeart: 400, comboStep: 25, deadEndPenalty: 40,
};

export function gradeFor(ratio) {
  if (ratio >= 0.92) return "S";
  if (ratio >= 0.78) return "A";
  if (ratio >= 0.62) return "B";
  if (ratio >= 0.45) return "C";
  return "D";
}
