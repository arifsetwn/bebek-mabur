import type { Tone } from './soundEffects';
export function createMusic(
  tone: Tone,
  context: () => AudioContext,
  bus: () => GainNode,
) {
  let wave = 0,
    beat = 0,
    next = 0;
  function schedule() {
    const ctx = context(),
      music = bus();
    if (ctx.state !== 'running' || document.hidden) return;
    next = Math.max(ctx.currentTime, next);
    while (next < ctx.currentTime + 0.12) {
      const d = next - ctx.currentTime,
        i = beat++ % 16;
      const f = [
        294, 440, 494, 0, 659, 587, 440, 0, 392, 0, 494, 440, 330, 392, 294, 0,
      ][i];
      if (f && (wave || i % 2 === 0)) {
        tone(f, f, 0.82, 0.21, d, 'sine', music);
        tone(f * 2.76, f * 2.76, 0.19, 0.07, d, 'sine', music);
      }
      if (i % 8 === 0)
        tone(i ? 98 : 147, i ? 97 : 146, 1.8, 0.23, d, 'sine', music);
      if (wave && i % (wave === 5 ? 2 : 4) === 0)
        tone(175, 55, 0.19, 0.3, d, 'triangle', music);
      if (i % 4 === 0)
        tone(650 + Math.random() * 800, 380, 2, 0.065, d, 'noise', music);
      if (i === 3 && Math.random() < 0.45)
        tone(1900, 2950, 0.17, 0.038, d, 'sine', music);
      next += wave === 5 ? 0.185 : wave ? 0.24 : 0.34;
    }
  }
  return {
    schedule,
    setWave(n: number) {
      wave = n;
    },
  };
}
