import type { Socket } from 'socket.io-client';
import { initialStats, type Stats, type Roster, type Seat } from '../shared';
import { $ } from '../ui';
import { initialRemote } from './state';
import { renderController, refreshController } from './view';
import { bindControls } from './controls';
import { bindCalibration } from './calibration';
export function controller(socket: Socket) {
  renderController();
  const state = initialRemote();
  const refresh = () => refreshController(state);
  let activeCode = '',
    lastSend = 0;
  const room = new URLSearchParams(location.search).get('room') || '';
  const token = controllerToken();
  function setStatus(s: string) {
    $('mobileStatus').textContent = s;
  }
  function emitReady() {
    if (state.joined) socket.emit('player:ready', state.calibrated);
    refresh();
  }
  function join(code: string) {
    if (!/^\d{6}$/.test(code)) {
      setStatus('Masukkan kode room 6 digit.');
      return;
    }
    if (!socket.connected) {
      activeCode = code;
      socket.connect();
      return;
    }
    if (state.joined && activeCode !== code) {
      setStatus('Muat ulang halaman untuk berganti room.');
      return;
    }
    activeCode = code;
    setStatus('Menghubungkan…');
    socket.emit(
      'player:join',
      { code, token },
      (res: { ok: boolean; error?: string; stats?: Stats }) => {
        state.joined = res.ok;
        if (res.ok) {
          state.stats = res.stats || initialStats();
          setStatus('Room ' + code + ' terhubung.');
          emitReady();
        } else {
          setStatus(res.error || 'Gagal terhubung.');
          refresh();
        }
      },
    );
  }
  socket.on('connect', () => {
    if (activeCode) join(activeCode);
  });
  socket.on('disconnect', () => {
    state.joined = false;
    setStatus('Koneksi terputus. Menyambungkan kembali…');
    refresh();
  });
  socket.on('room:closed', () => {
    state.joined = false;
    activeCode = '';
    state.stats = initialStats();
    setStatus('Room ditutup. Muat ulang halaman dan scan QR baru.');
    refresh();
  });
  const nickname = $<HTMLInputElement>('nickname');
  nickname.oninput = () => socket.emit('player:name', nickname.value);
  socket.on('room:roster', (room: Roster, seat: Seat) => {
    state.room = room;
    state.seat = seat;
    if (document.activeElement !== nickname)
      nickname.value = room.players[seat].name;
    refresh();
  });
  socket.on('game:state', (s: Stats) => {
    const starting = state.stats.phase !== 'playing' && s.phase === 'playing';
    if (s.phase !== 'playing' || starting) state.editing = false;
    if (s.reloading && !state.stats.reloading)
      navigator.vibrate?.([32, 50, 32]);
    else if (s.ammo === 0 && state.stats.ammo > 0)
      navigator.vibrate?.([55, 40, 55]);
    if (
      s.phase === 'finished' &&
      state.stats.phase !== 'finished' &&
      s.winner === state.seat
    )
      navigator.vibrate?.([80, 60, 80, 60, 180]);
    if (s.phase === 'playing' && s.hits > state.stats.hits)
      navigator.vibrate?.(75);
    state.stats = s;
    refresh();
    if (starting) window.scrollTo({ top: 0, behavior: 'instant' });
  });
  $('join').onclick = () => join($<HTMLInputElement>('joinCode').value.trim());
  if (/^\d{6}$/.test(room)) {
    activeCode = room;
    socket.connect();
  }
  function sendAim(now = performance.now()) {
    if (state.joined && state.calibrated && now - lastSend >= 30) {
      lastSend = now;
      socket.volatile.emit('player:aim', state.point);
    }
  }

  bindCalibration(state, socket, refresh, emitReady, sendAim);
  bindControls(state, socket, refresh, sendAim);
  refresh();
}

function controllerToken() {
  // Some mobile browsers deny session storage. Keep the same token on socket retries.
  try {
    const previous = sessionStorage.getItem('duck-token');
    if (previous) return previous;
  } catch {}
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
  try {
    sessionStorage.setItem('duck-token', token);
  } catch {}
  return token;
}
