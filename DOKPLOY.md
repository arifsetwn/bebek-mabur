# Bebek Mabur! di Dokploy

1. Buat Application di project Dokploy. Pilih GitHub, repo `arifsetwn/bebek-mabur`, branch `main`, direktori root `/`.
2. Pilih build Dockerfile dengan file `Dockerfile` dan konteks root. Gunakan satu replika karena room Socket.IO tersimpan di memori. Deploy ulang akan menutup room aktif.
3. Arahkan DNS domain ke server. Tambahkan domain pada aplikasi dengan path `/`, container port `3000` dan HTTPS Let's Encrypt. Proxy meneruskan HTTP internal dan WebSocket pada `/socket.io/`. Tidak perlu membuka port 3000 ke internet.
4. Secara default QR mengikuti alamat browser. Jika perlu satu alamat tetap, isi variabel runtime `PUBLIC_ORIGIN=https://game.example.com` dengan domain sebenarnya. Biarkan PORT pada nilai bawaan. Sertifikat lokal tidak dibutuhkan.
5. Deploy lalu buka `https://game.example.com/health` pada domain sebenarnya. Respons yang diharapkan `{"ok":true}`. Buka halaman utama, pindai QR dari HP, izinkan sensor, kalibrasi dan uji tembakan. Pastikan URL controller memakai HTTPS dan kode room sesuai.

Untuk uji lokal jalankan `docker build -t bebek-mabur .` lalu `docker run --rm -p 127.0.0.1:3000:3000 bebek-mabur`. Buka http://localhost:3000 untuk mode mouse.
