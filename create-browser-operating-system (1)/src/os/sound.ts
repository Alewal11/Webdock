import { os } from "./store";

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function tone(
  freq: number,
  dur = 0.12,
  type: OscillatorType = "sine",
  vol = 0.18,
  delay = 0,
) {
  const { volume, muted } = os.get().settings;
  if (muted || volume <= 0) return;
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  const peak = vol * (volume / 100);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  startup() {
    [392, 523.25, 659.25, 783.99].forEach((f, i) =>
      tone(f, 0.5, "sine", 0.16, i * 0.12),
    );
  },
  notify() {
    tone(880, 0.12, "sine", 0.14);
    tone(1174.66, 0.2, "sine", 0.12, 0.09);
  },
  click() {
    tone(620, 0.05, "triangle", 0.1);
  },
  eat() {
    tone(660, 0.07, "square", 0.08);
    tone(990, 0.07, "square", 0.08, 0.05);
  },
  over() {
    [330, 262, 196].forEach((f, i) => tone(f, 0.22, "sawtooth", 0.1, i * 0.16));
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      tone(f, 0.2, "triangle", 0.14, i * 0.1),
    );
  },
  boom() {
    tone(110, 0.4, "sawtooth", 0.2);
    tone(70, 0.5, "square", 0.16, 0.05);
  },
  alarm() {
    for (let i = 0; i < 6; i++)
      tone(i % 2 ? 880 : 1100, 0.16, "square", 0.12, i * 0.2);
  },
};
