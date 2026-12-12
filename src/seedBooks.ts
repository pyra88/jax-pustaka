import type { Book } from './types';

export const HERO_LIBRARY_IMAGE = '/src/assets/images/hero_library_reading_1795677958344.jpg';

export const COVER_PRESETS = [
  {
    label: 'Nusantara Terakota',
    url: '/src/assets/images/cover_filosofi_nusantara_1795677957741.jpg',
  },
  {
    label: 'Geometri Lapis',
    url: '/src/assets/images/cover_algoritma_klasik_1795677958935.jpg',
  },
  {
    label: 'Paviliun Tropis',
    url: '/src/assets/images/cover_arsitektur_tropis_1795677959632.jpg',
  },
  {
    label: 'Botani Pesisir',
    url: '/src/assets/images/cover_ekonomi_hijau_1795677958819.jpg',
  },
];

export const SEED_BOOKS: Book[] = [
  {
    id: 'book_filosofi_nusantara',
    title: 'Jejak Pemikiran Nusantara',
    author: 'Dr. Ratna Sari Dewi',
    category: 'Filsafat & Budaya',
    isbn: '978-602-8412-10-4',
    year: 2025,
    pageCount: 6,
    synopsis:
      'Telaah mendalam tentang jaringan literasi maritim, tradisi penulisan naskah kuno, serta etika gotong royong dalam membentuk ruang pengetahuan publik di kepulauan Indonesia.',
    coverUrl: '/src/assets/images/cover_filosofi_nusantara_1795677957741.jpg',
    pdfFileId: 'filosofi-nusantara.pdf',
    pdfFileName: 'filosofi-nusantara.pdf',
    fileSizeBytes: 18420,
    totalCopies: 4,
    availableCopies: 4,
    isSeeded: true,
    uploadedBy: 'system_curator',
  },
  {
    id: 'book_algoritma_klasik',
    title: 'Struktur Data & Algoritma Graf Modern',
    author: 'Prof. Hendra Wijaya',
    category: 'Ilmu Komputer',
    isbn: '978-602-8412-24-1',
    year: 2026,
    pageCount: 6,
    synopsis:
      'Referensi komprehensif pemodelan graf skala besar, optimasi jalur terpendek dengan heuristik adaptif, alokasi pencocokan bipartit, serta pengindeksan katalog pencarian modern.',
    coverUrl: '/src/assets/images/cover_algoritma_klasik_1795677958935.jpg',
    pdfFileId: 'algoritma-klasik.pdf',
    pdfFileName: 'algoritma-klasik.pdf',
    fileSizeBytes: 19150,
    totalCopies: 3,
    availableCopies: 3,
    isSeeded: true,
    uploadedBy: 'system_curator',
  },
  {
    id: 'book_arsitektur_tropis',
    title: 'Arsitektur Tropis Kontemporer',
    author: 'Ir. Bagus Pratama',
    category: 'Arsitektur & Desain',
    isbn: '978-602-8412-38-8',
    year: 2025,
    pageCount: 6,
    synopsis:
      'Panduan prinsip bangunan beriklim khatulistiwa: pengendalian radiasi matahari pasif, materialitas kayu berkelanjutan, serta perancangan ruang baca publik yang bernapas alami.',
    coverUrl: '/src/assets/images/cover_arsitektur_tropis_1795677959632.jpg',
    pdfFileId: 'arsitektur-tropis.pdf',
    pdfFileName: 'arsitektur-tropis.pdf',
    fileSizeBytes: 18740,
    totalCopies: 3,
    availableCopies: 3,
    isSeeded: true,
    uploadedBy: 'system_curator',
  },
  {
    id: 'book_ekonomi_hijau',
    title: 'Ekonomi Sirkular & Ekosistem Pesisir',
    author: 'Nadia Kusuma, M.Sc.',
    category: 'Ekologi & Ekonomi',
    isbn: '978-602-8412-52-4',
    year: 2026,
    pageCount: 6,
    synopsis:
      'Kajian valuasi karbon biru ekosistem mangrove, transformasi rantai pasok sirkular berbasis koperasi pesisir, dan instrumen pembiayaan hijau untuk ketahanan iklim daerah.',
    coverUrl: '/src/assets/images/cover_ekonomi_hijau_1795677958819.jpg',
    pdfFileId: 'ekonomi-hijau.pdf',
    pdfFileName: 'ekonomi-hijau.pdf',
    fileSizeBytes: 18980,
    totalCopies: 5,
    availableCopies: 5,
    isSeeded: true,
    uploadedBy: 'system_curator',
  },
];
