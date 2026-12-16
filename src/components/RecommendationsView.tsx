import { useMemo, useState } from 'react';
import {
  Compass,
  EyeOff,
  Flame,
  Heart,
  RotateCcw,
  Sparkles,
  Star,
  ThumbsUp,
} from 'lucide-react';
import type {
  Book,
  BookRecommendation,
  BookReview,
  CategoryConfig,
  FavoriteItem,
  Loan,
  ReadingListEntry,
  ReadingLog,
  RecommendationEvent,
  RecommendationEventSource,
  RecommendationPref,
} from '../types';
import {
  computePersonalizedRecommendations,
  computePopularBooks,
} from '../utils/phaseTwo';
import { todayIsoDate } from '../utils/readingStats';
import { BookCoverImage } from './BookCoverImage';

interface RecommendationsViewProps {
  isSignedIn: boolean;
  books: Book[];
  categories: CategoryConfig[];
  curatedRecommendations: BookRecommendation[];
  prefs: RecommendationPref | null;
  favorites: FavoriteItem[];
  myFavoriteBookIds: Set<string>;
  loans: Loan[];
  readingList: ReadingListEntry[];
  readingLogs: ReadingLog[];
  myReviews: BookReview[];
  ratingSummary: Map<string, { avg: number; count: number }>;
  popularity: Map<string, number>;
  recEvents: RecommendationEvent[];
  onSignIn: () => void;
  onOpenDetail: (book: Book, source: RecommendationEventSource, recommendationId?: string) => void;
  onToggleFavorite: (book: Book, source: RecommendationEventSource) => Promise<void>;
  onDismissBook: (book: Book) => Promise<void>;
  onResetDismissed: () => Promise<void>;
  onTogglePreferredCategory: (categoryName: string) => Promise<void>;
}

