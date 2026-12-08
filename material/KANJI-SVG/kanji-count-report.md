# Laporan cakupan kanji

Kelompok | Target | Kartu | SVG | Cocok KanjiVG + hitungan KANJIDIC2 | Ada bacaan | Ada arti | Level rujukan
--- | --- | --- | --- | --- | --- | --- | ---
Pre-N5 | 30 | 30 | 30 | 30 | 30 | 30 | 29 asal N5, 1 asal N4
JLPT N5 | 100 | 100 | 100 | 100 | 100 | 100 | 50 asal N5, 50 asal N4
JLPT N4 | 170 | 170 | 170 | 170 | 170 | 170 | 115 asal N4, 55 asal N3
JLPT N3 | 370 | 370 | 370 | 370 | 370 | 370 | 312 asal N3, 58 asal N2
Total | 670 | 670 | 670 | 670 | 670 | 670 | 670 unik

## Pemilihan dan validasi

Dataset rujukan memuat 79, 166, dan 367 kanji bertanda N5, N4, dan N3. Target paket adalah 670 kanji unik. Semua kanji bertanda N5–N3 dari dataset masuk paket, dengan tambahan 58 dari N2 untuk memenuhi target dan memperluas latihan. Kelompok fundamental berisi 30 karakter pengantar, termasuk 曜 untuk membaca nama hari. Untuk kuota berikutnya, prioritasnya adalah karakter yang masih tersedia dari level rujukan tersebut, lalu kelas sekolah dan frekuensi KANJIDIC2 untuk karakter dari level berikutnya. Lihat [daftar induk](kanji-master-list.md) untuk label rujukan tiap karakter. Label ini adalah keputusan kurikulum.

Urutan dan bentuk diambil dari jalur sumber KanjiVG 9b39713b8901dbd8ac7fc69d27935168e3e44553. Urutan ID goresan diperiksa satu per satu dan jumlahnya dibandingkan dengan KANJIDIC2. Arah panah diturunkan dari arah geometris masing-masing jalur. Verifikasi ini memeriksa data dan render sampel dari arsip. Sampel kana dan kanji dengan jumlah goresan berbeda diperiksa visual. Pemeriksaan setiap lembar bersifat otomatis.

Sumber bacaan adalah KANJIDIC2 dan bacaan kata mengikuti JMdict. Bacaan alternatif tanpa contoh langsung tetap terindeks. Contoh melekat pada bacaan jika pembagian bunyi per kanji dapat dicocokkan secara unik; pasangan kata yang bacaannya tidak terurai dengan aturan sederhana disajikan utuh. Tafsir arti, pengingat, dan kalimat disusun dalam bahasa Indonesia. Sebagian kartu berlatih dengan menyebut kata dalam kalimat tentang membaca, menulis, atau mencarinya dalam artikel.
