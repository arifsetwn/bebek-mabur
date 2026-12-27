import { seats, winner, type Seat, type Roster, type Phase } from '../shared';
import { mountDuel, initialRoster, lobby, drawDuel, results } from './duel';
import { weather } from '../environment/weather';
import type { Socket } from 'socket.io-client';
import { createPairing } from './pairing';
import { soundtrack } from '../audio/audioManager';
import { MerapiScene } from '../scene';
import {
  CAPACITY,
  CENTER,
  clamp,
  initialStats,
  ROUND_SECONDS,
  type Point,
} from '../shared';
import { app, $ } from '../ui';
import { drawHud, setAim, toast } from './hud';
import { showResults } from './results';
import { renderHost } from './view';
export async function host(socket: Socket) {
  renderHost();
  mountDuel();
  const audio = soundtrack();
  const sound = $<HTMLDetailsElement>('sound');
  document.addEventListener('pointerdown', (e) => {
    const guide = $<HTMLDetailsElement>('guideBook');
    if (!guide.contains(e.target as Node)) guide.open = false;
    if (!sound.contains(e.target as Node)) sound.open = false;
  });
  let lake: MerapiScene;
  try {
    const atlas = new Image();
    atlas.src = new URL('../art/ducks.webp', import.meta.url).href;
    await atlas.decode();
    lake = new MerapiScene($('world'), atlas);
  } catch (e) {
    $('lobby').innerHTML =
      '<div class="error">Gagal memuat arena. Periksa koneksi dan dukungan WebGL, lalu muat ulang.</div>';

    console.error(e);
    return;
  }
  const environment = weather($('world'));
  lake.onSpawn = audio.duck;
  lake.onSpark = environment.spark;

  let room = initialRoster(),
    phase: Phase = 'lobby',
    mode: 'phone' | 'mouse' = 'mouse';
  let practice: Seat | null = null;
  let day = 0,
    endAt = 0,
    pausedAt = 0,
    lastFrame = performance.now(),
    roundWave = 1,
    countdown = 0;
  const wins = [0, 0];
  const fresh = () => ({
    stats: initialStats(),
    lastFire: 0,
    reloadAt: 0,
    streak: 0,
  });
  let players = [fresh(), fresh()];
  const dual = () => room.duel && practice === null;
  const active = (i: Seat) => dual() || i === (practice ?? 0);
  const ready = () => seats.every((i) => !active(i) || room.players[i].ready);
  function sendState() {
    if (!socket.connected) return;
    const snapshots = seats.map((i) => ({
      ...players[i].stats,
      phase:
        phase === 'playing' && (mode === 'mouse' || !active(i))
          ? 'mouse'
          : phase,
    }));
    socket.emit('game:state', snapshots[0], snapshots[1]);
  }
  function draw() {
    if (dual())
      drawDuel(
        room,
        players.map((p) => p.stats),
        roundWave,
      );
    else drawHud(players[practice ?? 0].stats, roundWave, mode);
  }
  function status() {
    const canStart = ready();
    $('connection').textContent = room.duel
      ? room.players.filter((p) => p.ready).length + '/2 siap'
      : canStart
        ? 'HP siap'
        : room.players[0].connected
          ? 'HP terhubung · kalibrasi'
          : 'Menunggu HP';
    $('connection').classList.toggle('online', canStart);
    $<HTMLButtonElement>('start').disabled = !canStart;
    $<HTMLButtonElement>('again').disabled = room.duel && !canStart;
    $('roomStatus').textContent = canStart
      ? 'Mulai dari HP atau layar ini.'
      : room.duel
        ? 'Pindai QR yang sama dengan kedua HP.'
        : room.players[0].connected
          ? 'Kalibrasi atau pilih touchpad.'
          : 'Pindai QR dengan kamera HP.';
    lobby(room);
  }
  function visibility(show: boolean) {
    $('board').hidden = !show || !dual();
    for (const id of ['hud', 'gameFooter'])
      $(id).classList.toggle('hidden', !show || dual());
    $('cross').classList.toggle('active', show);
    $('cross2').classList.toggle('active', show && dual());
    $('world').classList.toggle('mouse-mode', show && mode === 'mouse');
    app.classList.toggle('dueling', show && dual());
  }
  function back() {
    clearTimeout(countdown);
    audio.setWave(0);
    practice = null;
    pausedAt = 0;
    phase = 'lobby';
    players = [fresh(), fresh()];
    app.classList.remove('running');
    visibility(false);
    lake.clear();
    $('result').classList.add('hidden');
    $('pause').hidden = true;
    $('lobby').classList.remove('hidden');
    status();
    sendState();
  }
  function start(selected: 'mouse' | 'phone', resume = false) {
    if (resume ? phase !== 'paused' : !['lobby', 'finished'].includes(phase))
      return;
    if (
      (selected === 'phone' && !ready()) ||
      (selected === 'mouse' && room.duel)
    )
      return;
    if (!resume) pausedAt = 0;
    audio.unlock();
    sound.open = false;
    mode = selected;
    phase = 'countdown';
    $('pause').hidden = true;
    app.classList.add('running');
    $('lobby').classList.add('hidden');
    $('result').classList.add('hidden');
    sendState();
    let n = 3;
    function step() {
      if (n > 0) {
        toast(String(n--));
        audio.tick();
        countdown = window.setTimeout(step, 1000);
        return;
      }
      if (mode === 'phone' && !ready()) {
        if (resume) {
          phase = 'paused';
          $('pause').hidden = false;
          sendState();
        } else back();
        return;
      }
      const now = performance.now();
      if (resume) {
        const elapsed = now - pausedAt;
        pausedAt = 0;
        endAt += elapsed;
        for (const p of players) if (p.stats.reloading) p.reloadAt += elapsed;
      } else {
        players = [fresh(), fresh()];
        endAt = now + ROUND_SECONDS * 1000;
        roundWave = 1;
        lake.clear();
      }
      audio.ready();
      audio.setWave(roundWave);
      phase = 'playing';
      setAim(CENTER);
      setAim(CENTER, 1);
      visibility(true);
      draw();
      sendState();
    }
    step();
  }
  function finish() {
    if (phase !== 'playing' && phase !== 'paused') return;
    if (practice !== null) {
      back();
      return;
    }
    audio.end();
    app.classList.remove('running');
    phase = 'finished';
    $('pause').hidden = true;
    visibility(false);
    lake.clear();
    for (const p of players) p.stats.reloading = false;
    showResults(players[0].stats);
    $('podium').hidden = !dual();
    if (dual()) {
      const scores = players.map((p) => p.stats);
      const win = winner(scores[0], scores[1]);
      if (win !== null) wins[win]++;
      scores.forEach((s) => (s.winner = win));
      results(room, scores, win, wins);
    }
    status();
    sendState();
  }
  function reload(i: Seat = 0) {
    const player = players[i],
      stats = player.stats;
    if (
      !active(i) ||
      phase !== 'playing' ||
      stats.reloading ||
      stats.ammo === CAPACITY
    )
      return;
    stats.reloading = true;
    player.reloadAt = performance.now() + 850;
    draw();
    sendState();
    audio.reload();
  }
  function fire(p: Point, i: Seat = 0) {
    if (!active(i)) return;
    const player = players[i],
      stats = player.stats;
    const index = dual() ? i : 0,
      cross = $(index ? 'cross2' : 'cross');
    const now = performance.now();
    if (
      phase !== 'playing' ||
      now >= endAt ||
      stats.reloading ||
      now - player.lastFire < 150
    )
      return;
    if (!stats.ammo) {
      audio.empty();
      return;
    }
    player.lastFire = now;
    setAim(p, index);
    stats.ammo--;
    stats.shots++;
    audio.shot(i === 1);
    if (!stats.ammo) setTimeout(audio.empty, 160);
    const points = lake.shoot(p);
    environment.impact(p, points);
    player.streak = points ? player.streak + 1 : 0;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      cross.animate([{ scale: '1.32' }, { scale: '1' }], {
        duration: 140,
      });
    if (points) {
      stats.hits++;
      if (points === 1000) stats.gold = (stats.gold ?? 0) + 1;
      stats.score += points;
      audio.hit(points);
      const pop = document.createElement('b');
      pop.className = 'points';
      if (dual()) pop.style.color = i ? '#ff958d' : '#55edff';
      pop.textContent =
        '+' +
        points +
        (player.streak > 1 ? ' · ' + player.streak + ' beruntun' : '');
      pop.style.left = p.x * 100 + '%';
      pop.style.top = p.y * 100 + '%';
      app.append(pop);
      setTimeout(() => pop.remove(), 850);
      cross.classList.add('hit');
      setTimeout(() => cross.classList.remove('hit'), 180);
    }
    $('flash').animate([{ opacity: 0.28 }, { opacity: 0 }], { duration: 110 });
    draw();
    sendState();
  }

  function loop(now: number) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (phase === 'paused') {
      const left = Math.max(0, Math.ceil(20 - (now - pausedAt) / 1000));
      const who = room.players
        .map((p, i) => (p.ready ? '' : 'P' + (i + 1)))
        .filter(Boolean)
        .join(' & ');
      $('waiting').textContent =
        who +
        ' perlu terhubung dan siap kembali.' +
        (left ? ' ' + left + ' detik' : '');
      $('practice').hidden = left > 0 || !room.players.some((p) => p.ready);
    }
    if (phase === 'playing') {
      const remaining = Math.max(0, Math.ceil((endAt - now) / 1000));
      let changed = players[0].stats.remaining !== remaining;
      roundWave = Math.min(5, 1 + Math.floor((ROUND_SECONDS - remaining) / 24));
      if (changed && remaining) {
        audio.setWave(roundWave);
        if (remaining <= 10) audio.tick();
      }
      for (const player of players) {
        const stats = player.stats;
        stats.remaining = remaining;
        if (stats.reloading && now >= player.reloadAt) {
          stats.ammo = CAPACITY;
          stats.reloading = false;
          changed = true;
        }
      }
      if (!remaining) finish();
      else if (changed) {
        draw();
        sendState();
      }
      day = clamp(1 - (endAt - now) / (ROUND_SECONDS * 1000));
    } else if (phase === 'lobby' || (phase === 'countdown' && !pausedAt))
      day = Math.max(0, day - dt * 0.55);
    environment.draw(now, day);
    lake.update(dt, phase === 'playing', roundWave, dual());
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  $('mouse').onclick = () => start('mouse');
  $('start').onclick = () => start('phone');
  $('end').onclick = $('stopDuel').onclick = $('quit').onclick = finish;
  $('again').onclick = () =>
    start(mode === 'phone' && (ready() || room.duel) ? 'phone' : 'mouse');
  $('back').onclick = back;
  $('practice').onclick = () => {
    if (phase !== 'paused' || performance.now() - pausedAt < 20000) return;
    const survivor = seats.find((i) => room.players[i].ready);
    if (survivor === undefined) return;
    practice = survivor;
    start('phone', true);
  };
  $('solo').onclick = () => socket.emit('room:mode', false);
  $('duel').onclick = () => socket.emit('room:mode', true);
  $('full').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const world = $('world');
  function pointer(e: PointerEvent) {
    const b = world.getBoundingClientRect();
    return {
      x: clamp((e.clientX - b.left) / b.width),
      y: clamp((e.clientY - b.top) / b.height),
    };
  }
  world.addEventListener('pointermove', (e) => {
    if (mode === 'mouse' && phase === 'playing') setAim(pointer(e));
  });
  world.addEventListener('pointerdown', (e) => {
    if (mode === 'mouse' && phase === 'playing' && e.button === 0)
      fire(pointer(e));
  });
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'r' && mode === 'mouse') reload();
  });

  const pairing = createPairing();
  socket.on('connect', () =>
    socket.emit('room:create', (res: { ok: boolean; code: string }) => {
      if (res.ok) {
        pairing.open(res.code);
        if (room.duel) socket.emit('room:mode', true);
        sendState();
      }
    }),
  );
  socket.on('disconnect', () => {
    const duel = room.duel;
    room = initialRoster();
    room.duel = duel;
    if (duel) back();
    pairing.disconnect();
    status();
  });
  socket.on('room:roster', (next: Roster) => {
    const wasReady = ready();
    if (next.duel !== room.duel) {
      wins.fill(0);
      room = next;
      sendState();
    } else room = next;
    status();
    if (!wasReady && ready()) audio.ready();
    if (mode !== 'phone') return;
    if (phase === 'playing' && !ready()) {
      if (!room.duel) {
        toast('KALIBRASI ULANG HP');
        return;
      }
      phase = 'paused';
      audio.setWave(0);
      pausedAt = performance.now();
      visibility(false);
      $('pause').hidden = false;
      sendState();
    } else if (phase === 'paused' && ready()) start('phone', true);
  });
  socket.on('player:start', () => start('phone'));
  socket.on('player:aim', (p: Point, i: Seat) => {
    if (
      phase === 'playing' &&
      mode === 'phone' &&
      active(i) &&
      room.players[i].ready
    )
      setAim(p, dual() ? i : 0);
  });
  socket.on('player:fire', (p: Point, i: Seat) => {
    if (mode === 'phone' && room.players[i].ready) fire(p, i);
  });
  socket.on('player:reload', (i: Seat) => {
    if (mode === 'phone' && room.players[i].ready) reload(i);
  });
  socket.connect();
  status();
  draw();
}
