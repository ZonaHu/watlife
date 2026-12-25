// Synthesises the honk. No recording, no sample, no licence to worry about.
import { writeFileSync } from 'node:fs';

const RATE = 16_000;
let seed = 7;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

function bandpass(x, centre, q) {
  const w = (2 * Math.PI * centre) / RATE, a = Math.sin(w) / (2 * q), a0 = 1 + a;
  const b0 = a / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - a) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return x.map((v) => { const y = b0 * v - b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; });
}

/** A buzzy reed that jumps up and falls, heard through a long black neck. */
function honk(pitch, seconds) {
  let phase = 0;
  const raw = Float64Array.from({ length: Math.round(seconds * RATE) }, (_, i) => {
    const t = i / RATE;
    const f = pitch * (1 + 0.38 * Math.min(1, t / 0.05) - (0.3 * Math.max(0, t - 0.1)) / seconds) * (1 + 0.012 * Math.sin(2 * Math.PI * 31 * t));
    phase += (2 * Math.PI * f) / RATE;
    let v = 0.4 * noise();
    for (let k = 1; k * f < RATE / 2 && k < 20; k += 1) v += Math.sin(k * phase) / k ** 0.55;
    return v;
  });
  const [low, mid, high] = [bandpass(raw, 420, 1), bandpass(raw, 1020, 1.6), bandpass(raw, 2550, 2.4)];
  return raw.map((_, i) => {
    const t = i / RATE;
    const shape = Math.min(1, t / 0.012) * Math.min(1, (seconds - t) / 0.07);
    return Math.tanh((0.35 * low[i] + 1.5 * mid[i] + 0.8 * high[i]) * shape * 0.9) * 0.85;
  });
}

const gap = new Float64Array(Math.round(0.07 * RATE));
const all = [honk(318, 0.3), gap, honk(352, 0.42)].flatMap((part) => [...part]);
const pcm = Buffer.alloc(44 + all.length * 2);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + all.length * 2, 4); pcm.write('WAVEfmt ', 8);
pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
pcm.writeUInt32LE(RATE, 24); pcm.writeUInt32LE(RATE * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34);
pcm.write('data', 36); pcm.writeUInt32LE(all.length * 2, 40);
all.forEach((v, i) => pcm.writeInt16LE(Math.round(v * 32767), 44 + i * 2));
writeFileSync(new URL('../public/audio/honk.wav', import.meta.url), pcm);
console.log(`honk.wav: ${(all.length / RATE).toFixed(2)} s, peak ${Math.max(...all.map(Math.abs)).toFixed(2)}`);
