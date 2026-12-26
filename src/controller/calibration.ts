import { updatePad } from './view';
import type { Socket } from 'socket.io-client';
import { $ } from '../ui';
import { CENTER } from '../shared';
import { MotionAim, shakeMagnitude } from '../motion';
import type { RemoteState } from './state';
export function bindCalibration(
  state: RemoteState,
  socket: Socket,
  refresh: () => void,
  emitReady: () => void,
  sendAim: (now?: number) => void,
) {
  let lastShake = 0,
    permissionRequest = 0,
    sampleTimeout = 0;
  function detachSensors() {
    clearTimeout(sampleTimeout);
    window.removeEventListener('deviceorientation', orientation);
    window.removeEventListener('devicemotion', onMotion);
  }
  const motion = new MotionAim();
  function angle() {
    return (
      screen.orientation?.angle ??
      Number((window as unknown as { orientation?: number }).orientation || 0)
    );
  }
  function orientation(e: DeviceOrientationEvent) {
    if (
      state.mode !== 'sensor' ||
      e.alpha === null ||
      e.beta === null ||
      e.gamma === null ||
      ![e.alpha, e.beta, e.gamma].every(Number.isFinite)
    )
      return;
    const now = performance.now();
    const first = !state.lastSample || now - state.lastSample > 1000;
    state.lastSample = now;
    state.point = motion.update(
      { alpha: e.alpha, beta: e.beta, gamma: e.gamma },
      angle(),
      now,
    );
    if (first) refresh();
    if (first)
      $('sensorStatus').textContent = state.calibrated
        ? 'Sensor aktif.'
        : 'Sensor aktif. Arahkan HP ke tengah TV lalu tekan Kalibrasi bidikan.';
    sendAim(now);
  }
  function onMotion(e: DeviceMotionEvent) {
    if (
      state.editing ||
      state.mode !== 'sensor' ||
      !state.calibrated ||
      !state.joined ||
      !$<HTMLInputElement>('shake').checked ||
      state.stats.phase !== 'playing'
    )
      return;
    const now = performance.now();
    if (shakeMagnitude(e.acceleration) > 17 && now - lastShake > 1200) {
      lastShake = now;
      socket.emit('player:reload');
    }
  }
  $('sensor').onclick = async () => {
    if (!window.isSecureContext) {
      $('sensorStatus').textContent =
        'Sensor membutuhkan HTTPS tepercaya. Gunakan touchpad atau perbaiki HTTPS.';
      return;
    }
    if (!('DeviceOrientationEvent' in window)) {
      $('sensorStatus').textContent =
        'Sensor orientasi tidak tersedia. Gunakan touchpad.';
      return;
    }
    const request = ++permissionRequest;
    try {
      const orientationAPI = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<string>;
      };
      const motionAPI = window.DeviceMotionEvent as unknown as
        { requestPermission?: () => Promise<string> } | undefined;
      // Invoke both in the same user activation, before awaiting either.
      const requests = [
        orientationAPI.requestPermission?.() || Promise.resolve('granted'),
        motionAPI?.requestPermission?.() || Promise.resolve('granted'),
      ];
      const [o, m] = await Promise.allSettled(requests);
      if (request !== permissionRequest) return;
      if (o.status !== 'fulfilled' || o.value !== 'granted')
        throw Error('Izin orientasi ditolak');
      detachSensors();
      state.mode = 'sensor';
      state.calibrated = false;
      state.sensorOn = true;
      motion.invalidate();
      state.lastSample = 0;
      $('sensorStatus').textContent = 'Menunggu data sensor…';
      emitReady();
      window.addEventListener('deviceorientation', orientation);
      $<HTMLInputElement>('shake').disabled = false;
      if (m.status === 'fulfilled' && m.value === 'granted')
        window.addEventListener('devicemotion', onMotion);
      else {
        $<HTMLInputElement>('shake').checked = false;
        $<HTMLInputElement>('shake').disabled = true;
      }
      sampleTimeout = window.setTimeout(() => {
        if (state.mode === 'sensor' && !state.lastSample)
          $('sensorStatus').textContent =
            'Tidak ada data sensor. Periksa izin browser atau gunakan touchpad.';
      }, 2000);
    } catch {
      if (request !== permissionRequest) return;
      $('sensorStatus').textContent =
        'Izin sensor tidak diberikan. Coba lagi atau gunakan touchpad.';
    }
  };
  $('recenter').onclick = () => {
    if (
      state.mode === 'sensor' &&
      (!state.lastSample ||
        performance.now() - state.lastSample > 1500 ||
        !motion.recenter())
    ) {
      $('sensorStatus').textContent = 'Belum ada data sensor yang valid.';
      return;
    }
    state.point = { ...CENTER };
    state.editing = false;
    state.calibrated = true;
    navigator.vibrate?.(40);
    $('sensorStatus').textContent =
      state.mode === 'sensor' ? 'Bidikan sudah di tengah.' : 'Touchpad aktif.';

    updatePad(state);
    emitReady();
    sendAim();
  };
  $('touchMode').onclick = () => {
    permissionRequest++;
    detachSensors();
    state.mode = 'touch';
    state.sensorOn = false;
    motion.invalidate();
    state.point = { ...CENTER };
    state.editing = false;
    state.calibrated = true;
    navigator.vibrate?.(40);
    $('touchpad').classList.remove('hidden');
    $('sensorStatus').textContent =
      'Touchpad aktif. Geser jari pada kotak bidikan.';
    updatePad(state);
    emitReady();
    sendAim();
  };
  $<HTMLInputElement>('sensitivity').oninput = (e) => {
    motion.sensitivity = Number((e.target as HTMLInputElement).value);
    $('sensitivityLabel').textContent = motion.sensitivity.toFixed(1) + '×';
  };
  function invalidate() {
    if (state.mode === 'sensor') {
      motion.invalidate();
      state.lastSample = 0;
      state.calibrated = false;
      $('sensorStatus').textContent =
        'Orientasi layar berubah. Bidik tengah TV lalu Kalibrasi bidikan.';
      emitReady();
    }
  }
  screen.orientation?.addEventListener('change', invalidate);
  window.addEventListener('orientationchange', invalidate);
  // Keep a stale orientation from being considered ready after sensor suspension.
  setInterval(() => {
    if (
      state.mode === 'sensor' &&
      state.calibrated &&
      performance.now() - state.lastSample > 1500
    ) {
      state.lastSample = 0;
      state.calibrated = false;
      $('sensorStatus').textContent =
        'Data sensor berhenti. Aktifkan kembali dan Kalibrasi bidikan.';
      emitReady();
    }
    if (state.mode === 'touch') sendAim();
  }, 500);
}
