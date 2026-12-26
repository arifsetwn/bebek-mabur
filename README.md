# Bebek Mabur! v0.3

[Panduan deploy ke Dokploy](DOKPLOY.md)
Prototipe web arcade berburu bebek terbang, dengan arena Sawah Merapi bergaya anime. Laptop/TV menampilkan game; smartphone menjadi motion controller menggunakan orientasi perangkat (sensor fusion bawaan browser/OS) dan akselerometer untuk gesture reload opsional. Tidak menggunakan aset dari game komersial.

## Fitur
- Pilih **Pengaturan** pada HP untuk mengatur sensitivitas, tangan kiri dan isi ulang dengan gerakan. Saat bermain, pengaturan menyembunyikan tombol tembak. Waktu ronde tetap berjalan.
- Hitung mundur tiga detik mendahului ronde. Di laptop, klik **Audio** untuk memulai musik sebelum bermain atau mengatur volume musik, suasana dan efek. Pilihan volume serta mode senyap tersimpan di browser.
- Suara dibuat langsung oleh Web Audio API pada layar utama. HP menggunakan getaran jika didukung.
- Latar ilustrasi 2D dan karakter dengan empat pose terbang per jenis. Three.js mengatur kedalaman dan lintasan. Tembakan pada bagian transparan gambar tidak dihitung.
- Empat tipe bebek: biasa (100), cepat (250), liar (500), emas (1.000).
- Tiga pola terbang (mendatar, sinusoidal, variasi zig-zag halus); lima gelombang setiap 24 detik; jenis, kecepatan, frekuensi spawn bervariasi.
- Ronde 120 detik, enam peluru virtual, reload 850 ms, hit detection menggunakan Three.js Raycaster, skor dan akurasi.
- Pairing QR/kode enam digit, satu smartphone per room, status koneksi dan kesiapan.
- Controller: TEMBAK, Isi ulang, Kalibrasi bidikan, sensitivitas 0,5–2×, smoothing berbasis waktu, kompensasi rotasi layar, touchpad cadangan.
- Mode mouse (klik = tembak, R = reload) tanpa smartphone.
- Layout responsif, fullscreen game, feedback visual dan getaran HP jika tersedia.

## Prasyarat
- Node.js 22.12+ (disarankan 24 LTS), npm.
- Laptop dan smartphone dengan browser modern (WebGL 2 untuk host; DeviceOrientation API untuk motion controller).
- Untuk mode motion melalui jaringan lokal, HTTPS dengan sertifikat tepercaya oleh laptop **dan** HP.
- Laptop dan HP di Wi-Fi/LAN yang sama, tidak menggunakan jaringan tamu yang mengisolasi antarklien. TV bisa dihubungkan ke laptop melalui HDMI.
- mkcert untuk sertifikat pengembangan HTTPS; OpenSSL untuk menjalankan suite tes otomatis (bukan untuk bermain).

## 1. Instalasi
Ekstrak ZIP, buka terminal di folder yang berisi package.json.

```sh
npm ci
npm run build
```

### Coba cepat tanpa HP

```sh
npm start -- --http
```

Buka **http://localhost:8443**, pilih **Coba dengan mouse**. Gerakkan mouse, klik untuk menembak, tekan R untuk reload. HTTP ini untuk uji lokal; HP bisa mencoba touchpad bila koneksi jaringan berfungsi, tetapi jangan mengandalkan sensor pada HTTP. Jangan gunakan HTTP pada jaringan publik.

## 2. Menyiapkan HTTPS LAN (untuk smartphone)
1. Temukan IP LAN laptop. Windows: `ipconfig`; macOS: Settings → Network → Wi-Fi → Details; Linux: `ip addr` atau `hostname -I`. Contoh di bawah menggunakan **192.168.1.50**, ganti dengan IP sebenarnya.
2. Instal mkcert dari distribusi atau package manager yang sesuai. Contoh macOS (Homebrew): `brew install mkcert`; Windows (jika menggunakan Chocolatey): `choco install mkcert`. Linux: paket mkcert dari distribusi yang mendukungnya, atau binary rilis resmi mkcert.
3. Di folder proyek jalankan:

```sh
mkcert -install
mkcert -key-file certs/key.pem -cert-file certs/cert.pem localhost 127.0.0.1 192.168.1.50
mkcert -CAROOT
```

Folder certs sudah tersedia. Perintah terakhir menunjukkan lokasi CA lokal. Sertifikat IP harus dibuat ulang bila alamat LAN berubah. Jangan memindahkan atau membagikan **rootCA-key.pem** atau **key.pem**. ZIP ini tidak berisi kunci privat.

