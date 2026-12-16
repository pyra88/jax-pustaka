import type { AdvancedSearchFilters, Book } from '../types';

export const DEFAULT_SEARCH_FILTERS: AdvancedSearchFilters = {
  query: '',
  category: 'Semua',
  subcategory: 'Semua',
  yearFrom: '',
  yearTo: '',
  language: 'Semua',
  collectionType: 'Semua',
  availability: 'all',
  classification: '',
  callNumber: '',
  sortBy: 'title_asc',
};

export function normalizeTermId(term: string): string {
  const clean = term
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  if (clean.length > 0) return `term_${clean}`;
  let hash = 0;
  for (let i = 0; i < term.length; i++) {
    hash = (hash * 31 + term.charCodeAt(i)) >>> 0;
  }
  return `term_${hash.toString(36)}`;
}

export function summarizeFilters(filters: AdvancedSearchFilters): string {
  const parts: string[] = [];
  if (filters.category !== 'Semua') parts.push(`Kategori: ${filters.category}`);
  if (filters.subcategory !== 'Semua') parts.push(`Sub: ${filters.subcategory}`);
  if (filters.language !== 'Semua') parts.push(`Bahasa: ${filters.language}`);
  if (filters.collectionType !== 'Semua') parts.push(`Jenis: ${filters.collectionType}`);
  if (filters.availability === 'available') parts.push('Tersedia');
  if (filters.availability === 'borrowed') parts.push('Sedang dipinjam');
  if (filters.yearFrom || filters.yearTo) {
    parts.push(`Tahun: ${filters.yearFrom || '…'}–${filters.yearTo || '…'}`);
  }
  if (filters.classification.trim()) parts.push(`Klasifikasi: ${filters.classification.trim()}`);
  if (filters.callNumber.trim()) parts.push(`Panggil: ${filters.callNumber.trim()}`);
  return parts.join(' · ').slice(0, 240);
}

export function countActiveAdvancedFilters(filters: AdvancedSearchFilters): number {
  let count = 0;
  if (filters.subcategory !== 'Semua') count += 1;
  if (filters.yearFrom.trim()) count += 1;
  if (filters.yearTo.trim()) count += 1;
  if (filters.language !== 'Semua') count += 1;
  if (filters.collectionType !== 'Semua') count += 1;
  if (filters.availability !== 'all') count += 1;
  if (filters.classification.trim()) count += 1;
  if (filters.callNumber.trim()) count += 1;
  return count;
}

export function filterAndSortBooks(
  books: Book[],
  filters: AdvancedSearchFilters,
  ratingMap: Map<string, { avg: number; count: number }>,
  popularityMap: Map<string, number>
): Book[] {
  const q = filters.query.trim().toLowerCase();
  const yFrom = filters.yearFrom ? Number(filters.yearFrom) : null;
  const yTo = filters.yearTo ? Number(filters.yearTo) : null;
  const cls = filters.classification.trim().toLowerCase();
  const call = filters.callNumber.trim().toLowerCase();

  const filtered = books.filter((book) => {
    if (filters.category !== 'Semua' && book.category !== filters.category) return false;
    if (filters.subcategory !== 'Semua' && (book.subcategory || '') !== filters.subcategory) {
      return false;
    }
    if (filters.language !== 'Semua' && (book.language || '') !== filters.language) return false;
    if (
      filters.collectionType !== 'Semua' &&
      (book.collectionType || '') !== filters.collectionType
    ) {
      return false;
    }
    if (filters.availability === 'available' && book.availableCopies < 1) return false;
    if (filters.availability === 'borrowed' && book.availableCopies >= 1) return false;
    if (yFrom !== null && !Number.isNaN(yFrom) && book.year < yFrom) return false;
    if (yTo !== null && !Number.isNaN(yTo) && book.year > yTo) return false;
    if (cls && !(book.classification || '').toLowerCase().includes(cls)) return false;
    if (call && !(book.callNumber || '').toLowerCase().includes(call)) return false;

    if (q) {
      const haystack = [
        book.title,
        book.author,
        book.category,
        book.subcategory || '',
        book.publisher || '',
        book.isbn,
        book.classification || '',
        book.callNumber || '',
        book.language || '',
        book.collectionType || '',
        book.synopsis,
        ...(book.subjects || []),
        ...(book.keywords || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (filters.sortBy) {
      case 'author_asc':
        return a.author.localeCompare(b.author, 'id');
      case 'year_desc':
        return b.year - a.year || a.title.localeCompare(b.title, 'id');
      case 'rating_desc': {
        const ra = ratingMap.get(a.id)?.avg || 0;
        const rb = ratingMap.get(b.id)?.avg || 0;
        return rb - ra || a.title.localeCompare(b.title, 'id');
      }
      case 'popular_desc': {
        const pa = popularityMap.get(a.id) || 0;
        const pb = popularityMap.get(b.id) || 0;
        return pb - pa || a.title.localeCompare(b.title, 'id');
      }
      case 'title_asc':
      default:
        return a.title.localeCompare(b.title, 'id');
    }
  });

  return sorted;
}

export function getSearchSuggestions(books: Book[], query: string): string[] {
  const pool = new Set<string>();
  books.forEach((b) => {
    pool.add(b.category);
    if (b.subcategory) pool.add(b.subcategory);
    (b.subjects || []).forEach((s) => pool.add(s));
    (b.keywords || []).forEach((k) => pool.add(k));
  });
  const q = query.trim().toLowerCase();
  const list = Array.from(pool);
  if (!q) return list.slice(0, 6);
  const partial = list.filter(
    (item) =>
      item.toLowerCase().includes(q.slice(0, Math.max(2, Math.floor(q.length / 2)))) ||
      q.includes(item.toLowerCase())
  );
  return (partial.length > 0 ? partial : list).slice(0, 6);
}

export function getIncompleteMetadataFields(book: Book): string[] {
  const missing: string[] = [];
  if (!book.publisher?.trim()) missing.push('Penerbit');
  if (!book.language?.trim()) missing.push('Bahasa');
  if (!book.collectionType?.trim()) missing.push('Jenis Koleksi');
  if (!book.subcategory?.trim()) missing.push('Subkategori');
  if (!book.classification?.trim()) missing.push('Klasifikasi');
  if (!book.callNumber?.trim()) missing.push('Nomor Panggil');
  if (!book.subjects || book.subjects.length === 0) missing.push('Subjek');
  if (!book.keywords || book.keywords.length === 0) missing.push('Kata Kunci');
  return missing;
}

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const csvContent = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
  ].join('\n');
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
