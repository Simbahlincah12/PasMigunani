# SIMBAH LINCAH

Sistem Informasi Pembukuan Bank Sampah — ROLAS PAS Migunani.
Aplikasi web statis (HTML + CSS + JavaScript biasa). Tidak perlu proses build.

## Struktur

```
index.html          kerangka tampilan
css/style.css       lapisan desain
assets/logo.jpg     logo
js/                 urutan pemuatan ada di bagian bawah index.html
  tailwind-config.js, logo-dasar.js   dimuat di <head>
  data-awal.js        konstanta & data bawaan
  state.js            state aplikasi, format angka, toast
  tampilan-umum.js    tema, logo, pengaturan Sheet
  sheet-sync.js       sinkron Google Spreadsheet (Apps Script)
  penyimpanan.js      localStorage
  navigasi-akun.js    tab, periode, login, hak akses
  transaksi-nasabah.js  input timbang/tarik, nasabah, jenis sampah
  dashboard-grafik.js ringkasan & grafik
  rekapan.js          rekapan & buku besar
  laporan-pdf.js      unduh PDF
  impor-nasabah.js    nasabah baru & impor penimbangan
  app.js              inisialisasi (harus paling akhir)
```

Semua berkas JS adalah skrip biasa (bukan modul). **Urutan `<script>` di
index.html jangan diubah**: berkas di belakang memakai fungsi dari berkas di depannya.

## Menjalankan

Di komputer: klik dua kali `index.html`. Catatan: PDF dengan logo butuh
dijalankan lewat hosting (alamat http/https), tidak lewat `file://`.

## Pasang di GitHub Pages

1. Buat repositori, unggah seluruh isi folder ini.
2. *Settings → Pages* → Source: *Deploy from a branch* → branch `main`, folder `/ (root)`.
3. Domain sendiri: tambahkan catatan CNAME di DNS ke `namaanda.github.io`,
   isi domain di *Settings → Pages*, aktifkan *Enforce HTTPS*.

## Data & Spreadsheet

- Data tersimpan di browser (localStorage) dan disinkronkan ke Google Spreadsheet
  lewat Google Apps Script. URL Web App ada di `js/logo-dasar.js`
  (`DEFAULT_WEBHOOK_URL`) atau diatur lewat menu **Sheet & Logo**.
- Data **tidak ikut pindah** saat alamat/domain berubah. Sebelum pindah:
  kirim ke Spreadsheet dan unduh **Cadangan**. Di alamat baru, data diambil dari Spreadsheet saat login.

## Keamanan — baca sebelum membuat repositori publik

- Isi repositori publik bisa dibaca siapa saja: URL Apps Script, daftar akun/password
  di kode, dan data bawaan. Pakai repositori **privat** bila memungkinkan.
- Jangan pernah mengunggah file cadangan JSON atau ekspor Spreadsheet (berisi NIK dan saldo).
- Login di HTML belum aman untuk dibuka ke umum.