4. Agar HP percaya pada HTTPS, pindahkan **hanya rootCA.pem** dari folder CA tadi ke HP via kanal pribadi aman. Instal CA sebagai sertifikat pengguna pengembangan:
   - Android: pengaturan keamanan/privasi → pengaturan kredensial atau enkripsi → instal sertifikat CA (nama menu berbeda antarversi/vendor). Sebagian perangkat meminta ekstensi .crt; dapat menyalin file rootCA.pem menjadi rootCA.crt (tetap isi yang sama). Gunakan Chrome atau browser yang mempercayai CA pengguna.
   - iOS/iPadOS: instal profil CA yang sesuai dari Files/settings, lalu Settings → General → About → Certificate Trust Settings; aktifkan full trust untuk CA pengembangan tersebut.
   - Jika kebijakan perangkat melarang CA pengguna atau browser masih memperingatkan sertifikat, gunakan domain HTTPS dengan sertifikat dari CA publik melalui reverse proxy/tunnel yang dikelola sendiri. Jangan melewati peringatan sertifikat atau menonaktifkan validasi browser.
   - CA lokal hanya untuk pengembangan pada perangkat milik sendiri. Lepaskan kepercayaan CA dari HP/laptop setelah tidak digunakan.

5. Jalankan server HTTPS:

```sh
npm start
```

Server mendengarkan semua antarmuka pada port 8443. Izinkan port tersebut hanya pada jaringan privat jika firewall memblokir. Buka **https://192.168.1.50:8443** (ganti IP) pada laptop dan cek alamat yang sama pada browser HP. Keduanya seharusnya tidak menampilkan peringatan sertifikat.

6. Di lobby, alamat controller akan mengikuti host yang dibuka (atau mencoba IP LAN jika host dibuka di localhost). Jika salah, buka **Hubungkan secara manual**, lalu isi **Alamat game untuk HP** dengan URL HTTPS yang bisa diakses HP, kemudian tekan QR. Jangan gunakan localhost pada URL HP: itu menunjuk ke HP sendiri.

