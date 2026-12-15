# Peramalan Wisman Indonesia

Aplikasi peramalan jumlah kedatangan wisatawan mancanegara ke Indonesia per bulan menggunakan **Random Forest**. Perhitungan model, uji mundur, dan ramalan pada versi web dijalankan di browser menggunakan JavaScript.

## Isi project

- `index.html` — beranda.
- `data.html` — data dan pola musiman.
- `studio.html` — pengaturan model dan hasil ramalan.
- `metode.html` — penjelasan metode.
- `css/` dan `js/` — aset tampilan dan logika peramalan.
- `data/dataset.csv` — data dalam format CSV.
- `app.py` dan `requirements.txt` — pembungkus Streamlit untuk menayangkan halaman-halaman yang sama.

## Menjalankan versi website secara lokal

Dari folder project:

```bash
python -m http.server 8000
```

Buka `http://localhost:8000`.

## Deploy versi GitHub Pages

Versi HTML/CSS/JavaScript sudah disiapkan untuk GitHub Pages.

1. Buat repository baru di GitHub, misalnya `peramalan-wisman`.
2. Upload **seluruh isi folder ini** ke root repository (termasuk `index.html`, folder `css`, `js`, `data`, dan `.nojekyll`).
3. Buka **Settings → Pages**.
4. Pada **Build and deployment**, pilih **Deploy from a branch**.
5. Pilih branch `main` dan folder `/ (root)`, lalu klik **Save**.
6. Setelah proses selesai, alamat website akan berbentuk `https://USERNAME.github.io/peramalan-wisman/`.

## Deploy versi Streamlit Community Cloud

1. Upload seluruh isi folder project ke repository GitHub (repository dapat sama dengan GitHub Pages).
2. Buka https://share.streamlit.io/ dan login menggunakan GitHub.
3. Pilih **Create app**.
4. Pilih repository, branch `main`, dan file utama `app.py`.
5. Klik **Deploy**. Streamlit akan memasang dependensi dari `requirements.txt`.
6. Setelah selesai, aplikasi akan memiliki alamat seperti `https://NAMA-APLIKASI.streamlit.app`.

Versi Streamlit memakai `app.py` untuk menampilkan halaman HTML yang sama di dalam aplikasi Streamlit. Navigasi halaman dilakukan melalui menu di sidebar. GitHub Pages tetap menggunakan file HTML statis secara langsung.

## Mengganti data

Pada halaman Studio ramalan, unggah CSV dengan kolom pertama tanggal (contoh `2024-01`) dan kolom kedua jumlah, minimal 36 bulan berurutan. Untuk mengganti data bawaan permanen, perbarui `js/data.js` dan `data/dataset.csv`.

## Sumber data

Badan Pusat Statistik (BPS), *Jumlah Kunjungan Wisatawan Mancanegara per Bulan ke Indonesia Menurut Pintu Masuk*, 2020–2025. Data menunjukkan kedatangan di pintu masuk, bukan kunjungan ke objek wisata tertentu.
