import { drawAmmo, app, brand, $ } from '../ui';
import { CAPACITY } from '../shared';
import type { RemoteState } from './state';
export function renderController() {
  app.classList.add('controller-app');
  app.innerHTML = `<header class="controller-head">${brand}<span id="mobileConnection" class="connection"><i></i> Offline</span></header>
  <div id="identity" hidden></div><div class="remote">
 <section id="setup" class="panel">
 <div id="pairCode"><label for="joinCode">Kode ruang</label><div class="origin-row"><input id="joinCode" inputmode="numeric" maxlength="6" placeholder="6 digit"><button id="join" class="secondary">Hubungkan</button></div></div>
 <p id="mobileStatus" role="status"></p>
 <div id="config">
 <label id="nickRow" hidden>Nama panggilan <input id="nickname" maxlength="12" placeholder="Opsional" autocomplete="off"></label>
 <h2 id="guide">Siapkan bidikan</h2>
 <p id="sensorStatus">Aktifkan sensor lalu arahkan HP ke tengah layar TV.</p>
 <button class="primary" id="remoteStart" hidden disabled>Mulai permainan</button>
 <button class="primary" id="sensor">Aktifkan sensor</button>
 <button class="primary" id="recenter">Kalibrasi bidikan</button>
 <button id="touchMode" class="secondary wide">Gunakan touchpad</button>
 <details><summary>Pengaturan</summary>
 <label>Sensitivitas <output id="sensitivityLabel">1.0×</output><input id="sensitivity" type="range" min="0.5" max="2" step="0.1" value="1"></label>
 <label><input id="shake" type="checkbox"> Goyang untuk isi ulang</label>
 <label><input id="lefty" type="checkbox"> Tangan kiri</label></details>
 <button id="resume" class="primary">Kembali bermain</button>
 </div></section>
 <section id="deck">
 <div id="bullets" class="ammo"></div><strong id="mobileAmmo"></strong>
 <div id="touchpad" class="touchpad"><span>Geser untuk membidik</span><i id="padDot"></i></div>
 <div class="trigger"><button id="fire" disabled>TEMBAK</button></div>
 <button id="reload" class="secondary" disabled>Isi ulang</button>
 <div class="tools"><button id="hold">Tahan untuk bidik ulang</button><button id="options">Pengaturan</button></div>
 </section><p id="roundStatus" role="status"></p></div>`;
}
export function refreshController({
  room,
  seat,
  joined,
  calibrated,
  sensorOn,
  editing,
  mode,
  lastSample,
  stats,
}: RemoteState) {
  const duel = joined && !!room?.duel;
  const other = room?.players[1 - seat];
  const waiting = duel && !other?.ready;
  app.classList.toggle('blue', duel && seat === 0);
  app.classList.toggle('red', duel && seat === 1);
  $('identity').hidden = !duel;
  $('identity').textContent =
    'P' +
    (seat + 1) +
    ' · ' +
    (room?.players[seat].name || (seat ? 'Merah' : 'Biru'));
  $('nickRow').hidden = !duel || !['lobby', 'finished'].includes(stats.phase);
  const play = joined && calibrated && stats.phase === 'playing' && !editing;
  app.classList.toggle('playing', play);
  app.classList.toggle('pad', mode === 'touch');
  $('deck').hidden = !play;
  $('setup').hidden = play;
  $('pairCode').hidden = joined;
  $('config').hidden = !joined;
  $('resume').hidden = !editing || !calibrated || stats.phase !== 'playing';
  const start = $<HTMLButtonElement>('remoteStart');
  start.hidden =
    waiting ||
    !joined ||
    !calibrated ||
    !['lobby', 'finished'].includes(stats.phase);
  start.disabled = start.hidden;
  start.textContent =
    stats.phase === 'finished' ? 'Main lagi' : 'Mulai permainan';
  $('guide').textContent = calibrated ? 'Bidikan siap' : 'Siapkan bidikan';
  $('sensor').hidden = sensorOn && !!lastSample;
  $('recenter').hidden = !sensorOn || calibrated;
  $('touchMode').hidden = mode === 'touch';
  $('hold').hidden = mode === 'touch';
  drawAmmo('bullets', stats.ammo);
  $('reload').textContent = stats.reloading ? 'Mengisi…' : 'Isi ulang';
  $('fire').textContent = stats.reloading
    ? 'TUNGGU'
    : stats.ammo
      ? 'TEMBAK'
      : 'HABIS';
  const c = $('mobileConnection');
  c.innerHTML = '<i></i> ' + (joined ? 'Terhubung' : 'Offline');
  c.classList.toggle('online', joined);
  $<HTMLButtonElement>('fire').disabled = !(
    joined &&
    calibrated &&
    stats.phase === 'playing' &&
    !stats.reloading &&
    stats.ammo > 0
  );
  $<HTMLButtonElement>('reload').disabled = !(
    joined &&
    calibrated &&
    stats.phase === 'playing' &&
    !stats.reloading &&
    stats.ammo < CAPACITY
  );
  $<HTMLButtonElement>('recenter').disabled =
    !joined || !(mode === 'touch' || sensorOn);
  $('mobileAmmo').textContent = stats.ammo + ' / ' + CAPACITY;
  if (duel && stats.phase === 'paused') {
    $('roundStatus').textContent = calibrated
      ? 'Duel dijeda. Menunggu pemain lain.'
      : 'Duel dijeda. Kalibrasi ulang untuk melanjutkan.';
    return;
  }
  if (duel && ['lobby', 'finished'].includes(stats.phase)) {
    const opponent = other?.name || 'P' + (2 - seat);
    const result =
      stats.phase === 'finished'
        ? stats.winner === null
          ? 'Seri! '
          : stats.winner === seat
            ? 'Kamu menang! '
            : 'Ronde selesai. '
        : '';
    $('roundStatus').textContent =
      result +
      (waiting ? 'Menunggu ' + opponent + ' siap.' : opponent + ' siap.');
    return;
  }
  if (joined && stats.phase === 'countdown') {
    $('roundStatus').textContent = 'Bersiap… lihat hitung mundur di TV.';
    return;
  }
  if (joined && stats.phase === 'mouse') {
    if (duel) {
      $('roundStatus').textContent = 'Pemain lain sedang latihan sendiri.';
      return;
    }
    $('roundStatus').textContent = 'Ronde dengan mouse sedang berlangsung.';
    return;
  }
  $('roundStatus').textContent =
    !joined || play
      ? ''
      : stats.phase === 'finished'
        ? 'Ronde selesai. Lihat hasil di TV.'
        : calibrated
          ? stats.phase === 'lobby'
            ? 'Anda juga bisa mulai dari layar TV.'
            : ''
          : '';
}
export function updatePad(state: RemoteState) {
  $('padDot').style.left = state.point.x * 100 + '%';
  $('padDot').style.top = state.point.y * 100 + '%';
}