### Opsi konfigurasi
Variabel lingkungan: PORT (default 8443), TLS_KEY (default certs/key.pem), TLS_CERT (default certs/cert.pem), PUBLIC_ORIGIN (mis. https://game.example.org jika reverse proxy sudah diatur). Untuk reverse proxy dengan terminasi TLS yang dipercaya publik, jalankan backend `npm start -- --http` di jaringan privat; proxy harus meneruskan /controller, /api/network, /socket.io dan WebSocket upgrade. Batasi akses backend HTTP langsung. Game ini tidak menyertakan konfigurasi hosting publik.

## 3. Cara bermain dengan HP
1. Buka game pada laptop dan hubungkan monitor/TV (fullscreen opsional).
2. Scan QR lobby dengan kamera HP atau buka URL controller serta masukkan kode enam digit.
3. Tekan **Aktifkan sensor**, izinkan akses jika diminta. Tekan **Kalibrasi bidikan** setelah ada keterangan sensor aktif. Pegang HP dalam posisi nyaman dengan sisi belakang menghadap TV dan arahkan ke tengah layar. Boleh portrait atau landscape; jika rotasi layar berubah, recenter lagi.
4. Pastikan layar host menampilkan *HP siap*, kemudian tekan **Mulai permainan** di HP atau **Mulai dengan HP** di layar utama. Jika suara belum aktif saat mulai dari HP, klik **Audio** di layar utama.
5. Gerakkan HP mengikuti bebek; tekan TEMBAK. Tembakan memakai koordinat bidikan saat tombol ditekan. Isi amunisi dengan Isi ulang; opsional centang “Goyang untuk isi ulang” (akselerasi linear dengan threshold 17 m/s², cooldown 1,2 s), jika browser menyediakan data. Jangan mengayunkan HP kuat; tombol reload lebih andal.
6. Atur sensitivitas jika jangkauan terlalu sempit atau lebar. Saat bidikan bergeser, tahan **Tahan untuk bidik ulang** selama 650 milidetik.
7. Setelah waktu habis atau host mengakhiri ronde, tampil skor, jumlah tembakan, hit dan akurasi. Main lagi atau kembali ke lobby.
8. Bila sensor tidak tersedia, pilih touchpad pada HP: ketuk/geser posisi relatif layar dan gunakan tombol TEMBAK.

## 4. Arsitektur / source code
```text
bebek-mabur/
  index.html
  package.json
  package-lock.json
  tsconfig.json
  vite.config.ts
  server/index.ts          # HTTP(S), Express, Socket.IO, room lifecycle
  src/main.ts              # pemilihan layar dan koneksi Socket.IO
  src/ui.ts                # elemen bersama
  src/game/                # host, HUD, hasil dan QR
  src/controller/          # koneksi HP, status, kalibrasi dan tombol
  src/audio/               # Web Audio, musik dan efek
  src/scene.ts             # Three.js, animasi bebek dan raycast
  src/art/                 # aset WebP dan motif kawung
  src/motion.ts            # quaternion calibration, mapping, smoothing, shake
  src/shared.ts            # types, score utils, constants, validators
  src/styles/              # gaya dasar, game, remote dan tema
  tests/motion.test.ts     # unit tests
  tests/network.test.ts    # real HTTPS + socket integration test
  tests/e2e.mjs            # Playwright UI workflow + synthetic sensor simulation
  certs/.gitkeep
  dist/                    # build production (included for convenience)
```

Host adalah authority untuk simulasi, waktu, amunisi, dan skor. Node menerbitkan kode room, memverifikasi peran dan koordinat [0,1], membatasi frekuensi aim/fire, dan meneruskan input hanya ke host terkait. Socket.IO memakai transport WebSocket jika tersedia. Data aim dikirim volatile maksimal sekitar 33 Hz; fire membawa snapshot koordinat untuk mengurangi ketergantungan pada paket aim sebelumnya.

Motion: DeviceOrientation menyediakan alpha/beta/gamma (fused orientation, bukan raw gyro); quaternion ZXY disesuaikan dengan orientasi layar, lalu dikalibrasi relatif terhadap arah awal. Vektor arah kamera HP dipetakan menjadi yaw/pitch relatif; ±30° horizontal/±18° vertikal pada sensitivitas 1×. Exponential smoothing time constant 45 ms. DeviceMotion membaca acceleration (tanpa gravitasi) untuk gesture opsional. DeviceOrientation dapat memakai sensor lain sesuai implementasi OS; tidak ada asumsi bahwa browser memberikan data gyro mentah.

## 5. Pengujian
```sh
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```
Tes otomatis membutuhkan OpenSSL. Untuk Playwright di Linux, instal dependensi sistem browser bila diminta (lihat pesan Playwright). Opsional set CHROMIUM_PATH ke executable Chromium/Chrome yang valid. Tes membuat sertifikat sementara (hanya tes menggunakan pelonggaran TLS), tidak memodifikasi CA pengguna. E2E menguji browser desktop dan viewport HP dengan event orientasi sintetis, bukan sensor fisik; screenshot masuk test-results.

Tes browser juga memeriksa pemulihan QR, koneksi ulang WebSocket, data sensor yang terhenti, penyimpanan sesi yang diblokir, serta sinyal musik dan efek suara.

### Checklist uji perangkat nyata
| Uji | Langkah | Hasil yang diharapkan |
|---|---|---|
| HTTPS | Buka alamat IP HTTPS pada HP | Sertifikat valid, halaman controller terbuka |
| Pairing | Scan QR | Status HP terhubung; kode sesuai |
| Izin | Aktifkan sensor | Event orientasi valid diterima |
| Recenter | Bidik tengah lalu tekan | Crosshair kembali ke pusat |
| Arah | Putar HP kiri, kanan, atas, bawah | Crosshair mengikuti arah dengan benar |
| Roll | Putar perangkat antara portrait/landscape | Controller meminta recenter ulang |
| Tembak | Bidik bebek lalu TEMBAK | Raycast hit menambah skor; ammo turun satu |
| Miss | Tembak ruang kosong | Ammo turun, skor tidak berubah |
| Reload | Tekan reload saat ammo < 6 | Ammo kembali ke 6 setelah 850 ms |
| Shake | Aktifkan opsional, gerakkan HP secara wajar | Jika acceleration tersedia dan melewati threshold, reload |
| Sensitivitas | Geser 0,5× ke 2× | Gerak crosshair lebih jauh dengan sudut sama |
| Koneksi | Putus dan sambungkan Wi-Fi pada HP | Status berubah; pairing otomatis kembali bila room masih aktif |
| Ronde | Tunggu 120 detik | Hasil muncul; amunisi dan skor tidak berubah setelah finish |
| Fallback | Gunakan touchpad/mouse | Game tetap bisa dimainkan |
| Stabilitas | Ulangi 5 ronde pada Android/iOS | Catat drift, latency, FPS dan masalah kompatibilitas |

### Troubleshooting
- QR tidak terbuka: cek IP, port, sertifikat, Wi-Fi dan client isolation. Edit URL di lobby.
- Sensor tidak ada: secure context, izin motion/orientation browser, ketersediaan hardware, kebijakan iOS/Android. Coba recenter, touchpad, atau browser lain.
- Bidikan melayang: sensor fusion perangkat tidak menjamin yaw bebas drift; recenter, atur sensitivitas, jangan berpindah posisi selama ronde.
- Room berubah saat host disconnect: refresh halaman HP dan scan QR baru. Satu room hanya menerima satu controller sekaligus.
- Layar gelap atau lambat: aktifkan hardware acceleration, gunakan Chrome/Edge desktop dengan WebGL 2, kurangi ukuran layar. Frame rate nyata bergantung GPU.
- Sertifikat lama setelah IP berubah: buat sertifikat baru dengan SAN IP aktual, restart server.

## Batasan versi 0.1
Ini prototipe, bukan produk arcade produksi. Bidikan berdasarkan orientasi relatif, bukan pengukuran titik fisik pada TV: perpindahan HP dan drift yaw dapat menyebabkan kesalahan. Sensor browser tidak dapat mengoreksi yaw dengan accelerometer saja. Belum ada multiplayer simultan, persistent leaderboard, autentikasi pengguna, atau anti-cheat server-authoritative. Dirancang untuk LAN privat; jangan mempublikasikan tanpa hardening. Akurasi, latensi, FPS, dan kompatibilitas perangkat fisik perlu diuji di lokasi.
