import { drawAmmo, $ } from '../ui';
import {
  accuracy,
  CAPACITY,
  formatTime,
  ROUND_SECONDS,
  type Stats,
  type Point,
} from '../shared';
let toastTimeout = 0;
export function drawHud(
  stats: Stats,
  roundWave: number,
  mode: 'mouse' | 'phone',
) {
  $('score').textContent = stats.score.toLocaleString('id-ID');
  $('timer').textContent = formatTime(stats.remaining);
  $('timeFill').style.width = (stats.remaining / ROUND_SECONDS) * 100 + '%';
  $('wave').innerHTML =
    String(roundWave).padStart(2, '0') + ' <small>/ 05</small>';
  $('ammoText').textContent = stats.ammo + '/' + CAPACITY;
  drawAmmo('ammo', stats.ammo);
  $('accuracy').textContent = accuracy(stats.shots, stats.hits) + '%';
  const prompt = $('reloadPrompt');
  prompt.hidden = stats.ammo > 0 && !stats.reloading;
  if (!prompt.hidden) {
    prompt.classList.toggle('loading', stats.reloading);
    $('ammoWarning').hidden = stats.reloading;
    const action = stats.reloading
      ? 'Mengisi peluru…'
      : mode === 'mouse'
        ? 'Tekan R untuk isi ulang'
        : 'Ketuk “Isi ulang” di HP';
    if ($('reloadAction').textContent !== action)
      $('reloadAction').textContent = action;
  }
  $('reloadStatus').textContent = stats.reloading
    ? 'Mengisi amunisi…'
    : mode === 'mouse'
      ? 'Isi ulang · R'
      : 'Isi ulang · HP';
}
export function setAim(p: Point, index = 0) {
  $(index ? 'cross2' : 'cross').style.left = p.x * 100 + '%';
  $(index ? 'cross2' : 'cross').style.top = p.y * 100 + '%';
}
export function toast(message: string) {
  $('toast').classList.toggle('count', message.length === 1);
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(
    () => $('toast').classList.remove('show'),
    700,
  );
}
