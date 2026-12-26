import { createMusic } from './music';
import { createEffects } from './soundEffects';
// All voices share one audio clock and two independent volume buses.
export function soundtrack() {
  const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
  let ctx: AudioContext, fx: GainNode, music: GainNode, noise: AudioBuffer;
  const levels = ['music', 'effects', 'mute'].map($);
  const [song, effects, mute] = levels;
  function mix() {
    if (!ctx) return;
    for (const [bus, slider] of [
      [music, song],
      [fx, effects],
    ] as const)
      bus.gain.setTargetAtTime(
        mute.checked ? 0 : Number(slider.value) / 100,
        ctx.currentTime,
        0.015,
      );
  }
  for (const el of levels) {
    try {
      const v = localStorage.getItem('bm:' + el.id);
      if (v !== null) {
        if (el === mute) el.checked = v === 'true';
        else el.value = v;
      }
    } catch {}
    el.oninput = () => {
      mix();
      try {
        localStorage.setItem(
          'bm:' + el.id,
          el === mute ? String(el.checked) : el.value,
        );
      } catch {}
    };
  }
  function tone(
    f: number,
    end: number,
    len: number,
    level: number,
    delay = 0,
    type: OscillatorType | 'noise' = 'sine',
    bus = fx,
  ) {
    if (!ctx) return;
    const t = ctx.currentTime + delay,
      g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(bus);
    const pitch = (p: AudioParam) => {
      p.setValueAtTime(f, t);
      p.exponentialRampToValueAtTime(end, t + len);
    };
    if (type === 'noise') {
      const n = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      pitch(filter.frequency);
      n.buffer = noise;
      n.loop = true;
      n.connect(filter).connect(g);
      n.start(t);
      n.stop(t + len);
    } else {
      const o = ctx.createOscillator();
      o.type = type;
      pitch(o.frequency);
      o.connect(g);
      o.start(t);
      o.stop(t + len);
    }
  }
  const effectsBank = createEffects(tone);
  const { schedule, setWave } = createMusic(
    tone,
    () => ctx,
    () => music,
  );
  function unlock() {
    if (!window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      fx = ctx.createGain();
      music = ctx.createGain();
      fx.connect(ctx.destination);
      music.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      mix();
      setInterval(schedule, 60);
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  }
  document.addEventListener('click', unlock);
  return {
    unlock,
    setWave,
    ...effectsBank,
    end() {
      setWave(0);
      effectsBank.end();
    },
  };
}
