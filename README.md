# Antigravity — Susanoo Cosmic Violet Theme

Tema kustom minimalis bernuansa **Obsidian Violet** untuk aplikasi desktop **Antigravity**, dirancang **100% lokal, ringan, dan aman**.

![Preview Tema Antigravity Susanoo Cosmic Violet](assets/preview.png)

---

## Fitur Utama & Jaminan Keamanan

- **100% Offline (Zero Auto-Update):** Tidak ada koneksi internet, `fetch`, telemetri, maupun pembaruan otomatis dari GitHub.
- **Preload-Only (Zero `main.js` & Zero `.exe`):** Hanya menambahkan skrip tampilan ke `dist/preload.js`. Tidak menyentuh `dist/main.js` atau `dist/utils.js`, tidak mengompilasi `.exe`, tidak membuat *Scheduled Task*, tidak membaca token CSRF, dan tidak mengakses folder `~/.gemini`.
- **Backup & Restore Terverifikasi SHA-256:** Saat pemasangan pertama, `app.asar` asli otomatis dicadangkan ke `app.asar.susanoo-theme.backup` beserta checksum SHA-256 di `app.asar.susanoo-theme.json`.
- **Multi-Layer Visual Ringan:**
  - **Sasuke & Susanoo** di pojok kiri bawah sidebar (dekat `Settings`) dengan efek *breathe*, *aura pulse*, *parallax*, dan api chakra ungu diagonal yang mengalir naik.
  - **Cosmic Electric Hands** penuh di area tengah-atas ruang utama dengan gradasi lembut di keempat sisi.
  - **Potret Wanita** di pojok kanan bawah dengan gradasi *feather* alami (tanpa batas kotak).
  - **Latar Luar Angkasa** lengkap dengan nebula ungu-biru, gugusan bintang berkelip (termasuk di area kiri atas sidebar), *shooting star*, petir ungu halus, dan garis pemisah gelombang berbintang.
- **Tidak Perlu Install Node.js:** Skrip `.bat` otomatis memakai `node.exe` jika tersedia, atau *fallback* aman ke runtime Node bawaan `Antigravity.exe` (`ELECTRON_RUN_AS_NODE=1`).

---

## Galeri Aset (`assets/`)

Semua aset gambar sudah disertakan di dalam folder [`assets/`](assets/) dan otomatis di-*embed* ke `dist/preload.js` saat menjalankan `install.bat` (tidak ada gambar yang diunduh dari internet):

| Sasuke & Susanoo | Violet Woman | Cosmic Electric Hands |
| :---: | :---: | :---: |
| ![Sasuke & Susanoo](assets/sasuke-susanoo.jpg) | ![Violet Woman](assets/violet-woman.jpg) | ![Cosmic Electric Hands](assets/cosmic-hands.jpg) |
| `assets/sasuke-susanoo.jpg` | `assets/violet-woman.jpg` | `assets/cosmic-hands.jpg` |
| Pojok kiri bawah sidebar + api chakra | Pojok kanan bawah (gradasi halus) | Tengah-atas ruang utama |

---

## Struktur Folder

```text
antigravity-susanoo-theme/
├── assets/
│   ├── preview.png          # Gambar preview tampilan tema
│   ├── sasuke-susanoo.jpg   # Aset kiri bawah sidebar
│   ├── violet-woman.jpg     # Aset kanan bawah
│   └── cosmic-hands.jpg     # Aset tengah-atas
├── install.bat              # Klik 2x untuk memasang / update tema
├── restore.bat              # Klik 2x untuk mengembalikan app.asar ke asli
├── status.bat               # Klik 2x untuk cek status & integritas SHA-256
├── patcher.cjs              # Patcher ASAR offline (preload.js only)
├── theme-runtime.js         # Runtime CSS/DOM/Canvas & kontrol UI
├── presets.json             # Daftar preset warna (mudah diedit sendiri)
├── test-patcher.cjs         # Self-test otomatis pada ASAR tiruan
└── README.md                # Panduan ini
```

