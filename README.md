# Kotoba · GitHub Pages

Kotoba adalah aplikasi belajar bahasa Jepang dari Pre-N5 sampai N3. Folder ini berisi situs statis yang siap dipublikasikan. Semua pelajaran, audio, diagram goresan, dan data latihan disertakan.

## Publikasikan di GitHub Pages

1. Buat repositori GitHub, misalnya `kotoba`. Jika memakai GitHub Free, gunakan repositori publik.
2. Ekstrak ZIP. Unggah **isi** folder `Kotoba-GitHub-Pages` ke root repositori pada branch `main`. Pastikan `index.html` dan file kosong `.nojekyll` berada tepat di root. Bila file bertitik tidak terlihat, tampilkan file tersembunyi atau buat `.nojekyll` kosong di GitHub.
3. Di repositori, buka **Settings → Pages**. Pilih **Deploy from a branch**, lalu pilih **main** dan **/(root)**, lalu klik **Save**.
4. Setelah publikasi selesai, buka alamat yang muncul di pengaturan Pages. Untuk situs proyek, formatnya `https://USERNAME.github.io/NAMA-REPOSITORI/`.

Panduan resmi [konfigurasi GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Cara kerja

- Kuis, penilaian, kartu hafalan, simulasi, pencarian, kanvas menulis, tema, dan bookmark berjalan di browser. GitHub Pages menyajikan folder ini sebagai berkas statis.
- XP, streak, jawaban yang belum selesai, dan progres disimpan dengan IndexedDB pada browser dan alamat situs yang sama. Progres dari versi Node.js tersimpan terpisah. Menghapus data situs menghapus progres lokal.
- Simulasi ditujukan untuk latihan mandiri. Data soal dan pembahasan ikut tersedia di situs statis.
- Materi dapat dirujuk melalui `material/SOURCES.md` dan `material/REFERENCES/licenses.md`. Lisensi font ada di `licenses/`.

Untuk mencoba sebelum mengunggah, sajikan folder melalui server HTTP statis lokal. Salah satu pilihan bila Python tersedia adalah `python3 -m http.server 8040` dari folder ini, lalu buka `http://localhost:8040`. Berkas HTML perlu dibuka lewat alamat situs agar modul JavaScript dan berkas JSON dapat dimuat.
