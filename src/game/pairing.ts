import QRCode from 'qrcode';
import { $ } from '../ui';
export function createPairing() {
  let revision = 0,
    code = '';
  function clearQR(message: string) {
    const img = $<HTMLImageElement>('qr');
    img.hidden = true;
    img.removeAttribute('src');
    $('controllerLink').removeAttribute('href');
    $('qrLoading').hidden = false;
    $('qrLoading').textContent = message;
  }
  async function updateQR() {
    if (!code) return;
    const request = ++revision;
    try {
      const base = new URL(origin.value);
      if (!['http:', 'https:'].includes(base.protocol)) throw Error();
      const url = new URL('/controller', base.origin);
      url.searchParams.set('room', code);
      const img = $<HTMLImageElement>('qr');
      const src = await QRCode.toDataURL(url.toString(), {
        width: 200,
        margin: 2,
        color: { dark: '#14251f', light: '#ffffff' },
      });
      if (request !== revision) return;
      img.src = src;
      img.hidden = false;
      $('qrLoading').hidden = true;
      const link = $<HTMLAnchorElement>('controllerLink');
      link.href = url.toString();
      $('networkHint').textContent =
        base.protocol === 'https:'
          ? 'Buka tautan di HP dan izinkan akses sensor gerak.'
          : 'HTTP hanya untuk mouse/touchpad; sensor HP mungkin diblokir.';
    } catch {
      if (request !== revision) return;
      clearQR('Periksa alamat game');
      $('networkHint').textContent =
        'Masukkan URL yang valid, misalnya https://192.168.1.2:8443.';
    }
  }
  $('qrUpdate').onclick = () => void updateQR();
  const origin = $<HTMLInputElement>('origin');
  origin.value = location.origin;
  let manual = false;
  origin.addEventListener('input', () => {
    manual = true;
  });
  fetch('/api/network')
    .then((r) => r.json())
    .then((data) => {
      if (manual) return;
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(
        location.hostname,
      );
      origin.value =
        data.publicOrigin ||
        (local && data.addresses.length
          ? location.protocol + '//' + data.addresses[0] + ':' + data.port
          : location.origin);
      void updateQR();
    })
    .catch(() => {
      if (manual) return;
      origin.value = location.origin;
      void updateQR();
    });
  return {
    open(room: string) {
      code = room;
      $('roomCode').textContent = room;
      void updateQR();
    },
    disconnect() {
      revision++;
      code = '';
      clearQR('Menunggu koneksi…');
      $('roomCode').textContent = '------';
      $('networkHint').textContent =
        'Server terputus. Menunggu penyambungan ulang…';
    },
  };
}
