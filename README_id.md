<div align="center">

<img src="./docs/images/logo.png" width="96" height="96" alt="ebuck readeer"/>

# ebuck readeer

**Perpustakaan ebook, pembaca, dan jurnal membaca untuk Windows, Android, dan browser.**

[English](./README.md) | [简体中文](./README_cn.md) | [हिंदी](./README_hi.md) | Indonesia | [Português](./README_pt.md) | [Türkçe](./README_tr.md)

<img src="./docs/images/library.webp" width="860" alt="ebuck readeer"/>

</div>

ebuck readeer menyimpan buku Anda, buku yang ingin dibaca, dan buku yang sudah dibaca di satu tempat. Aplikasi ini adalah fork dari [Koodo Reader](https://github.com/koodo-reader/koodo-reader) dengan desain baru, mesin buku sumber terbuka yang baru, dan [Tauri 2](https://tauri.app) sebagai pengganti Electron. Tanpa akun dan tanpa pelacakan.

Penjelasan lengkap ada di [README bahasa Inggris](./README.md).

| | |
| --- | --- |
| <img src="./docs/images/reader.webp" alt="Reader"/> | <img src="./docs/images/themes.webp" alt="Themes"/> |

## Fitur

- **Format:** EPUB, PDF, MOBI, AZW, AZW3 (tanpa DRM), FB2, FBZ, CBZ, TXT, Markdown, DOCX, HTML; CAJ diubah menjadi PDF
- **Membaca:** satu halaman, dua halaman, atau gulir; tema warna dan font sendiri; pencarian, penanda, sorotan, catatan, dan baca nyaring
- **Perpustakaan:** rak, favorit, daftar keinginan, dan daftar sudah dibaca (juga tanpa file), impor CSV Goodreads atau StoryGraph
- **Jurnal:** target harian dan tahunan, hari beruntun, dan waktu membaca
- **Jelajahi:** buku gratis dari Project Gutenberg dan katalog OPDS apa pun
- **Sinkronisasi:** posisi baca, catatan, dan daftar lewat WebDAV Anda sendiri (file buku belum), serta cadangan seluruh perpustakaan

## Instalasi

Belum ada unduhan siap pakai. Di GitHub, buka **Actions → Tauri build → Run workflow**, lalu unduh penginstal Windows atau APK Android dari **Artifacts**.

## Pengembangan

```bash
git clone https://github.com/mostafa-h/koodo-reader.git
cd koodo-reader
corepack enable
yarn install --ignore-scripts
yarn start
```

http://127.0.0.1:3000

## Kredit dan lisensi

Berbasis Koodo Reader oleh App by Troye dan para kontributornya, tetapi proyek terpisah; jangan laporkan masalah aplikasi ini kepada mereka. Lisensi [GNU AGPL 3.0](./LICENSE).
