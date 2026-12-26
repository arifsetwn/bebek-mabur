import { $ } from '../ui';
import { accuracy, type Stats } from '../shared';
export function showResults(stats: Stats) {
  $('cross').classList.remove('active');
  $('hud').classList.add('hidden');
  $('gameFooter').classList.add('hidden');
  $('world').classList.remove('mouse-mode');
  $('result').classList.remove('hidden');
  $('finalScore').textContent = stats.score.toLocaleString('id-ID');
  $('finalHits').textContent = String(stats.hits);
  $('finalShots').textContent = String(stats.shots);
  $('finalAccuracy').textContent = accuracy(stats.shots, stats.hits) + '%';
}
