import { app, brand } from '../ui';
export function renderHost() {
  app.innerHTML = `
  <div id="world"></div><svg id="cross" class="cross" viewBox="0 0 80 80" aria-hidden="true" fill="none" stroke-linecap="round">
    <defs><g id="sight"><circle cx="40" cy="40" r="23"/><path d="M40 5V24 M40 56V75 M5 40H24 M56 40H75"/></g></defs>
    <use href="#sight" stroke="#101926" stroke-width="8"/>
    <use href="#sight" stroke="currentColor" stroke-width="3.5"/>
    <circle cx="40" cy="40" r="5" stroke="#101926" stroke-width="3" fill="#ff382b"/>
    <circle cx="40" cy="40" r="4" stroke="white" stroke-width="1.5"/>
  </svg><div id="flash"></div>
  <header class="topbar">${brand}<div class="top-actions"><span id="connection" class="connection"><i></i> Menunggu HP</span><details id="guideBook"><summary class="connection">Nilai bebek</summary><div class="panel">${['Biasa', 'Cepat', 'Liar', 'Emas'].map((name, i) => `<div><i style="background-position-y:${(i * 100) / 3}%"></i>${name}<b>${[100, 250, 500, '1.000'][i]}</b></div>`).join('')}</div></details><details id="sound"><summary>Audio</summary><div class="panel"><label>Musik & suasana<input id="music" type="range" value="28"></label><label>Efek suara<input id="effects" type="range" value="70"></label><label><input id="mute" type="checkbox"> Senyap</label></div></details><button id="full" class="icon-button" title="Layar penuh" aria-label="Layar penuh"><svg width="18" viewBox="0 0 20 20" stroke="currentColor" fill="none" stroke-width="2"><path d="M2 8V2H8M12 2H18V8M18 12V18H12M8 18H2V12"/></svg></button></div></header>
  <div id="hud" class="hud hidden"><div class="hud-card"><span>SKOR</span><strong id="score">0</strong></div><div class="hud-card time"><span>WAKTU TERSISA</span><strong id="timer">02:00</strong><div class="time-track"><div id="timeFill"></div></div></div><div class="hud-card"><span>GELOMBANG</span><strong id="wave">01 <small>/ 05</small></strong></div></div>
  <div id="toast" class="toast" aria-live="polite"></div>
  <section id="lobby" class="overlay lobby">
    <div class="intro"><h1><img src="${new URL('../art/logo.webp', import.meta.url)}" alt="Bebek Mabur!"></h1></div>
    <div class="pair panel"><h2>Main dengan HP</h2><div class="qr-area"><img id="qr" alt="QR code untuk membuka controller" hidden><div id="qrLoading" class="qr-placeholder">Menyiapkan room…</div><div class="room-info"><span>KODE ROOM</span><strong id="roomCode">------</strong><small id="roomStatus">Pindai QR dengan HP untuk bergabung.</small></div></div><details class="manual"><summary>Hubungkan secara manual</summary><label for="origin">Alamat game untuk HP</label><div class="origin-row"><input id="origin" type="url" placeholder="https://192.168.1.2:8443"><button id="qrUpdate" class="secondary">QR</button></div><a id="controllerLink" target="_blank" rel="noopener">Buka remote HP</a></details><button id="start" class="primary" disabled>Mulai dengan HP <span>→</span></button><button id="mouse" class="secondary wide">Coba dengan mouse</button><p id="networkHint" class="hint"></p></div>
  </section>
  <footer id="gameFooter" class="game-footer hidden">
    <div id="reloadPrompt" role="status" aria-atomic="true" hidden>
      <span id="ammoWarning">PELURU HABIS</span>
      <strong id="reloadAction"></strong>
    </div><div class="hud-card ammo-card"><span>AMUNISI <b id="ammoText">6/6</b></span><div id="ammo" class="ammo"></div><small id="reloadStatus">R untuk isi ulang (mode mouse)</small></div><div class="hud-card"><span>AKURASI</span><strong id="accuracy">0%</strong></div><button class="secondary" id="end">Akhiri ronde</button></footer>
  <section id="result" class="overlay hidden"><div class="panel result"><span class="overline">RONDE SELESAI</span><h2>Skor akhir</h2><strong class="big-score" id="finalScore">0</strong><div class="result-grid"><div><small>TERKENA</small><strong id="finalHits">0</strong></div><div><small>TEMBAKAN</small><strong id="finalShots">0</strong></div><div><small>AKURASI</small><strong id="finalAccuracy">0%</strong></div></div><button id="again" class="primary">Main lagi <span></span></button><button id="back" class="secondary wide">Kembali ke lobi</button></div></section>`;
}
