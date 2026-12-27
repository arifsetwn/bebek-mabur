import { CAPACITY } from './shared';
export const app = document.querySelector<HTMLElement>('#app')!;
export const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
export const brand =
  '<div class="brand"><span class="brand-icon"><svg viewBox="0 0 48 48" width="42" aria-hidden="true"><path fill="#e8dcc7" d="M3 17Q15 26 26 20C21 1 46 4 42 20Q37 29 39 32C30 47 8 39 3 17Z"/><path fill="#8b9d83" d="M8 21Q23 8 30 29Q16 35 8 21Z"/><circle cx="36" cy="14" r="2" fill="#20332a"/><path fill="#eab153" d="M39 17L48 21L39 23Z"/></svg></span><span> BEBEK <b>MABUR!</b></span></div>';

export function drawAmmo(
  id: 'ammo' | 'bullets' | 'rounds0' | 'rounds1',
  count: number,
) {
  const row = $(id);
  if (!row.childElementCount) {
    for (let i = 0; i < CAPACITY; i++) row.append(document.createElement('i'));
  }
  for (let i = 0; i < CAPACITY; i++)
    row.children[i].classList.toggle('loaded', i < count);
}
