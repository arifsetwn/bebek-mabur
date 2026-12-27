import * as T from 'three';
import type { Point } from './shared';

const kinds = [
  { points: 100, speed: 3.1 },
  { points: 250, speed: 4.6 },
  { points: 500, speed: 4.1 },
  { points: 1000, speed: 5.2 },
];
type Duck = {
  mesh: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  row: number;
  age: number;
  dir: number;
  alt: number;
  pattern: number;
  seed: number;
  fall: number;
  halfHeight: number;
};

// Each cell is a separate drawing. Share geometry and texture across all birds.
const poses = Array.from({ length: 16 }, (_, i) => {
  const plane = new T.PlaneGeometry(1, 1),
    uv = plane.attributes.uv;
  const col = i % 4,
    row = Math.floor(i / 4);
  for (let j = 0; j < uv.count; j++) {
    uv.setXY(
      j,
      (col + 0.01 + 0.98 * uv.getX(j)) / 4,
      (3 - row + 0.01 + 0.98 * uv.getY(j)) / 4,
    );
  }
  return plane;
});
export class MerapiScene {
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(48, 1, 0.1, 150);
  private renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  private ducks: Duck[] = [];
  private ray = new T.Raycaster();
  private spawnClock = 0;
  private material: T.MeshBasicMaterial;
  private pixels: ImageData;
  onSpark?: (p: Point) => void;
  onSpawn?: (gold: boolean) => void;
  constructor(container: HTMLElement, atlas: HTMLImageElement) {
    const canvas = document.createElement('canvas');
    canvas.width = atlas.naturalWidth;
    canvas.height = atlas.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(atlas, 0, 0);
    this.pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const map = new T.Texture(atlas);
    map.colorSpace = T.SRGBColorSpace;
    map.needsUpdate = true;
    this.material = new T.MeshBasicMaterial({
      map,
      transparent: true,
      alphaTest: 0.1,
      depthWrite: false,
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    container.appendChild(this.renderer.domElement);
    const resize = () => {
      const w = container.clientWidth,
        h = container.clientHeight;
      if (!w || !h) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    };
    resize();
    new ResizeObserver(resize).observe(container);
  }
  clear() {
    this.scene.clear();
    this.renderer.clear();
    this.ducks = [];
    this.spawnClock = 0;
  }
  private spawn(wave: number) {
    const rand = Math.random(),
      row =
        rand < 0.06
          ? 3
          : wave >= 3 && rand < 0.25
            ? 2
            : wave >= 2 && rand < 0.5
              ? 1
              : 0;
    const dir = Math.random() > 0.5 ? 1 : -1,
      depth = 21 + Math.random() * 10;
    const halfHeight =
      Math.tan(T.MathUtils.degToRad(this.camera.fov / 2)) * depth;
    const mesh = new T.Mesh(poses[row * 4], this.material);
    const alt = halfHeight * (Math.random() * 0.66 - 0.15);
    mesh.position.set(
      -dir * (halfHeight * this.camera.aspect + 1.6),
      alt,
      -depth,
    );
    const size = 3.85 + Math.random() * 0.35;
    mesh.scale.set(dir * size, size, 1);
    this.scene.add(mesh);
    this.ducks.push({
      mesh,
      row,
      age: 0,
      dir,
      alt,
      pattern: Math.floor(Math.random() * Math.min(3, wave)),
      seed: Math.random() * 6,
      fall: 0,
      halfHeight,
    });
    this.onSpawn?.(row === 3);
  }
  update(dt: number, playing: boolean, wave: number, duel = false) {
    if (!playing) return;
    if (playing && (this.spawnClock -= dt) <= 0) {
      this.spawn(wave);
      this.spawnClock =
        (1.8 - wave * 0.22) / (duel ? [1.5, 1.6, 1.7, 1.8, 2][wave - 1] : 1);
    }
    for (let i = this.ducks.length - 1; i >= 0; i--) {
      const d = this.ducks[i],
        { mesh, dir, row, seed } = d;
      d.age += dt;
      if (d.fall) {
        d.fall += dt;
        mesh.position.y -= dt * (2 + 18 * d.fall);
        mesh.rotation.z -= dt * 3 * dir;
        mesh.scale.multiplyScalar(Math.exp(-dt * 0.65));
      } else {
        const t = d.age;
        if (row === 3 && Math.floor(t * 12) !== Math.floor((t - dt) * 12)) {
          const pos = mesh.position.clone().project(this.camera);
          this.onSpark?.({
            x: (pos.x + 1) / 2 - dir * 0.027,
            y: (1 - pos.y) / 2 + Math.random() * 0.028,
          });
        }
        mesh.position.x +=
          dir * kinds[row].speed * (1 + (wave - 1) * 0.09) * dt;
        mesh.position.y =
          d.alt +
          (d.pattern === 0
            ? 0.18 * Math.sin(t * 1.2 + seed)
            : d.pattern === 1
              ? 1.05 * Math.sin(t * 2 + seed)
              : 0.85 * Math.sin(t * 4 + seed) + 0.55 * Math.sin(t * 1.5));
        mesh.rotation.z = dir * Math.sin(t * 2 + seed) * 0.09;
        mesh.geometry =
          poses[row * 4 + (Math.floor(t * (row === 1 ? 14 : 10) + seed) % 4)];
      }
      if (
        d.fall > 1.1 ||
        dir * mesh.position.x > d.halfHeight * this.camera.aspect + 2.3
      ) {
        this.scene.remove(mesh);
        this.ducks.splice(i, 1);
      }
    }
    this.renderer.render(this.scene, this.camera);
  }
  shoot(p: Point) {
    this.ray.setFromCamera(
      new T.Vector2(p.x * 2 - 1, 1 - p.y * 2),
      this.camera,
    );
    const active = this.ducks.filter((d) => !d.fall);
    const { width, height, data } = this.pixels;
    // Reject transparent corners, including when two ducks overlap.
    for (const hit of this.ray.intersectObjects(
      active.map((d) => d.mesh),
      false,
    )) {
      const uv = hit.uv!;
      if (
        data[
          4 *
            (Math.floor((1 - uv.y) * height) * width +
              Math.floor(uv.x * width)) +
            3
        ] < 26
      )
        continue;
      const d = active.find((d) => d.mesh === hit.object)!;
      d.fall = 0.001;
      return kinds[d.row].points;
    }
    return 0;
  }
}