---

## Cara Menjalankan (Instalasi Lengkap)

### 1. Ambil Repositori ke Laptop
**Opsi A — via Git (disarankan agar mudah update):**
```powershell
git clone https://github.com/fasyamhmmd/antigravity-susanoo-theme.git
cd antigravity-susanoo-theme
```

**Opsi B — Download ZIP:**
1. Buka halaman GitHub repositori ini.
2. Klik tombol hijau **`Code`** → **`Download ZIP`**.
3. Ekstrak file ZIP ke folder mana saja (misal `Documents\antigravity-susanoo-theme`).

### 2. Tutup Antigravity Sepenuhnya
- Tutup semua jendela aplikasi **Antigravity**.
- Cek **System Tray** (ikon kecil di pojok kanan bawah taskbar Windows). Jika ikon Antigravity masih ada, klik kanan → **Quit / Exit**.
- *(Patcher otomatis menolak berjalan jika `Antigravity.exe` masih aktif agar `app.asar` tidak korup.)*

### 3. Pasang Tema
- Buka folder `antigravity-susanoo-theme` di File Explorer.
- Klik dua kali **`install.bat`**.
- Tunggu hingga muncul pesan:
  ```text
  [BACKUP] Backup asli dibuat: ...\app.asar.susanoo-theme.backup
  BERHASIL! Tema Susanoo Cosmic Violet telah terpasang.
  ```
- Tekan tombol apa saja untuk menutup jendela terminal.

### 4. Buka Kembali Antigravity
Jalankan aplikasi **Antigravity** seperti biasa. Tema akan langsung aktif beserta seluruh animasi dan tombol kontrol di pojok kanan atas titlebar.

### Menjalankan via Terminal / Path Kustom
Jika `app.asar` Antigravity kamu berada di lokasi selain default (`%LOCALAPPDATA%\Programs\Antigravity\resources\app.asar`), jalankan dengan argumen path:
```cmd
install.bat "D:\Path\Ke\Antigravity\resources\app.asar"
status.bat "D:\Path\Ke\Antigravity\resources\app.asar"
restore.bat "D:\Path\Ke\Antigravity\resources\app.asar"
```

---

## Kontrol & Shortcut di Dalam Antigravity

| Kontrol / Shortcut | Fungsi |
| :--- | :--- |
| **`Alt + Shift + T`** | **ON / OFF** tema secara instan |
| **`Alt + Shift + P`** | Buka / tutup panel pengaturan & pilihan preset |
| Tombol **`● ON`** (kanan atas) | Quick toggle ON / OFF |
| Tombol **`✦ Tema`** (kanan atas) | Buka panel preset & slider visual |
| Slider **Latar** | Atur transparansi *Cosmic Hands* & *Violet Woman* (`0%–160%`) |
| Slider **Sasuke** | Atur ketajaman *Sasuke & Susanoo* (`0%–100%`) |
| Slider **Blur** | Atur efek blur halus pada latar (`0px–18px`) |
| Checkbox **Animasi** | Aktif / matikan seluruh animasi & *parallax* |
| Checkbox **Garis Bintang** | Tampilkan / sembunyikan garis gelombang berbintang di tepi sidebar |

Semua pengaturan UI disimpan lokal di `localStorage` (`agySusanooTheme.v1`).

---

## Preset Warna Bawaan (`presets.json`)

| ID Preset | Nama | Mode Latar (`bgMode`) |
| :--- | :--- | :--- |
| `susanoo-dual` | **Susanoo Dual + Space** *(default)* | `hybrid` (Cosmic Hands + Wanita + Sasuke) |
| `obsidian-woman` | **Obsidian Violet (Wanita + Space)** | `woman` (Wanita + Sasuke + Luar Angkasa) |
| `cosmic-hands` | **Cosmic Electric Hands** | `hands` (Cosmic Hands + Sasuke + Luar Angkasa) |
| `deep-void` | **Deep Void Minimal** | `woman` (lebih gelap & kalem untuk fokus lama) |

