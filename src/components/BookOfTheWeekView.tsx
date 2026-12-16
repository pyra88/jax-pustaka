import { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  Heart,
  Sparkles,
  Star,
} from 'lucide-react';
import type { Book, BookOfTheWeek, BookReservation, Loan } from '../types';
import { getBookOfWeekPeriodInfo, pickCurrentBookOfWeek } from '../utils/phaseTwo';
import { RESERVATION_STATUS_META, todayIsoDate } from '../utils/readingStats';
import { BookCoverImage } from './BookCoverImage';

interface BookOfTheWeekBannerProps {
  item: BookOfTheWeek | null;
  book: Book | null;
  rating?: { avg: number; count: number };
  onOpenPage: (item: BookOfTheWeek) => void;
  onOpenDetail: (book: Book) => void;
}

export function BookOfTheWeekBanner({
  item,
  book,
  rating,
  onOpenPage,
  onOpenDetail,
}: BookOfTheWeekBannerProps) {
  if (!item || !book) return null;
  const periodInfo = getBookOfWeekPeriodInfo(item, todayIsoDate());

  return (
    <section className="bg-[#0F2740] text-[#FAF6EE] rounded-xl overflow-hidden border border-[#1E3A5F]">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-6 lg:p-8 items-center">
        <div className="md:col-span-3 lg:col-span-2">
          <button
            type="button"
            onClick={() => onOpenPage(item)}
            className="w-32 md:w-full aspect-[3/4] rounded-lg overflow-hidden border border-white/20 block mx-auto"
          >
            <BookCoverImage src={book.coverUrl} title={book.title} author={book.author} />
          </button>
        </div>

        <div className="md:col-span-9 lg:col-span-10 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
            <Sparkles className="w-3.5 h-3.5 text-[#FCA5A5]" />
            <span>Book of the Week</span>
            <span aria-hidden="true" className="text-white/30">
              ·
            </span>
            <span className="text-[#FAF6EE]/80">
              {item.weekStartDate} – {item.weekEndDate}
            </span>
            <span aria-hidden="true" className="text-white/30">
              ·
            </span>
            <span className="inline-flex items-center gap-1 normal-case text-[#FDE68A]">
              <Clock className="w-3 h-3" />
              {periodInfo.label}
            </span>
          </div>

          <h3 className="text-xl sm:text-2xl font-semibold leading-snug">{item.headline}</h3>
          <p className="text-sm text-[#E0F2FE]/90 max-w-3xl leading-relaxed line-clamp-2">
            {item.curatorNote}
          </p>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#E0F2FE]">
            <span className="font-semibold text-white">{book.title}</span>
            <span aria-hidden="true" className="text-white/30">
              ·
            </span>
            <span>{book.author}</span>
            {book.publisher && (
              <>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span>{book.publisher}</span>
              </>
            )}
            <span aria-hidden="true" className="text-white/30">
              ·
            </span>
            <span className="font-mono">
              {book.availableCopies > 0
                ? `Tersedia ${book.availableCopies}/${book.totalCopies}`
                : 'Stok habis'}
            </span>
            {rating && rating.count > 0 && (
              <>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {rating.avg.toFixed(1)}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenPage(item)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F2740] bg-[#FAF6EE] hover:bg-white rounded-lg transition-colors"
            >
              Baca Sorotan Kurator
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onOpenDetail(book)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#0284C7] rounded-lg transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Lihat Detail Buku
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

interface BookOfTheWeekViewProps {
  items: BookOfTheWeek[];
  books: Book[];
  myFavoriteBookIds: Set<string>;
  activeLoanByBookId: Map<string, Loan>;
  activeReservationByBookId: Map<string, BookReservation>;
  ratingSummary: Map<string, { avg: number; count: number }>;
  isSuspended: boolean;
  onOpenDetail: (book: Book) => void;
  onBorrowBook: (book: Book) => void;
  onOpenReader: (loan: Loan) => void;
  onToggleFavorite: (book: Book) => Promise<void>;
  onReserveBook: (book: Book) => void;
  onSelectArchiveItem: (item: BookOfTheWeek) => void;
}

export function BookOfTheWeekView({
  items,
  books,
  myFavoriteBookIds,
  activeLoanByBookId,
  activeReservationByBookId,
  ratingSummary,
  isSuspended,
  onOpenDetail,
  onBorrowBook,
  onOpenReader,
  onToggleFavorite,
  onReserveBook,
  onSelectArchiveItem,
}: BookOfTheWeekViewProps) {
  const today = todayIsoDate();
  const bookById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const current = useMemo(() => pickCurrentBookOfWeek(items, today), [items, today]);
  const currentBook = current ? bookById.get(current.bookId) || null : null;
  const currentRating = currentBook ? ratingSummary.get(currentBook.id) : undefined;
  const activeLoan = currentBook ? activeLoanByBookId.get(currentBook.id) : undefined;
  const activeReservation = currentBook
    ? activeReservationByBookId.get(currentBook.id)
    : undefined;
  const isFav = currentBook ? myFavoriteBookIds.has(currentBook.id) : false;
  const periodInfo = current ? getBookOfWeekPeriodInfo(current, today) : null;

  const archive = useMemo(
    () =>
      items
        .filter((i) => i.id !== current?.id)
        .sort((a, b) => b.weekStartDate.localeCompare(a.weekStartDate)),
    [items, current?.id]
  );

  return (
    <section className="space-y-10">
      <div className="border-b border-[#CBE0EE] pb-5 space-y-1">
        <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
          Sorotan Redaksi Mingguan
        </p>
        <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
          Book of the Week
        </h2>
        <p className="text-sm text-slate-600">
          Satu judul pilihan langsung dari katalog Tatang Lib setiap minggu lengkap dengan sinopsis, alasan kurator, ketersediaan, dan arsip minggu sebelumnya.
        </p>
      </div>

      {!current || !currentBook ? (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center text-sm text-slate-500">
          Belum ada Buku Pilihan Minggu Ini yang aktif atau buku tidak ditemukan dalam katalog.
        </div>
      ) : (
        <article className="bg-white border border-[#CBE0EE] rounded-xl p-6 lg:p-8 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-4 space-y-3">
            <div className="aspect-[3/4] rounded-xl overflow-hidden border border-[#DCE7EE] bg-[#EFF7FC]">
              <BookCoverImage
                src={currentBook.coverUrl}
                title={currentBook.title}
                author={currentBook.author}
              />
            </div>
            <div className="bg-[#FAF6EE] border border-[#DCE7EE] rounded-lg p-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between font-mono text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#0284C7]" />
                  {current.weekStartDate} – {current.weekEndDate}
                </span>
              </div>
              <div className="flex items-center justify-between">
                {periodInfo && (
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      periodInfo.status === 'active'
                        ? 'text-emerald-800'
                        : periodInfo.status === 'upcoming'
                          ? 'text-[#0369A1]'
                          : 'text-slate-500'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    {periodInfo.label}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 font-mono text-slate-500">
                  <Eye className="w-3.5 h-3.5" />
                  {current.viewCount} views
                </span>
              </div>
            </div>
          </div>

          <div className="md:col-span-8 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono uppercase tracking-wider text-[#B91C1C] font-semibold">
                  Pilihan Utama Minggu Ini
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="text-[#0369A1] font-medium">{currentBook.category}</span>
                {currentRating && currentRating.count > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#0F2740]">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      {currentRating.avg.toFixed(1)} ({currentRating.count})
                    </span>
                  </>
                )}
              </div>
              <h3 className="text-2xl lg:text-3xl font-semibold text-[#0F2740] leading-snug">
                {current.headline}
              </h3>
              <p className="text-base font-semibold text-[#0F2740]">{currentBook.title}</p>

              {/* Metadata grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                <div className="bg-[#FAF6EE] border border-[#DCE7EE] rounded-lg px-3 py-2">
                  <p className="text-slate-500">Penulis</p>
                  <p className="font-medium text-[#0F2740] mt-0.5">{currentBook.author}</p>
                </div>
                <div className="bg-[#FAF6EE] border border-[#DCE7EE] rounded-lg px-3 py-2">
                  <p className="text-slate-500">Penerbit</p>
                  <p className="font-medium text-[#0F2740] mt-0.5">
                    {currentBook.publisher || 'Tatang Lib Press'}
                  </p>
                </div>
                <div className="bg-[#FAF6EE] border border-[#DCE7EE] rounded-lg px-3 py-2">
                  <p className="text-slate-500">Tahun Terbit</p>
                  <p className="font-mono font-medium text-[#0F2740] mt-0.5">{currentBook.year}</p>
                </div>
                <div className="bg-[#FAF6EE] border border-[#DCE7EE] rounded-lg px-3 py-2">
                  <p className="text-slate-500">Ketersediaan</p>
                  <p
                    className={`font-mono font-semibold mt-0.5 ${
                      currentBook.availableCopies > 0 ? 'text-emerald-800' : 'text-[#B91C1C]'
                    }`}
                  >
                    {currentBook.availableCopies > 0
                      ? `${currentBook.availableCopies}/${currentBook.totalCopies} salinan`
                      : 'Stok habis'}
                  </p>
                </div>
              </div>
            </div>

            {/* Book Synopsis */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#0F2740]">Sinopsis Buku</p>
              <p className="text-sm text-slate-600 leading-relaxed">{currentBook.synopsis}</p>
            </div>

            {/* Curator Note / Alasan Pemilihan */}
            <div className="bg-[#EFF7FC] border border-[#CBE0EE] rounded-xl p-5 space-y-2">
              <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
                Alasan Buku Dipilih &amp; Catatan Kurator
              </p>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {current.curatorNote}
              </p>
            </div>

            {current.highlightPoints.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F2740]">Poin Sorotan:</p>
                <ul className="space-y-1.5">
                  {current.highlightPoints.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#EBF2F7]">
              {activeLoan ? (
                <button
                  type="button"
                  onClick={() => onOpenReader(activeLoan)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F2740] hover:bg-[#193A5C] rounded-lg"
                >
                  <BookOpen className="w-4 h-4" />
                  Lanjutkan Baca (Hal. {activeLoan.lastReadPage})
                </button>
              ) : (
                <button
                  type="button"
                  disabled={currentBook.availableCopies < 1 || isSuspended}
                  onClick={() => onBorrowBook(currentBook)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 rounded-lg"
                >
                  <BookOpen className="w-4 h-4" />
                  {currentBook.availableCopies < 1 ? 'Stok Habis' : 'Pinjam & Baca PDF'}
                </button>
              )}

              <button
                type="button"
                onClick={() => onOpenDetail(currentBook)}
                className="px-4 py-2.5 text-xs font-semibold text-[#0F2740] bg-white border border-[#CBE0EE] hover:bg-[#EFF7FC] rounded-lg"
              >
                Lihat Detail
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(currentBook)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg border ${
                  isFav
                    ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                    : 'bg-white border-[#CBE0EE] text-[#0F2740] hover:bg-[#EFF7FC]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-[#B91C1C]' : ''}`} />
                {isFav ? 'Tersimpan' : 'Tambahkan ke Favorit'}
              </button>

              {activeReservation ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0369A1] bg-[#EFF7FC] border border-[#BAE6FD] rounded-lg">
                  <CalendarClock className="w-3.5 h-3.5" />
                  Reservasi: {RESERVATION_STATUS_META[activeReservation.status].label}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={isSuspended}
                  onClick={() => onReserveBook(currentBook)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#0F2740] bg-[#FAF6EE] border border-[#CBE0EE] hover:bg-[#EFF7FC] disabled:opacity-50 rounded-lg"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-[#0284C7]" />
                  Reservasi Buku
                </button>
              )}
            </div>
          </div>
        </article>
      )}

      {/* Archive */}
      {archive.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-[#0F2740]">Arsip Book of the Week Sebelumnya</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {archive.map((item) => {
              const b = bookById.get(item.bookId);
              if (!b) return null;
              const info = getBookOfWeekPeriodInfo(item, today);
              return (
                <article
                  key={item.id}
                  className="bg-white border border-[#DCE7EE] rounded-xl p-4 flex gap-4"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectArchiveItem(item);
                      onOpenDetail(b);
                    }}
                    className="w-20 aspect-[3/4] rounded-md overflow-hidden border border-[#DCE7EE] shrink-0"
                  >
                    <BookCoverImage src={b.coverUrl} title={b.title} author={b.author} />
                  </button>
                  <div className="min-w-0 flex flex-col justify-between gap-2">
                    <div className="space-y-1">
                      <p className="text-[11px] font-mono text-slate-500">
                        {item.weekStartDate} – {item.weekEndDate}
                      </p>
                      <h4 className="text-sm font-semibold text-[#0F2740] line-clamp-2">
                        {item.headline}
                      </h4>
                      <p className="text-xs text-[#0369A1] font-medium truncate">{b.title}</p>
                      <p className="text-[11px] text-slate-500">{info.label}</p>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 inline-flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {item.viewCount} views
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
