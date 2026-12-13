// Tiny WebAudio synth: steps, pickups, traps, doors, flood alarm, win sting.
let ac = null;
export function beep(kind) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const notes = {
      step: [220, 0.03, "sine"], bump: [90, 0.06, "square"], key: [880, 0.12, "triangle"],
      relic: [1320, 0.18, "triangle"], door: [330, 0.2, "sawtooth"], trap: [140, 0.22, "sawtooth"],
      current: [500, 0.14, "sine"], locked: [160, 0.1, "square"], exit: [1046, 0.35, "triangle"],
      chalk: [660, 0.08, "sine"], rope: [440, 0.16, "sine"],
    }[kind];
    if (!notes) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = notes[2]; o.frequency.value = notes[0];
    g.gain.setValueAtTime(0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + notes[1]);
    o.connect(g).connect(ac.destination);
    o.start(); o.stop(ac.currentTime + notes[1]);
  } catch (e) { /* audio is decoration */ }
}
