# Laporan pengujian Bebek Mabur! v0.1

Tanggal: 26 Desember 2026. Lingkungan: Node.js v24.24.0, TypeScript/Vite, Chromium headless dengan WebGL software rendering. Tes menggunakan server HTTPS lokal dengan sertifikat sementara.

| Pengujian | Hasil |
|---|---|
| TypeScript typecheck + Vite production build | Lulus |
| Kalibrasi dan wrapping sudut alpha | Lulus |
| Pemetaan yaw/pitch dan sensitivitas | Lulus |
| Koreksi sumbu rotasi layar | Lulus |
| Recenter dan invalidasi sensor | Lulus |
| Smoothing, validasi koordinat, utilitas dan magnitudo akselerasi | Lulus |
| Raycasting: hit, miss, skor dan pencegahan hit dua kali | Lulus |
| HTTPS Socket.IO: room, pairing, ready, aim, fire, reload, state dan disconnect | Lulus |
| Playwright E2E: QR, pairing, izin sensor disimulasikan, recenter, event orientasi sintetis, crosshair, FIRE, reload, touchpad, hasil, mouse | Lulus, tanpa page error |
| Pemeriksaan visual: lobby, game display, controller portrait | Diperiksa pada screenshot dari test browser |

## Batas pengujian

- Belum diuji langsung pada smartphone fisik, perangkat iOS, jaringan Wi-Fi sungguhan, TV, atau gamepad fisik.
- Sensor pada E2E disimulasikan; izin browser dimock untuk pengujian, tidak memverifikasi proses permission pada perangkat nyata.
- Pengujian unit dan integrasi memverifikasi logika, bukan akurasi fisik atau latency.
- Runtime server pada mesin tes tidak dapat menginventarisasi IP LAN secara otomatis; fallback alamat manual tersedia dan server HTTPS tetap dapat diuji via loopback.
- Unduhan Chromium Playwright standar diblokir oleh jaringan lingkungan tes. Browser Chromium headless alternatif digunakan via CHROMIUM_PATH. Ini bukan dependensi runtime proyek; gunakan browser Playwright standar atau Chromium valid sendiri.
- Proyek belum dihosting ke internet. Ikuti README.md untuk menjalankannya melalui LAN dan memastikan sertifikat dipercaya HP.
