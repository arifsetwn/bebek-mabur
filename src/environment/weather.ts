import type { Point } from '../shared';
import { landscape, surface } from './landscape';
type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  duration: number;
  kind: string;
  angle: number;
};
export function weather(world: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.className = 'weather';
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d')!;
  world.appendChild(canvas);
  let paint: Awaited<ReturnType<typeof landscape>> | undefined;
  landscape(world)
    .then((fn) => (paint = fn))
    .catch((e) => console.warn('Latar statis digunakan', e));
  let w = 0,
    h = 0,
    last = 0;
  const resize = () => {
    w = world.clientWidth;
    h = world.clientHeight;
    canvas.width = w;
    canvas.height = h;
  };
  resize();
  new ResizeObserver(resize).observe(world);
  const particles: Particle[] = [];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function emit(
    x: number,
    y: number,
    kind: string,
    life: number,
    vx = 0,
    vy = 0,
  ) {
    if (particles.length < 128)
      particles.push({
        x,
        y,
        vx,
        vy,
        kind,
        life,
        duration: life,
        angle: Math.random() * 6,
      });
  }
  function impact(p: Point, points: number) {
    if (reduced.matches) return;
    const kind = points ? 'feather' : surface(p, w / h);
    if (kind === 'sky') return;
    if (kind === 'water') emit(p.x * w, p.y * h, 'ring', 0.88);
    for (let i = 0; i < 12; i++) {
      emit(
        p.x * w,
        p.y * h,
        kind,
        0.5 + Math.random() * 0.45,
        Math.random() * 210 - 105,
        -55 - Math.random() * 140,
      );
    }
  }
  function leaf(
    x: number,
    y: number,
    dx: number,
    dy: number,
    size: number,
    color: string,
  ) {
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      x + dx * 0.5 - size,
      y + dy * 0.5 - size,
      x + dx,
      y + dy,
    );
    c.quadraticCurveTo(x + dx * 0.5 + size, y + dy * 0.5 + size, x, y);
    c.fillStyle = color;
    c.fill();
  }
  function vegetation(t: number, day: number) {
    c.save();
    c.scale(w / 1672, h / 941);
    const span = Math.min(1, w / h / 1.77683);
    c.translate(836, 0);
    c.scale(1 / span, 1);
    c.translate(-836, 0);
    c.globalAlpha = 1 - 0.48 * Math.max(0, day * 3 - 2);
    // A gust travels through the rice. Roots are fixed while tips bend.
    for (let i = 0; i < 104; i++) {
      const x = 740 + i * 9.5,
        len =
          (38 + 42 * Math.sin(i * 72.16) ** 2) * Math.min(1, (x - 725) / 460);
      const wind =
        13 * Math.sin(x * 0.016 - t * 2.4) + 5 * Math.sin(x * 0.04 - t * 4);
      const dx = wind + 18 * Math.sin(i * 41),
        y = 951 - len;
      leaf(x, 951, dx, -len, 5, i % 2 ? '#9fa61d' : '#557616');
      if (i % 3) continue;
      c.strokeStyle = '#c68b0c';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, 951);
      c.quadraticCurveTo(x + dx, y - 26, x + dx + 35, y + 4);
      c.stroke();
      for (let k = 0; k < 9; k++)
        leaf(
          x + dx + 4 * k,
          y - 6 + k * k * 0.13,
          -2,
          9,
          4,
          k % 2 ? '#ffde4e' : '#e6a817',
        );
    }
    for (const [x, y] of [
      [1554, 550],
      [87, 620],
      [236, 692],
    ]) {
      const scale = x === 236 ? 0.58 : 1;
      for (let i = 0; i < 6; i++) {
        const sign = i % 2 ? 1 : -1;
        const sway = Math.sin(t * 1.85 + i * 0.8 + x) * 7;
        const dx = sign * (55 + i * 9) * scale,
          dy = (i * 13 - 46 + sway) * scale;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + dx * 0.5 + sway, y - 62 * scale, x + dx, y + dy);
        c.strokeStyle = '#758317';
        c.lineWidth = 2;
        c.stroke();
        for (let k = 1; k < 19; k++) {
          const u = k / 19;
          const a = x + dx * u + 2 * (1 - u) * u * sway,
            b = y - 124 * scale * u * (1 - u) + dy * u * u;
          leaf(
            a,
            b,
            sign * 10 + sway * 0.6,
            scale * (9 + 18 * Math.sin(u * 3) + sway * 0.5),
            3,
            k % 4 ? '#416115' : '#9fa925',
          );
        }
      }
    }
    c.restore();
  }
  function draw(now: number, progress: number) {
    if (!w || !h || document.hidden) return;
    paint?.(now, progress);
    if (now - last < (reduced.matches ? 250 : 1000 / 30)) return;
    const dt = Math.min(0.06, (now - last) / 1000),
      t = reduced.matches ? 0 : now / 1000;
    last = now;
    c.clearRect(0, 0, w, h);
    if (paint) vegetation(t, progress);
    if (!reduced.matches) {
      for (let i = 0; i < 4; i++) {
        const x = ((t * 32 + i * 371) % (w + 80)) - 40,
          y = h * (0.71 + 0.045 * i) + 13 * Math.sin(t * 1.6 + i);
        leaf(x, y, 10 * Math.cos(t * 3 + i), 6, 4, '#eacd52');
      }
      for (let i = 0; i < 3; i++) {
        const x = w * (0.28 + 0.19 * i + 0.06 * Math.sin(0.7 * t + i)),
          y = h * (0.88 + 0.037 * Math.sin(t * 2 + i));
        for (const side of [-1, 1])
          leaf(
            x,
            y,
            side * (5 + 4 * Math.cos(t * 17 + i)),
            -8,
            5,
            i === 1 ? '#ff8728' : '#fff7b2',
          );
      }
      for (let i = 0; i < 5; i++) {
        const x = ((t * 18) % (w + 140)) - 70 + i * 14,
          y = h * 0.67 - 9 * Math.abs(2 - i) + 3 * Math.sin(t + i);
        c.strokeStyle = '#254463a0';
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(x - 5, y + 3 * Math.sin(t * 5 + i));
        c.lineTo(x, y);
        c.lineTo(x + 5, y + 3 * Math.sin(t * 5 + i));
        c.stroke();
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind !== 'star' && p.kind !== 'ring')
        p.vy += dt * (p.kind === 'water' ? 650 : 380);
      const a = p.life / p.duration;
      c.save();
      c.translate(p.x, p.y);
      c.globalAlpha = Math.min(1, a * 2);
      if (p.kind === 'ring') {
        c.strokeStyle = '#dcffff';
        c.lineWidth = 2 * a;
        for (const r of [28, 53]) {
          c.beginPath();
          c.ellipse(0, 0, r * (1 - a), r * 0.24 * (1 - a), 0, 0, 7);
          c.stroke();
        }
      } else if (p.kind === 'star') {
        c.fillStyle = '#ffef79';
        c.scale(a, a);
        c.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 ? 2 : 9;
          c.lineTo(
            Math.cos((k * Math.PI) / 4) * r,
            Math.sin((k * Math.PI) / 4) * r,
          );
        }
        c.fill();
      } else {
        c.rotate(p.angle + p.life * 5);
        leaf(
          0,
          0,
          0,
          p.kind === 'feather' ? 19 : 10,
          p.kind === 'feather' ? 9 : 4,
          p.kind === 'rice'
            ? '#ffdf47'
            : p.kind === 'water'
              ? '#c4fcff'
              : '#fff7d7',
        );
      }
      c.restore();
    }
  }
  return {
    draw,
    impact,
    spark(p: Point) {
      if (!reduced.matches) emit(p.x * w, p.y * h, 'star', 0.46, 0, 26);
    },
  };
}
