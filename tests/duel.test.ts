import test from 'node:test';
import assert from 'node:assert/strict';
import { initialStats, winner } from '../src/shared';
test('Duel ranks score before accuracy, then compares exact ratios', () => {
  const a = { ...initialStats(), score: 100, hits: 1, shots: 3 };
  const b = { ...initialStats(), score: 250, hits: 1, shots: 10 };
  assert.equal(winner(a, b), 1);
  assert.equal(winner(b, a), 0);
  b.score = 100;
  assert.equal(winner(a, b), 0);
  assert.equal(winner(a, { ...a, hits: 2, shots: 6 }), null);
  assert.equal(winner(initialStats(), initialStats()), null);
  assert.equal(winner({ ...a, shots: 61 }, { ...a, shots: 62 }), 0);
});
