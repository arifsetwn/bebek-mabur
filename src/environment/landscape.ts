import * as T from 'three';
import { landscapeShader } from './shader';
import type { Point } from '../shared';

// Keep the entire summit visible even on narrow screens.
export function terrainUV(p: Point, aspect: number) {
  const span = Math.min(1, aspect / (1672 / 941));
  return { x: 0.5 + (p.x - 0.5) * span, y: p.y };
}
export function surface(p: Point, aspect: number) {
  const { x, y } = terrainUV(p, aspect);
  if (y < 0.846 || (x > 0.84 && y < 0.89)) return 'sky';
  if ((y > 0.88 && x > 0.61 - (y - 0.88) * 1.6) || (y > 0.95 && x < 0.09))
    return 'rice';
  return 'water';
}

export async function landscape(world: HTMLElement) {
  const loader = new T.TextureLoader();
  const [terrain, cloud] = await Promise.all([
    loader.loadAsync(new URL('../art/terrain.webp', import.meta.url).href),
    loader.loadAsync(new URL('../art/cloud.webp', import.meta.url).href),
  ]);
  const renderer = new T.WebGLRenderer({
    powerPreference: 'low-power',
    depth: false,
  });
  const canvas = renderer.domElement;
  canvas.className = 'landscape';
  canvas.setAttribute('aria-hidden', 'true');
  const camera = new T.Camera(),
    scene = new T.Scene();
  const uniforms = {
    terrain: { value: terrain },
    cloud: { value: cloud },
    clock: { value: 0 },
    day: { value: 0 },
    aspect: { value: 1 },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader:
      'varying vec2 pos; void main(){pos=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: landscapeShader,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  scene.add(quad);
  let last = -Infinity;
  const resize = () => {
    const w = world.clientWidth,
      h = world.clientHeight;
    if (!w || !h) return;
    uniforms.aspect.value = w / h;
    const scale = Math.min(1, 1600 / w, 1000 / h);
    renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
    last = -Infinity;
  };
  resize();
  new ResizeObserver(resize).observe(world);
  world.appendChild(canvas);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const start = performance.now();
  return (now: number, progress: number) => {
    if (document.hidden || now - last < (reduced.matches ? 250 : 1000 / 24))
      return;
    last = now;
    uniforms.clock.value = reduced.matches ? 0 : (now - start) / 1000;
    uniforms.day.value = progress;
    renderer.render(scene, camera);
  };
}
