import { useMemo, useState } from 'react';
import { BookOpen, Heart, LogIn, Search, Trash2 } from 'lucide-react';
import type { Book, FavoriteItem } from '../types';
import { formatTanggalId, toMillis } from '../utils/formatters';
import { BookCoverImage } from './BookCoverImage';

interface FavoritesViewProps {
  isSignedIn: boolean;
  favorites: FavoriteItem[];
  books: Book[];
  loading: boolean;
  onSignIn: () => void;
  onGoToCatalog: () => void;
  onRemoveFavorite: (book: Book | FavoriteItem) => Promise<void>;
  onOpenDetail: (book: Book) => void;
}

export function FavoritesView({
  isSignedIn,
  favorites,
  books,
  loading,
  onSignIn,
  onGoToCatalog,
  onRemoveFavorite,
  onOpenDetail,
}: FavoritesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'title_asc' | 'author_asc' | 'available'>('newest');
  const [busyId, setBusyId] = useState<string | null>(null);

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  const enriched = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = favorites
      .map((fav) => ({
        fav,
        book: bookMap.get(fav.bookId) || null,
      }))
      .filter(({ fav, book }) => {
        if (!q) return true;
        const text = `${book?.title || fav.bookTitle} ${book?.author || fav.bookAuthor} ${book?.category || fav.bookCategory}`.toLowerCase();
        return text.includes(q);
      });

    list.sort((a, b) => {
      if (sortBy === 'title_asc') {
        return (a.book?.title || a.fav.bookTitle).localeCompare(b.book?.title || b.fav.bookTitle, 'id');
      }
      if (sortBy === 'author_asc') {
        return (a.book?.author || a.fav.bookAuthor).localeCompare(b.book?.author || b.fav.bookAuthor, 'id');
      }
      if (sortBy === 'available') {
        return (b.book?.availableCopies || 0) - (a.book?.availableCopies || 0);
      }
      return toMillis(b.fav.createdAt) - toMillis(a.fav.createdAt);
    });

    return list;
  }, [favorites, bookMap, searchQuery, sortBy]);

  if (!isSignedIn) {
    return (
      <section className="max-w-3xl mx-auto py-16 px-6 text-center space-y-4 bg-white border border-[#DCE7EE] rounded-xl">
        <Heart className="w-8 h-8 text-[#B91C1C] mx-auto" />
        <h2 className="text-2xl font-semibold text-[#0F2740]">Koleksi Favorit Pribadi</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Masuk ke akun anggota Tatang Lib untuk menyimpan buku kesukaan Anda dan mengaksesnya kapan saja di semua perangkat.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#0369A1] text-white rounded-lg hover:bg-[#075985]"
        >
          <LogIn className="w-4 h-4" />
          Masuk Anggota
        </button>
      </section>
    );
  }

  const handleRemove = async (fav: FavoriteItem, book: Book | null) => {
    setBusyId(fav.id);
    try {
      await onRemoveFavorite(book || fav);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#CBE0EE] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Daftar Simpanan Pribadi
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
            Koleksi Favorit ({favorites.length})
          </h2>
          <p className="text-sm text-slate-600">
            Buku yang Anda tandai dengan ikon hati tersimpan secara pribadi pada akun Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari di favorit..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Urutkan koleksi favorit"
            className="px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
          >
            <option value="newest">Terbaru Disimpan</option>
            <option value="title_asc">Judul (A–Z)</option>
            <option value="author_asc">Penulis (A–Z)</option>
            <option value="available">Ketersediaan Terbanyak</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-80 bg-white border border-[#DCE7EE] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : favorites.length === 0 ? (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center space-y-3">
          <Heart className="w-8 h-8 text-[#7DD3FC] mx-auto" />
          <h3 className="text-lg font-semibold text-[#0F2740]">
            Belum ada buku di koleksi favorit Anda
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Klik ikon hati pada kartu atau halaman detail buku di katalog untuk menyimpan judul yang ingin Anda baca.
          </p>
          <button
            type="button"
            onClick={onGoToCatalog}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg"
          >
            Jelajahi Katalog
          </button>
        </div>
      ) : enriched.length === 0 ? (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-10 text-center text-sm text-slate-500">
          Tidak ada buku favorit yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {enriched.map(({ fav, book }) => {
            const title = book?.title || fav.bookTitle;
            const author = book?.author || fav.bookAuthor;
            const category = book?.category || fav.bookCategory;
            const coverUrl = book?.coverUrl || fav.bookCoverUrl;
            const isAvailable = book ? book.availableCopies > 0 : false;

            return (
              <article
                key={fav.id}
                className="bg-white border border-[#DCE7EE] rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <button
                    type="button"
                    disabled={!book}
                    onClick={() => book && onOpenDetail(book)}
                    className="w-full block aspect-[3/4] bg-[#EFF7FC] border-b border-[#DCE7EE] overflow-hidden text-left"
                  >
                    <BookCoverImage src={coverUrl} title={title} author={author} />
                  </button>
                  <div className="p-4 space-y-1.5">
                    <p className="text-xs text-[#0369A1] font-medium">{category}</p>
                    <h3 className="text-base font-semibold text-[#0F2740] leading-snug line-clamp-2">
                      {title}
                    </h3>
                    <p className="text-xs text-slate-600">{author}</p>
                    <p
                      className={`text-xs font-mono tabular-nums pt-1 ${
                        !book
                          ? 'text-slate-400'
                          : isAvailable
                            ? 'text-emerald-800'
                            : 'text-[#B91C1C]'
                      }`}
                    >
                      {!book
                        ? 'Tidak lagi di katalog'
                        : isAvailable
                          ? `Tersedia ${book.availableCopies}/${book.totalCopies}`
                          : 'Sedang habis'}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-400">
                      Disimpan {formatTanggalId(fav.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 border-t border-[#EBF2F7] flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!book}
                    onClick={() => book && onOpenDetail(book)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0369A1] hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 rounded-lg"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Detail
                  </button>
                  <button
                    type="button"
                    disabled={busyId === fav.id}
                    onClick={() => handleRemove(fav, book)}
                    aria-label={`Hapus ${title} dari favorit`}
                    className="p-2 text-[#B91C1C] bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
