# Label Undangan 103

Web-app untuk membuat PDF label nama tamu undangan yang siap dicetak langsung di kertas label 103 (32 × 64 mm, 12 label per lembar).

Setiap label berisi 3 baris:

```
Nama Tamu
di
Lokasi        ← "Tempat" bila kolom lokasi kosong
```

Baris tambahan, misalnya jabatan, cukup ditulis di kolom Nama setelah tanda `\` (atau Alt+Enter di dalam sel Excel):

```
Bapak Dr. Hendra Wijaya\Kepala Dinas Pendidikan | Bogor

→  Bapak Dr. Hendra Wijaya      (tebal)
   Kepala Dinas Pendidikan      (lebih kecil, bisa diatur "sama seperti nama")
   di
   Bogor
```

## Fitur

- Unduh format Excel (`Nama`, `Lokasi`), isi, lalu unggah kembali (.xlsx, .xls, .csv)
- Input atau edit manual: satu nama per baris, lokasi setelah `|` (bisa juga tempel dua kolom dari Excel), `\` untuk pindah baris di dalam label
- Pratinjau per lembar yang sama persis dengan PDF
- Teks panjang otomatis dipecah jadi 2 baris dan diperkecil agar muat
- Ukuran kertas, margin, jarak antar label, dan kalibrasi geser printer bisa diatur (tersimpan di browser)
- Mulai cetak dari label ke-N, untuk lembar yang sebagian sudah terpakai
- PDF uji cetak dengan garis tepi label
- Semua proses berjalan di browser; data tidak dikirim ke server

## Pengembangan

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit test (vitest)
npm run lint
npm run build    # hasil di dist/
```

Teknologi: Vite + React + TypeScript, Tailwind CSS, [pdf-lib](https://pdf-lib.js.org/) untuk PDF, [SheetJS](https://sheetjs.com/) untuk Excel.

## Struktur

| File | Isi |
|---|---|
| `src/lib/settings.ts` | Ukuran default kertas 103, simpan/muat pengaturan, validasi |
| `src/lib/guests.ts` | Baca Excel/CSV/teks, buat file format Excel |
| `src/lib/layout.ts` | Posisi label per lembar dan penyesuaian ukuran teks |
| `src/lib/pdf.ts` | Pembuatan PDF dan metrik font untuk pratinjau |
| `src/components/` | Komponen tampilan |

## Deploy ke Vercel

Import repo ini di Vercel. Preset **Vite** terdeteksi otomatis (build `npm run build`, output `dist`), tidak perlu konfigurasi tambahan atau environment variable.

## Catatan ukuran kertas

Ukuran label 32 × 64 mm sudah pasti, tetapi ukuran lembar dan margin default (165 × 200 mm, margin atas 4 mm, kiri 16,5 mm, jarak kolom 4 mm) hanya perkiraan dan bisa berbeda antar merek. Ukur kertas yang dipakai lalu sesuaikan di langkah 2 aplikasi.
