# Pembuat Kolase Otomatis

Website pembuat kolase otomatis berbasis **React JS (Vite) + Tailwind CSS**.
Semua proses dilakukan di browser (tanpa backend). Tampilan berbahasa Indonesia
dan nyaman dipakai di HP.

## Struktur folder

```
KOLASE/
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── public/
│   └── templates/          <- masukkan 3 gambar template di sini
│       ├── 2_KOLASE.jpeg   (ukuran asli 2448 x 3264)
│       ├── 4_KOLASE.jpeg   (ukuran asli 2595 x 3264)
│       └── 6_KOLASE.jpeg   (ukuran asli 1609 x 2576)
├── src/
│   ├── main.jsx
│   ├── index.css
│   ├── App.jsx
│   ├── templates.js        <- konfigurasi semua template & koordinat
│   ├── components/
│   │   ├── TemplatePicker.jsx   : pemilih jenis kolase dengan thumbnail
│   │   ├── TitleInput.jsx       : input judul (otomatis tengah, tebal, hitam)
│   │   ├── Uploader.jsx         : unggah berkas (seret atau klik)
│   │   ├── Editor.jsx           : pratinjau & kontrol per kotak
│   │   ├── MediaBoxEditor.jsx   : editor per-kotak (fit, zoom, geser, ganti, hapus)
│   │   └── Download.jsx         : tombol unduh hasil
│   └── utils/
│       ├── exif.js              : baca & terapkan orientasi EXIF foto HP
│       ├── canvasRenderer.js    : render kolase foto ke Canvas (resolusi asli)
│       ├── videoRenderer.js     : render kolase video via ffmpeg.wasm (MP4)
│       └── format.js            : slug, ukuran berkas, durasi, unduh
└── README.md
```

## Fitur utama

- Pilih jenis kolase: **2 (khusus video)**, **4 (foto)**, atau **6 (foto)** dengan thumbnail.
- Judul otomatis berada di tengah kotak putih atas, tebal, hitam, maksimal 2 baris,
  ukuran mengecil jika teks panjang.
- Upload banyak sekaligus atau per kotak. Validasi jumlah berkas dengan pesan jelas.
- Pratinjau langsung. Media diisi penuh kotak dengan mode **cover** (proporsi tetap,
  bagian berlebih dipotong, tidak keluar bingkai).
- Per kotak: geser posisi (drag), zoom (slider), pilihan "Tampilkan utuh" (contain),
  ganti, hapus, dan tukar posisi (seret kotak).
- Perhatikan orientasi EXIF foto dari HP.
- Kolase foto (4 dan 6): render HTML Canvas pada resolusi asli template,
  unduh JPG (kualitas 0.92) atau PNG.
- Kolase video (2): hanya MP4/MOV/WebM. Pratinjau memutar keduanya bersama.
  Hasil unduhan **VIDEO MP4 (H.264/AAC) 1080 x 1440** via ffmpeg.wasm.
  Durasi mengikuti video terpanjang (yang lebih pendek diulang).
  Pilihan suara: atas, bawah, gabungan, atau tanpa.
  Progress bar, tombol batal, peringatan file terlalu besar.
- Nama file unduhan memakai judul dan tanggal (contoh: `liburan-2026-12-29.mp4`).

## Cara menjalankan

Pastikan **Node.js** sudah terpasang.

```bash
# 1. Masuk ke folder project
cd KOLASE

# 2. Install dependensi
npm install

# 3. Masukkan tiga gambar template ke public/templates/:
#    2_KOLASE.jpeg, 4_KOLASE.jpeg, 6_KOLASE.jpeg

# 4. Jalankan di mode development
npm run dev
# Buka http://localhost:5173
```

Untuk produksi:

```bash
npm run build      # hasil di folder dist/
npm run preview    # pratinjau hasil build
```

## Catatan

- Tiga gambar template **harus disediakan sendiri** dan ditempatkan di
  `public/templates/` dengan nama persis seperti konfigurasi.
- Untuk kolase video, unduhan memuat `ffmpeg.wasm` dari CDN saat pertama kali
  digunakan, sehingga diperlukan koneksi internet saat memproses video.
- Tidak ada backend; file tidak pernah keluar dari perangkat pengguna.