export function RecommendationsView({
  isSignedIn,
  books,
  categories,
  curatedRecommendations,
  prefs,
  favorites,
  myFavoriteBookIds,
  loans,
  readingList,
  readingLogs,
  myReviews,
  ratingSummary,
  popularity,
  recEvents,
  onSignIn,
  onOpenDetail,
  onToggleFavorite,
  onDismissBook,
  onResetDismissed,
  onTogglePreferredCategory,
}: RecommendationsViewProps) {
  const today = todayIsoDate();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const bookById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const preferredSet = useMemo(
    () => new Set(prefs?.preferredCategories || []),
    [prefs?.preferredCategories]
  );
  const dismissedCount = prefs?.dismissedBookIds?.length || 0;

  const hasPersonalSignal =
    preferredSet.size > 0 || favorites.length > 0 || readingList.length > 0 || myReviews.length > 0;

  const personalized = useMemo(
    () =>
      computePersonalizedRecommendations({
        books,
        prefs,
        favorites,
        readingList,
        readingLogs,
        myReviews,
        ratingSummary,
        popularity,
      }).slice(0, 8),
    [books, prefs, favorites, readingList, readingLogs, myReviews, ratingSummary, popularity]
  );

  const activeCurated = useMemo(() => {
    return curatedRecommendations
      .filter(
        (r) =>
          r.isActive &&
          r.startDate <= today &&
          r.endDate >= today &&
          bookById.has(r.bookId)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [curatedRecommendations, today, bookById]);

  const curatedGroups = useMemo(() => {
    const map = new Map<string, BookRecommendation[]>();
    activeCurated.forEach((rec) => {
      const list = map.get(rec.groupTitle) || [];
      list.push(rec);
      map.set(rec.groupTitle, list);
    });
    return Array.from(map.entries());
  }, [activeCurated]);

  const popularBooks = useMemo(
    () =>
      computePopularBooks({
        books,
        loans,
        favorites,
        ratingSummary,
        recEvents,
      }).slice(0, 4),
    [books, loans, favorites, ratingSummary, recEvents]
  );

  const allCategoryNames = useMemo(() => {
    const set = new Set<string>();
    categories.forEach((c) => set.add(c.name));
    books.forEach((b) => set.add(b.category));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [categories, books]);

  const categoryBooks = useMemo(() => {
    const filtered =
      selectedCategory === 'all'
        ? books
        : books.filter((b) => b.category === selectedCategory);
    return filtered.slice(0, 8);
  }, [books, selectedCategory]);

  const handleDismiss = async (book: Book) => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setBusyId(book.id);
    try {
      await onDismissBook(book);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#CBE0EE] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Kurasi &amp; Personalisasi Tatang Lib
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
            Rekomendasi Buku
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            Temukan bacaan relevan berdasarkan minat kategori, koleksi favorit, riwayat membaca, ulasan Anda, serta pilihan kurator perpustakaan.
          </p>
        </div>

        {isSignedIn && dismissedCount > 0 && (
          <button
            type="button"
            onClick={() => onResetDismissed()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#0284C7]" />
            Pulihkan {dismissedCount} buku yang disembunyikan
          </button>
        )}
      </div>

      {/* Category Interest Selector */}
      <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F2740]">
            <Compass className="w-4 h-4 text-[#0284C7]" />
            <span>Pilih Kategori yang Anda Minati</span>
          </div>
          {!isSignedIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="text-xs font-semibold text-[#0369A1] hover:underline"
            >
              Masuk untuk menyimpan minat
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500">
          {hasPersonalSignal
            ? 'Preferensi ini langsung menyesuaikan urutan rekomendasi personal Anda tanpa layanan AI eksternal.'
            : 'Belum memiliki riwayat membaca? Pilih satu atau beberapa kategori di bawah agar rekomendasi langsung terasa relevan.'}
        </p>
        <div className="flex flex-wrap gap-2">
          {allCategoryNames.map((cat) => {
            const selected = preferredSet.has(cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  if (!isSignedIn) onSignIn();
                  else onTogglePreferredCategory(cat);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  selected
                    ? 'bg-[#0369A1] text-white border-[#0369A1]'
                    : 'bg-[#FAF6EE] text-[#0F2740] border-[#CBE0EE] hover:bg-[#EFF7FC]'
                }`}
              >
                {selected ? '✓ ' : ''}
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Personalized Recommendations */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-0.5">
            <h3 className="text-lg font-semibold text-[#0F2740] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0284C7]" />
              {hasPersonalSignal ? 'Rekomendasi Untuk Anda' : 'Mulai Jelajahi Koleksi Pilihan'}
            </h3>
            <p className="text-xs text-slate-500">
              {hasPersonalSignal
                ? 'Disusun otomatis dari kategori favorit, daftar baca, log membaca, dan ulasan Anda.'
                : 'Menampilkan koleksi terbaik dan populer sembari Anda membangun riwayat baca pribadi.'}
            </p>
          </div>
        </div>

        {personalized.length === 0 ? (
          <div className="bg-white border border-[#DCE7EE] rounded-xl p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#0F2740]">
              Semua buku pada daftar ini sedang Anda sembunyikan
            </p>
            <button
              type="button"
              onClick={() => onResetDismissed()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] rounded-lg hover:bg-[#075985]"
            >
              Tampilkan Kembali Rekomendasi
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {personalized.map(({ book, reason }) => {
              const isFav = myFavoriteBookIds.has(book.id);
              const rating = ratingSummary.get(book.id);
              return (
                <article
                  key={book.id}
                  className="bg-white border border-[#DCE7EE] hover:border-[#93C5E8] rounded-xl overflow-hidden flex flex-col justify-between transition-colors"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(book, 'personalized')}
                      className="w-full aspect-[3/4] bg-[#EFF7FC] border-b border-[#DCE7EE] block overflow-hidden"
                    >
                      <BookCoverImage src={book.coverUrl} title={book.title} author={book.author} />
                    </button>
                    <div className="p-4 space-y-2">
                      <p className="text-[11px] font-medium text-[#0369A1] leading-snug">
                        {reason}
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(book, 'personalized')}
                        className="text-left block w-full"
                      >
                        <h4 className="text-sm font-semibold text-[#0F2740] hover:text-[#0369A1] line-clamp-2">
                          {book.title}
                        </h4>
                      </button>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span className="truncate">{book.author}</span>
                        {rating && rating.count > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-[#0F2740]">
                              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                              {rating.avg.toFixed(1)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="px-4 pb-4 pt-2 border-t border-[#EBF2F7] space-y-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(book, 'personalized')}
                        className="flex-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg transition-colors"
                      >
                        Lihat Detail
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(book, 'personalized')}
                        aria-label={isFav ? 'Hapus dari favorit' : 'Tambah ke favorit'}
                        className={`p-1.5 rounded-lg border transition-colors ${
                          isFav
                            ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                            : 'bg-white border-[#CBE0EE] text-slate-600 hover:text-[#B91C1C]'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isFav ? 'fill-[#B91C1C]' : ''}`} />
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === book.id}
                      onClick={() => handleDismiss(book)}
                      className="w-full inline-flex items-center justify-center gap-1 text-[11px] text-slate-500 hover:text-[#B91C1C] transition-colors py-1"
                    >
                      <EyeOff className="w-3 h-3" />
                      Tidak tertarik
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Admin Curated Groups */}
      {curatedGroups.length > 0 && (
        <div className="space-y-6">
          {curatedGroups.map(([groupTitle, items]) => (
            <div key={groupTitle} className="space-y-4">
              <div className="border-l-4 border-[#0284C7] pl-3">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#0369A1]">
                  Kurasi Administrator
                </p>
                <h3 className="text-lg font-semibold text-[#0F2740]">{groupTitle}</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {items.map((rec) => {
                  const book = bookById.get(rec.bookId);
                  if (!book) return null;
                  const isFav = myFavoriteBookIds.has(book.id);
                  return (
                    <article
                      key={rec.id}
                      className="bg-white border border-[#DCE7EE] rounded-xl p-4 flex gap-4"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenDetail(book, 'curated', rec.id)}
                        className="w-24 aspect-[3/4] rounded-lg overflow-hidden border border-[#DCE7EE] shrink-0"
                      >
                        <BookCoverImage src={book.coverUrl} title={book.title} author={book.author} />
                      </button>
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        <div className="space-y-1">
                          <p className="text-[11px] font-mono text-[#0369A1]">{book.category}</p>
                          <h4 className="text-sm font-semibold text-[#0F2740] line-clamp-2">
                            {book.title}
                          </h4>
                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                            {rec.reason}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onOpenDetail(book, 'curated', rec.id)}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg"
                          >
                            Lihat Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(book, 'curated')}
                            aria-label="Simpan ke favorit"
                            className={`p-1.5 rounded-lg border ${
                              isFav
                                ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                                : 'bg-white border-[#CBE0EE] text-slate-600'
                            }`}
                          >
                            <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-[#B91C1C]' : ''}`} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3. Popular Books (Real Interaction Metrics) */}
      <div className="space-y-4">
        <div className="space-y-0.5">
          <h3 className="text-lg font-semibold text-[#0F2740] flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#B91C1C]" />
            Buku Populer di Tatang Lib
          </h3>
          <p className="text-xs text-slate-500">
            Dihitung langsung dari data nyata peminjaman, favorit, ulasan pembaca, dan pembukaan rekomendasi.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {popularBooks.map(({ book, loanCount, favoriteCount, recClickCount, ratingAvg, ratingCount }) => (
            <article
              key={book.id}
              className="bg-white border border-[#DCE7EE] rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex gap-3.5">
                <button
                  type="button"
                  onClick={() => onOpenDetail(book, 'popular')}
                  className="w-16 aspect-[3/4] rounded-md overflow-hidden border border-[#DCE7EE] shrink-0"
                >
                  <BookCoverImage src={book.coverUrl} title={book.title} author={book.author} />
                </button>
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-medium text-[#0369A1]">{book.category}</p>
                  <button
                    type="button"
                    onClick={() => onOpenDetail(book, 'popular')}
                    className="text-left block w-full"
                  >
                    <h4 className="text-sm font-semibold text-[#0F2740] hover:text-[#0369A1] line-clamp-2">
                      {book.title}
                    </h4>
                  </button>
                  <p className="text-xs text-slate-500 truncate">{book.author}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 border-t border-[#EBF2F7] pt-2.5">
                <span className="inline-flex items-center gap-1">
                  <ThumbsUp className="w-3 h-3 text-[#0284C7]" />
                  {loanCount} pinjam · {favoriteCount} fav · {recClickCount} klik
                </span>
                {ratingCount > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[#0F2740] font-semibold">
                    <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                    {ratingAvg.toFixed(1)}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* 4. Category Recommendations */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-[#0F2740]">Jelajahi per Kategori</h3>
            <p className="text-xs text-slate-500">Pilih kategori untuk melihat buku pilihan sesuai bidang kajian.</p>
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-[#CBE0EE] rounded-lg text-[#0F2740] focus:outline-none focus:border-[#0284C7]"
          >
            <option value="all">Semua Kategori</option>
            {allCategoryNames.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {categoryBooks.map((book) => {
            const isFav = myFavoriteBookIds.has(book.id);
            return (
              <article
                key={book.id}
                className="bg-white border border-[#DCE7EE] rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(book, 'category')}
                    className="w-14 aspect-[3/4] rounded-md overflow-hidden border border-[#DCE7EE] shrink-0"
                  >
                    <BookCoverImage src={book.coverUrl} title={book.title} author={book.author} />
                  </button>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] text-[#0369A1] font-medium">{book.category}</p>
                    <h4 className="text-sm font-semibold text-[#0F2740] line-clamp-2">{book.title}</h4>
                    <p className="text-xs text-slate-500 truncate">{book.author}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-[#EBF2F7]">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(book, 'category')}
                    className="flex-1 px-3 py-1.5 text-xs font-medium text-[#0369A1] bg-[#EFF7FC] border border-[#CBE0EE] hover:bg-[#E0F2FE] rounded-lg"
                  >
                    Lihat Detail
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(book, 'category')}
                    aria-label="Toggle favorit"
                    className={`p-1.5 rounded-lg border ${
                      isFav
                        ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                        : 'bg-white border-[#CBE0EE] text-slate-600'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-[#B91C1C]' : ''}`} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
