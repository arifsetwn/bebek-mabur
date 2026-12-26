import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Euler,
  Quaternion,
  Vector3,
  Scene,
  PerspectiveCamera,
  Mesh,
  PlaneGeometry,
  MeshBasicMaterial,
  Raycaster,
  Group,
} from 'three';
import {
  deviceQuaternion,
  mapAim,
  MotionAim,
  smooth,
  shakeMagnitude,
} from '../src/motion';
import { accuracy, isPoint, formatTime, CENTER } from '../src/shared';
import { MerapiScene } from '../src/scene';
const near = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 0.00001, `${a} != ${b}`);
test('orientation calibration and alpha wrapping', () => {
  const ref = deviceQuaternion({ alpha: 359, beta: 90, gamma: 0 }, 0);
  const current = deviceQuaternion({ alpha: 1, beta: 90, gamma: 0 }, 0);
  const p = mapAim(ref, current);
  assert.ok(Math.abs(p.x - 0.5) < 0.05);
  assert.ok(Math.abs(p.y - 0.5) < 0.05);
  assert.deepEqual(mapAim(ref, ref), CENTER);
});
test('yaw/pitch mapping uses calibrated local axes', () => {
  const q = new Quaternion();
  const right = new Quaternion().setFromAxisAngle(
    new Vector3(0, 1, 0),
    -Math.PI / 6,
  );
  const up = new Quaternion().setFromAxisAngle(
    new Vector3(1, 0, 0),
    Math.PI / 10,
  );
  near(mapAim(q, right).x, 1);
  near(mapAim(q, up).y, 0);
  near(mapAim(q, right, 0.5).x, 0.75);
});
test('screen rotation corrected via quaternion', () => {
  const q = deviceQuaternion({ alpha: 10, beta: 90, gamma: 0 }, 90);
  const right = q
    .clone()
    .multiply(new Quaternion().setFromEuler(new Euler(0, -Math.PI / 12, 0)));
  near(mapAim(q, right).x, 0.75);
  near(mapAim(q, right).y, 0.5);
});
test('recenter resets aim; invalidation requires new sample', () => {
  const m = new MotionAim();
  assert.equal(m.recenter(), false);
  m.update({ alpha: 12, beta: 90, gamma: 5 }, 0, 100);
  assert.equal(m.recenter(), true);
  assert.deepEqual(m.point, CENTER);
  m.invalidate();
  assert.equal(m.recenter(), false);
});
test('smoothing monotonic and validation', () => {
  const p = smooth(CENTER, { x: 1, y: 0 }, 0.045);
  assert.ok(p.x > 0.5 && p.x < 1 && p.y > 0 && p.y < 0.5);
  assert.equal(isPoint({ x: NaN, y: 0 }), false);
  assert.equal(isPoint({ x: 1.1, y: 0 }), false);
  assert.equal(isPoint({ x: 0.4, y: 0.5 }), true);
  assert.equal(accuracy(5, 3), 60);
  assert.equal(formatTime(120), '02:00');
  assert.equal(shakeMagnitude({ x: 3, y: 4, z: 12 }), 13);
  assert.equal(shakeMagnitude(null), 0);
});
test('raycast returns points, avoids double hit and misses outside target', () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(48, 1, 0.1, 100);
  const root = new Group();
  root.position.set(0, 0, -10);
  scene.add(root);
  const hit = new Mesh(
    new PlaneGeometry(0.8),
    new MeshBasicMaterial({ visible: false }),
  );
  root.add(hit);
  scene.updateMatrixWorld(true);
  const duck = { mesh: hit, row: 0, fall: 0 };
  const pixels = { width: 1, height: 1, data: [0, 0, 0, 0] };
  const lake = {
    scene,
    camera,
    ducks: [duck],
    pixels,
    ray: new Raycaster(),
  } as unknown as MerapiScene;
  assert.equal(MerapiScene.prototype.shoot.call(lake, { x: 0.1, y: 0.1 }), 0);
  assert.equal(MerapiScene.prototype.shoot.call(lake, CENTER), 0);
  pixels.data[3] = 255;
  assert.equal(MerapiScene.prototype.shoot.call(lake, CENTER), 100);
  assert.ok(duck.fall > 0);
  assert.equal(MerapiScene.prototype.shoot.call(lake, CENTER), 0);
});
