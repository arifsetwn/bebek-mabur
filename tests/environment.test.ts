import test from 'node:test';
import assert from 'node:assert/strict';
import { surface, terrainUV } from '../src/environment/landscape';
test('Paddy effects follow the same center crop as the terrain', () => {
  const wide = 1672 / 941;
  assert.equal(surface({ x: 0.3, y: 0.92 }, wide), 'water');
  assert.equal(surface({ x: 0.95, y: 0.96 }, wide), 'rice');
  assert.equal(surface({ x: 0.65, y: 0.6 }, wide), 'sky');
  assert.equal(surface({ x: 0.92, y: 0.86 }, wide), 'sky');
  assert.equal(terrainUV({ x: 0.5, y: 0.66 }, 0.5).x, 0.5);
  assert.equal(surface({ x: 0.1, y: 0.96 }, 0.5), 'water');
});
