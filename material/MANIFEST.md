# Manifest pembelajaran dan laporan verifikasi

## Isi yang tersedia

| Komponen | Jumlah atau status |
| --- | --- |
| Fundamental | 7 bab, 46 hiragana dan 46 katakana dasar, varian modern dan bentuk tambahan, tes awal/tengah/akhir, serta satu simulasi dasar |
| Atlas kanji | 670 kanji unik, 670 kartu dan 670 SVG individual |
| Diagram kana | 178 SVG individual; bentuk tambahan tanpa data muncul tanpa tautan dan dicatat di bab kana |
| Tata bahasa | 22 bab N5, 22 N4, dan 26 N3, serta 350 contoh berpola |
| Kosakata | 877 entri unik berdasarkan ejaan Jepang dari tabel utama dan pelengkap, 22 kategori |
| Beragam konteks | 21 dialog, 12 bacaan, serta 31 rekaman MP3 |
| Evaluasi | Tes awal/tengah/akhir tiap level. Tiga simulasi JLPT ringkas dengan 34 soal per level. Soal, kunci dan transkrip berada di file terpisah |
| Belajar mandiri | Roadmap, pelacak, glosarium, kisi cetak, strategi membaca, menyimak, berbicara, menulis, budaya dan keigo |

## Hasil pemeriksaan

- Arsip memuat 299 dokumen Markdown. 8413 tautan lokal dan jangkar internal diperiksa secara otomatis pada tahap pengepakan.
- 670 diagram kanji cocok dengan urutan dan jalur KanjiVG serta hitungan KANJIDIC2. Semua memiliki bacaan dan padanan Indonesia. 6477 langkah diagram kana dan kanji memiliki penanda awal, nomor, dan arah panah hasil data geometris.
- Enam SVG yang mewakili kana, kanji dasar, serta kanji lebih padat dirender dan diperiksa visual. File lainnya melalui validasi struktur XML dan pencocokan jalur.
- Semua 31 MP3 terdeteksi berdurasi positif. Rekaman adalah suara sintetis. Baca [lisensi audio](REFERENCES/licenses.md).
- Tiap simulasi memiliki 34 nomor soal, 34 kunci dan pembahasan, serta transkrip terpisah. CRC arsip dan hasil ekstraksi diuji saat pengepakan.

## Batas cakupan

- Cakupan kosakata dan pola grammar bersifat kurasi untuk belajar dasar sampai menengah. Jumlah ini tidak menyatakan inventaris lengkap untuk seluruh variasi soal N3.
- 339 kartu menampilkan kata dalam situasi atau tindakan. Kartu lainnya melatih kata melalui kalimat tentang membaca, menulis, atau mencari arti. Sebanyak 589 pasangan kanji–bacaan memiliki kata contoh yang dapat diurai secara otomatis. Contoh tetap terbatas untuk sejumlah bacaan alternatif.
- Furigana dan romaji kalimat dibantu pengolah bahasa. Pembacaan kata utama merujuk kamus. Pemeriksaan klasifikasi dan kewajaran bahasa dilakukan pada sampel, tanpa tinjauan guru independen untuk tiap kalimat.
- Soal simulasi adalah latihan ringkas. Durasi, ragam butir, dan skor mentah berbeda dari ujian resmi. Ruang pengembangan berikutnya adalah menambah soal baru pada setiap format dan memperluas kosakata di luar paket.

[Beranda](README.md) · [Laporan angka dan sumber kanji](KANJI-SVG/kanji-count-report.md).
