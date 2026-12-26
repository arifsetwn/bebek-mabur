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
  let day = 0,
    streak = 0;
  let counting = false;
  let stats = initialStats(),
    ready = false,
    connected = false,
    mode: 'mouse' | 'phone' = 'mouse';
  let endAt = 0,
    reloadAt = 0,
    lastFire = 0,
    lastFrame = performance.now(),
    renderedSecond = -1,
    roundWave = 1;
  function sendState() {
    if (socket.connected)
      socket.emit(
        'game:state',
        counting
          ? { ...initialStats(), phase: 'countdown' }
          : mode === 'mouse' && stats.phase === 'playing'
            ? { ...initialStats(), phase: 'mouse' }
            : stats,
      );
  }
  function draw() {
    drawHud(stats, roundWave, mode);
  }
  function start(selected: 'mouse' | 'phone') {
    if (
      counting ||
      stats.phase === 'playing' ||
      (selected === 'phone' && !ready)
    )
      return;
    audio.unlock();
    counting = true;
    sound.open = false;
    sendState();
    app.classList.add('running');
    $('lobby').classList.add('hidden');
    $('result').classList.add('hidden');
    let count = 3;
    function step() {
      if (count > 0) {
        toast(String(count--));
        audio.tick();
        window.setTimeout(step, 1000);
        return;
      }
      counting = false;
      if (selected === 'phone' && !ready) {
        app.classList.remove('running');
        $('lobby').classList.remove('hidden');
        stats = initialStats();
        sendState();
        return;
      }
      audio.ready();
      audio.setWave(1);
      mode = selected;
      stats = { ...initialStats(), phase: 'playing' };
      endAt = performance.now() + ROUND_SECONDS * 1000;
      reloadAt = 0;
      lastFire = 0;
      streak = 0;
      roundWave = 1;
      renderedSecond = -1;
      lake.clear();
      setAim(CENTER);
      $('lobby').classList.add('hidden');
      $('result').classList.add('hidden');
      $('hud').classList.remove('hidden');
      $('gameFooter').classList.remove('hidden');
      $('cross').classList.add('active');
      $('world').classList.toggle('mouse-mode', selected === 'mouse');
      draw();
      sendState();
    }
    step();
  }
  function finish() {
    if (stats.phase !== 'playing') return;
    audio.end();
    app.classList.remove('running');
    stats.phase = 'finished';
    stats.reloading = false;
    lake.clear();
    showResults(stats);
    sendState();
  }
  function reload() {
    if (stats.phase !== 'playing' || stats.reloading || stats.ammo === CAPACITY)
      return;
    stats.reloading = true;
    reloadAt = performance.now() + 850;
    draw();
    sendState();
    audio.reload();
    toast('ISI ULANG');
  }
  function fire(p: Point) {
    const now = performance.now();
    if (
      stats.phase !== 'playing' ||
      now >= endAt ||
      stats.reloading ||
      now - lastFire < 150
    )
      return;
    if (!stats.ammo) {
      audio.empty();
      toast('AMUNISI HABIS');
      return;
    }
    lastFire = now;
    setAim(p);
    stats.ammo--;
    stats.shots++;
    audio.shot();
    if (!stats.ammo) setTimeout(audio.empty, 160);
    const points = lake.shoot(p);
    environment.impact(p, points);
    streak = points ? streak + 1 : 0;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      $('cross').animate([{ scale: '1.32' }, { scale: '1' }], {
        duration: 140,
      });
    if (points) {
      stats.hits++;
      stats.score += points;
      audio.hit(points);
      const pop = document.createElement('b');
      pop.className = 'points';
      pop.textContent =
        '+' + points + (streak > 1 ? ' · ' + streak + ' beruntun' : '');
      pop.style.left = p.x * 100 + '%';
      pop.style.top = p.y * 100 + '%';
      app.append(pop);
      setTimeout(() => pop.remove(), 850);
      $('cross').classList.add('hit');
      setTimeout(() => $('cross').classList.remove('hit'), 180);
    }
    $('flash').animate([{ opacity: 0.28 }, { opacity: 0 }], { duration: 110 });
    draw();
    sendState();
  }
  function loop(now: number) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (stats.phase === 'playing') {
      stats.remaining = Math.max(0, Math.ceil((endAt - now) / 1000));
      roundWave = Math.min(
        5,
        1 + Math.floor((ROUND_SECONDS - stats.remaining) / 24),
      );
      if (stats.remaining === 0) finish();
      else {
        if (stats.reloading && now >= reloadAt) {
          stats.ammo = CAPACITY;
          stats.reloading = false;
          draw();
          sendState();
        }
        if (renderedSecond !== stats.remaining) {
          audio.setWave(roundWave);
          if (stats.remaining <= 10) audio.tick();
          renderedSecond = stats.remaining;
          draw();
          sendState();
        }
      }
    }
    if (stats.phase === 'playing')
      day = clamp(1 - (endAt - now) / (ROUND_SECONDS * 1000));
    else if (stats.phase === 'lobby' || counting)
      day = Math.max(0, day - dt * 0.55);
    environment.draw(now, day);
    lake.update(dt, stats.phase === 'playing', roundWave);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  $('mouse').onclick = () => start('mouse');
  $('start').onclick = () => start('phone');
  $('end').onclick = finish;
  $('again').onclick = () =>
    start(mode === 'phone' && ready ? 'phone' : 'mouse');
  $('back').onclick = () => {
    stats = initialStats();
    $('result').classList.add('hidden');
    $('lobby').classList.remove('hidden');
    sendState();
  };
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
    if (mode === 'mouse' && stats.phase === 'playing') setAim(pointer(e));
  });
  world.addEventListener('pointerdown', (e) => {
    if (mode === 'mouse' && stats.phase === 'playing' && e.button === 0)
      fire(pointer(e));
  });
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'r' && mode === 'mouse') reload();
  });
  function status() {
    const statusEl = $('connection');
    statusEl.innerHTML =
      '<i></i> ' +
      (ready
        ? 'HP siap'
        : connected
          ? 'HP terhubung · kalibrasi'
          : 'Menunggu HP');
    statusEl.classList.toggle('online', ready);
    $<HTMLButtonElement>('start').disabled = !ready;
    $('roomStatus').textContent = ready
      ? 'HP siap. Mulai dari HP atau layar ini.'
      : connected
        ? 'Aktifkan sensor lalu kalibrasi atau pilih touchpad.'
        : 'Scan QR dengan kamera HP.';
  }
  const pairing = createPairing();
  socket.on('connect', () => {
    socket.emit('room:create', (res: { ok: boolean; code: string }) => {
      if (res.ok) {
        pairing.open(res.code);
        sendState();
      }
    });
  });
  socket.on('disconnect', () => {
    ready = false;
    connected = false;
    status();
    pairing.disconnect();
    if (mode === 'phone' && stats.phase === 'playing') toast('HP TERPUTUS');
  });
  socket.on(
    'player:connection',
    (p: { connected: boolean; ready: boolean }) => {
      if (p.ready && !ready) audio.ready();
      connected = p.connected;
      ready = p.ready;
      status();
      if (stats.phase === 'playing' && mode === 'phone' && !ready)
        toast('KALIBRASI ULANG HP');
    },
  );
  socket.on('player:start', () => start('phone'));
  socket.on('player:aim', (p: Point) => {
    if (stats.phase === 'playing' && mode === 'phone' && ready) setAim(p);
  });
  socket.on('player:fire', (p: Point) => {
    if (mode === 'phone' && ready) fire(p);
  });
  socket.on('player:reload', () => {
    if (mode === 'phone' && ready) reload();
  });
  socket.connect();
  status();
  draw();
}
