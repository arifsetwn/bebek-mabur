export type Tone = (
  start: number,
  end: number,
  length: number,
  level: number,
  delay?: number,
  type?: OscillatorType | 'noise',
  bus?: GainNode,
) => void;
export function createEffects(tone: Tone) {
  function sequence(notes: number[], spacing = 0.085) {
    notes.forEach((n, i) => tone(n, n, 0.42, 0.24, i * spacing));
  }
  return {
    shot(second = false) {
      tone(second ? 265 : 195, 38, 0.2, 0.68, 0, 'triangle');
      tone(3600, 180, 0.24, 0.62, 0, 'noise');
    },
    hit(points: number) {
      sequence(points === 1000 ? [784, 988, 1175, 1568] : [660, 988], 0.06);
    },
    empty() {
      tone(1900, 540, 0.06, 0.33, 0, 'noise');
    },
    reload() {
      for (const d of [0, 0.48]) {
        tone(750, 3600, 0.17, 0.32, d, 'noise');
        tone(620, 180, 0.07, 0.23, d + 0.11, 'triangle');
      }
    },
    duck(gold: boolean) {
      if (gold) sequence([1175, 1568]);
      else {
        const f = 360 + Math.random() * 120;
        tone(f, f * 0.52, 0.22, 0.085, 0, 'sawtooth');
        tone(f * 1.05, f * 0.6, 0.14, 0.058, 0.23, 'triangle');
      }
    },
    tick() {
      tone(800, 700, 0.12, 0.24);
    },
    ready() {
      sequence([523, 784]);
    },
    end() {
      sequence([392, 494, 587, 784, 988, 1175], 0.14);
    },
  };
}