### Cara Menambah Preset Warna Sendiri
1. Buka [`presets.json`](presets.json) dengan Notepad / VS Code.
2. Tambahkan objek baru di dalam array `"presets": [ ... ]`, contoh:
   ```json
   {
     "id": "midnight-purple",
     "name": "Midnight Purple",
     "description": "Nuansa ungu gelap dengan aksen biru neon.",
     "bgMode": "hybrid",
     "colors": {
       "bgA": "#030208",
       "bgB": "#14062b",
       "bgC": "#050310",
       "glow1": "rgba(147, 51, 234, 0.40)",
       "glow2": "rgba(96, 165, 250, 0.24)",
       "glow3": "rgba(192, 132, 252, 0.14)",
       "surface": "rgba(8, 5, 18, 0.58)",
       "surfaceCard": "rgba(14, 8, 28, 0.70)",
       "sidebar": "rgba(5, 3, 12, 0.64)",
       "border": "rgba(168, 85, 247, 0.26)",
       "accent": "#9333ea",
       "accent2": "#c084fc",
       "accentBlue": "#7eb8ff",
       "foreground": "#f3ebff",
       "mutedForeground": "#b7a3d8",
       "titleBarBg": "#070312",
       "titleBarSymbol": "#e9d5ff",
       "dividerTop": "#c084fc",
       "dividerMid": "#e9d5ff",
       "dividerBot": "#7c3aed"
     },
     "effects": {
       "blurPx": 3,
       "womanOpacity": 0.44,
       "handsOpacity": 0.48,
       "sasukeOpacity": 0.92,
       "stars": true,
       "shootingStars": true,
       "lightning": true,
       "chakraFlames": true
     }
   }
   ```
3. Simpan `presets.json`.
4. Tutup Antigravity, lalu jalankan ulang **`install.bat`** *(backup asli kamu tetap aman dan tidak ditimpa)*.

---

## Cara Mengganti Gambar Aset Sendiri
Ganti file di folder `assets/` dengan **nama file yang sama** (format `.jpg`), lalu jalankan ulang **`install.bat`**:
- `assets/sasuke-susanoo.jpg` — karakter pojok kiri bawah sidebar
- `assets/violet-woman.jpg` — gambar pojok kanan bawah
- `assets/cosmic-hands.jpg` — gambar latar tengah-atas

---

## Sinkronisasi ke Laptop Lain
- **Di laptop utama** (setelah ubah preset/gambar):
  ```powershell
  git add -A
  git commit -m "Update tema & preset"
  git push
  ```
- **Di laptop lain:**
  ```powershell
  git pull
  ```
  Lalu tutup Antigravity dan klik dua kali **`install.bat`**.

---

## Cek Status & Mengembalikan ke Asli (Restore)

- **Cek status & validitas ASAR (read-only):** Klik dua kali **`status.bat`**.
- **Kembalikan 100% ke tampilan asli Antigravity:**
  1. Tutup Antigravity sepenuhnya.
  2. Klik dua kali **`restore.bat`**.
  3. File `app.asar` akan dikembalikan identik *byte-for-byte* dari backup (diverifikasi checksum SHA-256), lalu file backup & receipt dibersihkan.

---

## Troubleshooting

- **Pesan *"Antigravity sedang berjalan"*:** Pastikan semua jendela Antigravity sudah ditutup termasuk ikon di System Tray Windows.
- **Tema hilang setelah Antigravity update resmi:** Wajar karena update resmi mengganti file `app.asar`. Cukup tutup Antigravity lalu klik 2x **`install.bat`** lagi (backup akan otomatis diperbarui ke `app.asar` versi terbaru).
- **Uji skrip tanpa menyentuh aplikasi asli:** Jalankan `test-patcher.cjs` menggunakan Node.js atau `Antigravity.exe` dengan `ELECTRON_RUN_AS_NODE=1`.
