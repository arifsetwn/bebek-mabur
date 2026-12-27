import { app, $, drawAmmo } from '../ui';
import {
  accuracy,
  formatTime,
  seats,
  type Stats,
  type Seat,
  type Roster,
} from '../shared';
export const initialRoster = (): Roster => ({
  duel: false,
  players: [
    { connected: false, ready: false, name: '' },
    { connected: false, ready: false, name: '' },
  ],
});
export function label(room: Roster, i: Seat) {
  return (
    'P' + (i + 1) + (room.players[i].name ? ' · ' + room.players[i].name : '')
  );
}
export function mountDuel() {
  document.querySelector('.pair h2')!.outerHTML =
    `<div id="modes"><button id="solo" aria-pressed="true">Main sendiri</button><button id="duel" aria-pressed="false">Main berdua</button></div><div id="roster" hidden><div class="blue"></div><div class="red"></div></div>`;
  const first = $('cross');
  const second = first.cloneNode(true) as SVGElement;
  second.id = 'cross2';
  second.querySelector('defs')!.innerHTML =
    '<g id="diamond"><path d="M40 6L74 40L40 74L6 40Z"/></g>';
  second
    .querySelectorAll('use')
    .forEach((el) => el.setAttribute('href', '#diamond'));
  first.after(second);
  for (const i of seats) {
    const el = i ? second : first;
    el.insertAdjacentHTML(
      'beforeend',
      `<text class="sightLabel" x="40" y="${i ? 94 : -5}" font-size="17" font-weight="900" text-anchor="middle" stroke="#071e27" stroke-width="5" paint-order="stroke" fill="currentColor">P${i + 1}</text>`,
    );
  }
  app.insertAdjacentHTML(
    'beforeend',
    `
 <section id="board" hidden>
 <div class="hud-card time" id="duelClock"></div>
 ${seats
   .map(
     (
       i,
     ) => `<div class="side ${i ? 'red' : 'blue'}"><div class="hud-card playerScore"><b id="name${i}"></b><strong id="points${i}"></strong></div>
 <div class="hud-card cartridges"><div class="ammo" id="rounds${i}"></div><span id="precision${i}"></span></div><strong id="empty${i}" class="empty" hidden></strong></div>`,
   )
   .join('')}
 <button id="stopDuel" class="secondary">Akhiri duel</button></section>
 <section class="overlay" id="pause" hidden><div class="panel result"><h2>Duel dijeda</h2><p id="waiting"></p><button id="practice" class="primary" hidden>Lanjut latihan sendiri</button><button id="quit" class="secondary wide">Akhiri duel</button></div></section>`,
  );
  document
    .querySelector('.result-grid')!
    .insertAdjacentHTML('afterend', '<section id="podium" hidden></section>');
}
export function lobby(room: Roster) {
  const { duel, players } = room;
  app.classList.toggle('versus', duel);
  $('solo').setAttribute('aria-pressed', String(!duel));
  $('duel').setAttribute('aria-pressed', String(duel));
  $('mouse').hidden = duel;
  $('start').textContent = duel ? 'Mulai duel' : 'Mulai dengan HP';
  $('roster').hidden = !duel;
  for (const i of seats) {
    const s = players[i],
      el = $('roster').children[i];
    el.textContent = label(room, i);
    const status = document.createElement('small');
    status.textContent = s.ready
      ? 'Siap'
      : s.connected
        ? 'Kalibrasi'
        : 'Menunggu HP';
    el.append(status);
  }
}
export function drawDuel(room: Roster, players: Stats[], wave: number) {
  $('duelClock').textContent =
    formatTime(players[0].remaining) + ' · Gel. ' + wave + '/5';
  for (const i of seats) {
    const s = players[i];
    $('name' + i).textContent = label(room, i);
    $('points' + i).textContent = s.score.toLocaleString('id-ID');
    drawAmmo(i ? 'rounds1' : 'rounds0', s.ammo);
    $('precision' + i).textContent =
      'P' + (i + 1) + ' · Akurasi ' + accuracy(s.shots, s.hits) + '%';
    $('empty' + i).hidden = !!s.ammo && !s.reloading;
    $('empty' + i).textContent =
      'P' + (i + 1) + (s.reloading ? ' · Mengisi…' : ' · Isi ulang di HP!');
  }
}
export function results(
  room: Roster,
  players: Stats[],
  winner: Seat | null,
  wins: number[],
) {
  const podium = $('podium');
  podium.hidden = false;
  podium.innerHTML = `<h2></h2><div class="standings">${seats.map((i) => `<div class="${i ? 'red' : 'blue'}"><div class="mascot"></div><b></b><strong>${players[i].score.toLocaleString('id-ID')}</strong></div>`).join('')}</div>`;
  podium.querySelector('h2')!.textContent =
    winner === null ? 'Seri!' : label(room, winner) + ' menang!';
  seats.forEach((i) => {
    podium.querySelectorAll('b')[i].textContent = label(room, i);
  });
  const rows: [string, (s: Stats, i: Seat) => string | number][] = [
    ['Terkena', (s) => s.hits],
    ['Tembakan', (s) => s.shots],
    ['Akurasi', (s) => accuracy(s.shots, s.hits) + '%'],
    ['Bebek emas', (s) => s.gold ?? 0],
    ['Menang sesi', (_, i) => wins[i]],
  ];
  for (const [name, value] of rows)
    podium.insertAdjacentHTML(
      'beforeend',
      `<div class="line"><b>${value(players[0], 0)}</b>${name}<b>${value(players[1], 1)}</b></div>`,
    );
  if (
    winner !== null &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    podium
      .querySelectorAll('.mascot')
      [winner].animate(
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(-13px)' },
          { transform: 'translateY(0)' },
        ],
        { duration: 540, iterations: 3 },
      );
    podium
      .querySelectorAll('.mascot')
      [winner === 0 ? 1 : 0].animate(
        [
          { transform: 'rotate(0)' },
          { transform: 'rotate(-10deg) translateY(5px)' },
          { transform: 'rotate(0)' },
        ],
        { duration: 1200, iterations: 2 },
      );
    for (let i = 0; i < 30; i++) {
      const bit = document.createElement('i');
      bit.className = 'confetti ' + (winner ? 'red' : 'blue');
      bit.style.left = (i % 2 ? 85 : 0) + Math.random() * 15 + '%';
      podium.append(bit);
      bit.animate(
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(105vh) rotate(620deg)' },
        ],
        { duration: 1400 + Math.random() * 1200, delay: Math.random() * 700 },
      ).onfinish = () => bit.remove();
    }
  }
}
