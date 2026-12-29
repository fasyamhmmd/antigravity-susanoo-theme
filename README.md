# Antigravity — Susanoo Cosmic Violet Theme

Tema kustom minimalis untuk aplikasi desktop **Antigravity** yang dirancang **100% lokal & aman**.

## Jaminan Keamanan
- **Zero Internet / Zero Auto-Update:** Tidak ada koneksi jaringan keluar, `fetch`, maupun pembaruan otomatis.
- **Zero `main.js` & Zero `.exe`:** Hanya menambahkan skrip tampilan ke `dist/preload.js`. Tidak menyentuh `dist/main.js`, tidak mengompilasi `.exe`, tidak membuat Scheduled Task, tidak membaca token CSRF, dan tidak membaca file `~/.gemini`.
- **Backup & Restore Terverifikasi SHA-256:** Sebelum pemasangan pertama, file `app.asar` asli dicadangkan ke `app.asar.susanoo-theme.backup` beserta checksum SHA-256 di `app.asar.susanoo-theme.json`.

---

## Cara Pakai

1. **Tutup aplikasi Antigravity sepenuhnya** (pastikan tidak berjalan di background).
2. Klik dua kali **`install.bat`** untuk memasang tema (otomatis membuat backup asli dulu).
3. Buka kembali Antigravity.

### Mengembalikan ke Asli
1. Tutup Antigravity sepenuhnya.
2. Klik dua kali **`restore.bat`** — file `app.asar` akan dikembalikan 100% identik ke versi asli (diverifikasi SHA-256).

### Cek Status & Integritas
- Klik dua kali **`status.bat`** untuk melihat status tema dan keutuhan backup.

---

## Kontrol di Dalam Aplikasi
- **`Alt + Shift + T`** — Tombol **ON / OFF** tema secara instan.
- **`Alt + Shift + P`** — Buka / tutup panel pengaturan tema & pilihan preset warna.
- **Tombol mini di pojok kanan bawah** — Akses cepat ON/OFF dan slider **Latar**, **Sasuke**, **Blur**, **Animasi**, dan **Garis Bintang** (tersimpan di `localStorage`).

---

## Cara Menambah Preset Warna Sendiri
1. Buka file **`presets.json`** dengan editor teks apa saja.
2. Salin salah satu blok objek di dalam `"presets": [ ... ]`, beri `"id"` dan `"name"` baru, lalu ubah kode warna hex/rgba atau nilai `"bgMode"` (`"hybrid"`, `"woman"`, atau `"hands"`).
3. Simpan `presets.json`, tutup Antigravity, lalu jalankan ulang **`install.bat`** (backup asli kamu **tidak akan tertimpa**).

### Mengganti Gambar
Cukup ganti file gambar di folder **`assets/`** dengan nama yang sama lalu jalankan ulang **`install.bat`**:
- `assets/sasuke-susanoo.jpg` (pojok kiri bawah sidebar)
- `assets/violet-woman.jpg` (latar tengah-kanan proporsional)
- `assets/cosmic-hands.jpg` (latar tangan listrik kosmik)
