// Tiny WebAudio synth: no files, no network. Sounds mark the moments that
// matter — shard chime rising with combo, shift rumble, warden sting.
let ctx = null;
let muted = false;

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playEvent(name, combo = 0) {
  switch (name) {
    case "shard": tone(660 + combo * 60, 0.14, "triangle", 0.07); break;
    case "key": tone(880, 0.16, "triangle", 0.09); tone(1320, 0.22, "triangle", 0.08, null, 0.1); break;
    case "orb": tone(520, 0.2, "sine", 0.08, 780); break;
    case "heart": tone(440, 0.18, "sine", 0.08); tone(660, 0.2, "sine", 0.07, null, 0.09); break;
    case "shift": tone(90, 0.5, "sawtooth", 0.10, 55); tone(1400, 0.08, "square", 0.03, null, 0.05); break;
    case "deadend": tone(220, 0.18, "square", 0.05, 160); break;
    case "caught": tone(392, 0.35, "sawtooth", 0.11, 98); break;
    case "win": [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, "triangle", 0.09, null, i * 0.11)); break;
    case "ping": tone(1180, 0.3, "sine", 0.06, 1180); break;
    case "phase": tone(300, 0.25, "sine", 0.09, 900); break;
  }
}
