import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Flag,
  Heart,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Book,
  BookReservation,
  BookReview,
  Loan,
  ReadingListEntry,
  ReadingStatus,
  ReviewReport,
} from '../types';
import { formatTanggalId } from '../utils/formatters';
import { RESERVATION_STATUS_META } from '../utils/readingStats';
import { BookCoverImage } from './BookCoverImage';

interface BookDetailModalProps {
  book: Book | null;
  currentUserId: string | null;
  isSuspended: boolean;
  isFavorite: boolean;
  favoriteCount: number;
  activeLoan: Loan | null;
  activeReservation: BookReservation | null;
  readingEntry: ReadingListEntry | null;
  reviews: BookReview[];
  myReports: ReviewReport[];
  onClose: () => void;
  onRequireLogin: () => void;
  onToggleFavorite: (book: Book) => Promise<void>;
  onBorrowClick: (book: Book) => void;
  onOpenReader: (loan: Loan) => void;
  onCreateReservation: (book: Book, notes: string) => Promise<void>;
  onCancelReservation: (reservation: BookReservation) => Promise<void>;
  onUpdateReadingStatus: (book: Book, status: ReadingStatus) => Promise<void>;
  onSaveReview: (book: Book, rating: number, comment: string, isEdit: boolean) => Promise<void>;
  onDeleteReview: (review: BookReview) => Promise<void>;
  onReportReview: (review: BookReview, reason: string, details: string) => Promise<void>;
  similarBooks?: { book: Book; reason: string }[];
  onSelectSimilarBook?: (book: Book) => void;
}

const REPORT_REASONS = [
  'Spam atau promosi',
  'Bahasa tidak pantas',
  'Informasi menyesatkan',
  'Tidak relevan dengan buku',
  'Pelanggaran aturan komunitas',
];

const READING_STATUS_OPTIONS: { id: ReadingStatus; label: string }[] = [
  { id: 'want_to_read', label: 'Ingin Dibaca' },
  { id: 'reading', label: 'Sedang Dibaca' },
  { id: 'completed', label: 'Selesai Dibaca' },
];

export function BookDetailModal({
  book,
  currentUserId,
  isSuspended,
  isFavorite,
  favoriteCount,
  activeLoan,
  activeReservation,
  readingEntry,
  reviews,
  myReports,
  onClose,
  onRequireLogin,
  onToggleFavorite,
  onBorrowClick,
  onOpenReader,
  onCreateReservation,
  onCancelReservation,
  onUpdateReadingStatus,
  onSaveReview,
  onDeleteReview,
  onReportReview,
  similarBooks = [],
  onSelectSimilarBook,
}: BookDetailModalProps) {
  const [favBusy, setFavBusy] = useState(false);
  const [resNote, setResNote] = useState('');
  const [showResForm, setShowResForm] = useState(false);
  const [resBusy, setResBusy] = useState(false);
  const [resMsg, setResMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [shelfBusy, setShelfBusy] = useState(false);

  // Review state
  const myReview = useMemo(
    () => (currentUserId ? reviews.find((r) => r.userId === currentUserId) || null : null),
    [reviews, currentUserId]
  );
  const visibleReviews = useMemo(
    () =>
      reviews.filter(
        (r) => r.moderationStatus === 'approved' || (currentUserId && r.userId === currentUserId)
      ),
    [reviews, currentUserId]
  );
  const avgRating = useMemo(() => {
    const approved = reviews.filter((r) => r.moderationStatus === 'approved');
    if (approved.length === 0) return 0;
    return approved.reduce((sum, r) => sum + r.rating, 0) / approved.length;
  }, [reviews]);

  const approvedCount = useMemo(
    () => reviews.filter((r) => r.moderationStatus === 'approved').length,
    [reviews]
  );

  const [editingReview, setEditingReview] = useState(false);
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewMsg, setReviewMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [reportTarget, setReportTarget] = useState<BookReview | null>(null);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [reportBusy, setReportBusy] = useState(false);

  if (!book) return null;

  const isOut = book.availableCopies < 1;
  const reportedReviewIds = new Set(myReports.map((r) => r.reviewId));

  const handleFavClick = async () => {
    if (!currentUserId) {
      onRequireLogin();
      return;
    }
    setFavBusy(true);
    try {
      await onToggleFavorite(book);
    } finally {
      setFavBusy(false);
    }
  };

  const handleReserveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireLogin();
      return;
    }
    setResBusy(true);
    setResMsg(null);
    try {
      await onCreateReservation(book, resNote.trim());
      setResNote('');
      setShowResForm(false);
      setResMsg({ type: 'ok', text: 'Permintaan reservasi berhasil diajukan.' });
    } catch (err) {
      setResMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengajukan reservasi.',
      });
    } finally {
      setResBusy(false);
    }
  };

  const handleCancelRes = async () => {
    if (!activeReservation) return;
    setResBusy(true);
    setResMsg(null);
    try {
      await onCancelReservation(activeReservation);
      setResMsg({ type: 'ok', text: 'Reservasi berhasil dibatalkan.' });
    } catch (err) {
      setResMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membatalkan reservasi.',
      });
    } finally {
      setResBusy(false);
    }
  };

  const handleShelfChange = async (status: ReadingStatus) => {
    if (!currentUserId) {
      onRequireLogin();
      return;
    }
    setShelfBusy(true);
    try {
      await onUpdateReadingStatus(book, status);
    } finally {
      setShelfBusy(false);
    }
  };

  const startEditMyReview = () => {
    if (!myReview) return;
    setRatingInput(myReview.rating);
    setCommentInput(myReview.comment);
    setEditingReview(true);
    setReviewMsg(null);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireLogin();
      return;
    }
    if (!commentInput.trim()) {
      setReviewMsg({ type: 'err', text: 'Tulis isi ulasan Anda terlebih dahulu.' });
      return;
    }
    setReviewBusy(true);
    setReviewMsg(null);
    try {
      const isEdit = Boolean(myReview);
      await onSaveReview(book, ratingInput, commentInput.trim(), isEdit);
      setEditingReview(false);
      if (!isEdit) setCommentInput('');
      setReviewMsg({
        type: 'ok',
        text: isEdit ? 'Ulasan Anda berhasil diperbarui.' : 'Ulasan Anda berhasil dipublikasikan.',
      });
    } catch (err) {
      setReviewMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan ulasan.',
      });
    } finally {
      setReviewBusy(false);
    }
  };

  const handleDeleteMyReview = async () => {
    if (!myReview) return;
    setReviewBusy(true);
    setReviewMsg(null);
    try {
      await onDeleteReview(myReview);
      setEditingReview(false);
      setCommentInput('');
      setRatingInput(5);
      setReviewMsg({ type: 'ok', text: 'Ulasan Anda telah dihapus.' });
    } catch (err) {
      setReviewMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus ulasan.',
      });
    } finally {
      setReviewBusy(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || !currentUserId) return;
    setReportBusy(true);
    setReviewMsg(null);
    try {
      await onReportReview(reportTarget, reportReason, reportDetails.trim());
      setReportTarget(null);
      setReportDetails('');
      setReviewMsg({
        type: 'ok',
        text: 'Laporan ulasan telah dikirim ke moderator administrator.',
      });
    } catch (err) {
      setReviewMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal melaporkan ulasan.',
      });
    } finally {
      setReportBusy(false);
    }
  };

  const resMeta = activeReservation ? RESERVATION_STATUS_META[activeReservation.status] : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2740]/65 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Detail buku ${book.title}`}
    >
      <div className="bg-[#FAF6EE] border border-[#CBE0EE] rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-lg my-auto">
        {/* Header */}
        <div className="bg-[#EFF7FC] border-b border-[#CBE0EE] px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
              Detail Koleksi · {book.category}
              {book.subcategory ? ` / ${book.subcategory}` : ''}
            </p>
            <h2 className="text-lg font-semibold text-[#0F2740] truncate">{book.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail buku"
            className="p-2 rounded-lg text-slate-600 hover:text-[#0F2740] hover:bg-white transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 p-6 space-y-8">
          {/* Book Overview Split */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4 space-y-3">
              <div className="aspect-[3/4] rounded-xl overflow-hidden border border-[#DCE7EE] bg-white">
                <BookCoverImage src={book.coverUrl} title={book.title} author={book.author} />
              </div>

              <button
                type="button"
                disabled={favBusy}
                onClick={handleFavClick}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border transition-colors ${
                  isFavorite
                    ? 'bg-red-50 border-red-200 text-[#B91C1C] hover:bg-red-100'
                    : 'bg-white border-[#CBE0EE] text-[#0F2740] hover:bg-[#EFF7FC]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFavorite ? 'fill-[#B91C1C] text-[#B91C1C]' : ''}`} />
                {isFavorite ? 'Tersimpan di Favorit' : 'Simpan ke Favorit'}
                {favoriteCount > 0 && (
                  <span className="font-mono tabular-nums text-[11px] opacity-80">
                    ({favoriteCount})
                  </span>
                )}
              </button>
            </div>

            <div className="md:col-span-8 space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0F2740]">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    <span className="font-mono tabular-nums">
                      {approvedCount > 0 ? avgRating.toFixed(1) : 'Belum ada rating'}
                    </span>
                    {approvedCount > 0 && (
                      <span className="font-normal text-slate-500">({approvedCount} ulasan)</span>
                    )}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className={isOut ? 'text-[#B91C1C] font-semibold' : 'text-emerald-800 font-medium'}>
                    {isOut
                      ? 'Semua salinan dipinjam'
                      : `Tersedia ${book.availableCopies}/${book.totalCopies}`}
                  </span>
                </div>

                <h3 className="text-2xl font-semibold text-[#0F2740] leading-snug">{book.title}</h3>
                <p className="text-sm font-medium text-slate-700">{book.author}</p>
                <p className="text-sm text-slate-600 leading-relaxed pt-1">{book.synopsis}</p>
              </div>

              {/* Bibliographic Metadata Table */}
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs border-y border-[#DCE7EE] py-4">
                <div>
                  <dt className="text-slate-500">ISBN</dt>
                  <dd className="font-mono tabular-nums text-[#0F2740] font-medium">{book.isbn}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Penerbit</dt>
                  <dd className="text-[#0F2740] font-medium">{book.publisher || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Tahun &amp; Halaman</dt>
                  <dd className="font-mono tabular-nums text-[#0F2740] font-medium">
                    {book.year} · {book.pageCount} hal
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Bahasa</dt>
                  <dd className="text-[#0F2740] font-medium">{book.language || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Jenis Koleksi</dt>
                  <dd className="text-[#0F2740] font-medium">{book.collectionType || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Klasifikasi / No. Panggil</dt>
                  <dd className="font-mono text-[#0F2740] font-medium">
                    {book.classification || '—'}
                    {book.callNumber ? ` · ${book.callNumber}` : ''}
                  </dd>
                </div>
              </dl>

              {((book.subjects && book.subjects.length > 0) ||
                (book.keywords && book.keywords.length > 0)) && (
                <div className="space-y-1 text-xs text-slate-600">
                  {book.subjects && book.subjects.length > 0 && (
                    <p>
                      <span className="font-semibold text-[#0F2740]">Subjek:</span>{' '}
                      {book.subjects.join(' · ')}
                    </p>
                  )}
                  {book.keywords && book.keywords.length > 0 && (
                    <p>
                      <span className="font-semibold text-[#0F2740]">Kata kunci:</span>{' '}
                      {book.keywords.join(' · ')}
                    </p>
                  )}
                </div>
              )}

              {/* Primary Actions: Borrow / Read + Reserve */}
              <div className="flex flex-wrap items-center gap-3">
                {activeLoan ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenReader(activeLoan);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F2740] hover:bg-[#193A5C] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4" />
                    Lanjutkan Baca (Hal. {activeLoan.lastReadPage})
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isOut || isSuspended}
                    onClick={() => {
                      if (!currentUserId) {
                        onRequireLogin();
                      } else {
                        onClose();
                        onBorrowClick(book);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4" />
                    {isSuspended ? 'Akun Ditangguhkan' : isOut ? 'Stok Habis' : 'Pinjam & Baca PDF'}
                  </button>
                )}

                {!activeReservation && (
                  <button
                    type="button"
                    disabled={isSuspended || resBusy}
                    onClick={() => {
                      if (!currentUserId) {
                        onRequireLogin();
                      } else {
                        setShowResForm((v) => !v);
                        setResMsg(null);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F2740] bg-white border border-[#CBE0EE] hover:bg-[#EFF7FC] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <CalendarClock className="w-4 h-4 text-[#0284C7]" />
                    Reservasi Buku
                  </button>
                )}
              </div>

              {/* Active Reservation Status Box */}
              {activeReservation && resMeta && (
                <div className={`border rounded-xl p-4 space-y-2 text-xs ${resMeta.bgClass}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`font-semibold ${resMeta.colorClass}`}>
                      Status Reservasi: {resMeta.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600">
                      Diajukan {formatTanggalId(activeReservation.createdAt, true)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-4 text-slate-700">
                    {activeReservation.queuePosition && activeReservation.queuePosition > 0 && (
                      <span className="font-mono tabular-nums">
                        Posisi antrean: <strong>#{activeReservation.queuePosition}</strong>
                      </span>
                    )}
                    {activeReservation.pickupDeadline && (
                      <span className="font-mono tabular-nums">
                        Batas ambil: <strong>{formatTanggalId(activeReservation.pickupDeadline, true)}</strong>
                      </span>
                    )}
                  </div>
                  {activeReservation.adminNote && (
                    <p className="text-slate-700">Catatan admin: {activeReservation.adminNote}</p>
                  )}
                  {activeReservation.status === 'pending' && (
                    <button
                      type="button"
                      disabled={resBusy}
                      onClick={handleCancelRes}
                      className="px-3 py-1.5 text-xs font-semibold text-[#B91C1C] bg-white border border-red-200 rounded-md hover:bg-red-50 transition-colors"
                    >
                      {resBusy ? 'Membatalkan...' : 'Batalkan Reservasi'}
                    </button>
                  )}
                </div>
              )}

              {/* Reservation Request Form */}
              {showResForm && !activeReservation && (
                <form
                  onSubmit={handleReserveSubmit}
                  className="bg-white border border-[#CBE0EE] rounded-xl p-4 space-y-3"
                >
                  <p className="text-xs font-semibold text-[#0F2740]">
                    Ajukan Reservasi untuk &ldquo;{book.title}&rdquo;
                  </p>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={resNote}
                    onChange={(e) => setResNote(e.target.value)}
                    placeholder="Catatan opsional (misalnya jadwal pengambilan atau keperluan riset)..."
                    className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={resBusy}
                      className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg disabled:opacity-50"
                    >
                      {resBusy ? 'Mengajukan...' : 'Kirim Permintaan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowResForm(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-[#0F2740]"
                    >
                      Batal
                    </button>
                  </div>
                </form>
              )}

              {resMsg && (
                <p
                  className={`text-xs rounded-lg px-3 py-2 border ${
                    resMsg.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {resMsg.text}
                </p>
              )}

              {/* Reading List Shelf Status */}
              <div className="bg-white border border-[#DCE7EE] rounded-xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F2740]">
                  <Bookmark className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>Status Daftar Baca Saya</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {READING_STATUS_OPTIONS.map((opt) => {
                    const active = readingEntry?.status === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={shelfBusy || isSuspended}
                        onClick={() => handleShelfChange(opt.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                          active
                            ? 'bg-[#0369A1] text-white border-[#0369A1]'
                            : 'bg-[#FAF6EE] text-slate-700 border-[#CBE0EE] hover:bg-[#EFF7FC]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Ulasan & Rating Section */}
          <div className="border-t border-[#CBE0EE] pt-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-semibold text-[#0F2740]">Ulasan &amp; Rating Pembaca</h3>
                <p className="text-xs text-slate-600">
                  Satu ulasan aktif per anggota untuk setiap buku. Ulasan yang melanggar aturan dapat dilaporkan.
                </p>
              </div>
              {approvedCount > 0 && (
                <div className="text-right">
                  <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740] inline-flex items-center gap-1.5">
                    <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
                    {avgRating.toFixed(1)}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    dari {approvedCount} ulasan
                  </p>
                </div>
              )}
            </div>

            {reviewMsg && (
              <p
                className={`text-xs rounded-lg px-3.5 py-2.5 border flex items-center gap-2 ${
                  reviewMsg.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {reviewMsg.type === 'ok' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                {reviewMsg.text}
              </p>
            )}

            {/* Review Write / Edit Form */}
            {!currentUserId ? (
              <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-600">
                  Masuk sebagai anggota untuk memberikan rating dan menulis ulasan buku ini.
                </p>
                <button
                  type="button"
                  onClick={onRequireLogin}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] rounded-lg hover:bg-[#075985]"
                >
                  Masuk untuk Mengulas
                </button>
              </div>
            ) : !myReview || editingReview ? (
              <form
                onSubmit={handleReviewSubmit}
                className="bg-white border border-[#CBE0EE] rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[#0F2740]">
                    {myReview ? 'Edit Ulasan Anda' : 'Tulis Ulasan Anda'}
                  </span>
                  <div className="flex items-center gap-1" role="radiogroup" aria-label="Pilih rating bintang">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingInput(star)}
                        aria-label={`Rating ${star} bintang`}
                        className="p-1 hover:scale-110 transition-transform"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= ratingInput
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 text-xs font-mono tabular-nums text-slate-600">
                      {ratingInput}/5
                    </span>
                  </div>
                </div>

                <textarea
                  rows={3}
                  maxLength={1200}
                  required
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Bagikan kesan, insight, atau relevansi buku ini bagi pembaca lain..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={reviewBusy || isSuspended}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] disabled:opacity-50 rounded-lg"
                  >
                    {reviewBusy
                      ? 'Menyimpan...'
                      : myReview
                        ? 'Simpan Perubahan'
                        : 'Kirim Ulasan'}
                  </button>
                  {editingReview && (
                    <button
                      type="button"
                      onClick={() => setEditingReview(false)}
                      className="px-3 py-2 text-xs text-slate-600 hover:text-[#0F2740]"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>
            ) : null}

            {/* Report Modal Inline */}
            {reportTarget && (
              <form
                onSubmit={handleReportSubmit}
                className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-3"
              >
                <p className="text-xs font-semibold text-red-900">
                  Laporkan ulasan oleh {reportTarget.userName}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-red-200 rounded-lg focus:outline-none"
                  >
                    {REPORT_REASONS.map((reason) => (
                      <option key={reason} value={reason}>
                        {reason}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    maxLength={400}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Keterangan tambahan (opsional)"
                    className="px-3 py-2 text-xs bg-white border border-red-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={reportBusy}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg disabled:opacity-50"
                  >
                    {reportBusy ? 'Mengirim...' : 'Kirim Laporan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportTarget(null)}
                    className="px-3 py-1.5 text-xs text-slate-700"
                  >
                    Batal
                  </button>
                </div>
              </form>
            )}

            {/* Reviews List */}
            {visibleReviews.length === 0 ? (
              <div className="bg-white border border-[#DCE7EE] rounded-xl p-8 text-center text-sm text-slate-500">
                Belum ada ulasan untuk buku ini. Jadilah pembaca pertama yang memberikan penilaian.
              </div>
            ) : (
              <div className="bg-white border border-[#DCE7EE] rounded-xl divide-y divide-[#EBF2F7]">
                {visibleReviews.map((review) => {
                  const isMine = currentUserId === review.userId;
                  const alreadyReported = reportedReviewIds.has(review.id);

                  return (
                    <article key={review.id} className="p-5 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#0F2740]">{review.userName}</span>
                            {isMine && (
                              <span className="text-[#0369A1] font-medium">· Ulasan Anda</span>
                            )}
                            {review.moderationStatus === 'hidden' && (
                              <span className="text-[#B91C1C] font-semibold">
                                · Disembunyikan Moderator
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`w-3.5 h-3.5 ${
                                  s <= review.rating
                                    ? 'fill-amber-500 text-amber-500'
                                    : 'text-slate-200'
                                }`}
                              />
                            ))}
                            <span className="ml-2 text-[11px] font-mono tabular-nums text-slate-400">
                              {formatTanggalId(review.updatedAt || review.createdAt, true)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isMine ? (
                            <>
                              <button
                                type="button"
                                onClick={startEditMyReview}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#0369A1] border border-[#CBE0EE] rounded-md hover:bg-[#EFF7FC]"
                              >
                                <Edit3 className="w-3 h-3" />
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={reviewBusy}
                                onClick={handleDeleteMyReview}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#B91C1C] border border-red-200 rounded-md hover:bg-red-50"
                              >
                                <Trash2 className="w-3 h-3" />
                                Hapus
                              </button>
                            </>
                          ) : currentUserId ? (
                            <button
                              type="button"
                              disabled={alreadyReported}
                              onClick={() => {
                                setReportTarget(review);
                                setReportDetails('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-slate-500 hover:text-[#B91C1C] disabled:opacity-50"
                            >
                              <Flag className="w-3 h-3" />
                              {alreadyReported ? 'Sudah dilaporkan' : 'Laporkan'}
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {review.comment}
                      </p>
                      {review.moderationNote && isMine && (
                        <p className="text-xs text-slate-500 italic">
                          Catatan moderator: {review.moderationNote}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Buku Serupa (Phase 2: Rekomendasi) */}
          {similarBooks.length > 0 && onSelectSimilarBook && (
            <div className="border-t border-[#CBE0EE] pt-6 space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-[#0F2740]">Buku Serupa untuk Anda</h3>
                <p className="text-xs text-slate-600">
                  Berdasarkan kesamaan kategori, subkategori, penulis, subjek, dan kata kunci.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {similarBooks.map(({ book: sim, reason }) => (
                  <button
                    key={sim.id}
                    type="button"
                    onClick={() => onSelectSimilarBook(sim)}
                    className="bg-white border border-[#DCE7EE] hover:border-[#0284C7] rounded-xl overflow-hidden text-left transition-colors flex flex-col"
                  >
                    <div className="aspect-[3/4] bg-[#EFF7FC] border-b border-[#DCE7EE]">
                      <BookCoverImage src={sim.coverUrl} title={sim.title} author={sim.author} />
                    </div>
                    <div className="p-3 space-y-1">
                      <p className="text-[10px] font-medium text-[#0369A1] line-clamp-1">{reason}</p>
                      <h4 className="text-xs font-semibold text-[#0F2740] line-clamp-2">{sim.title}</h4>
                      <p className="text-[11px] text-slate-500 truncate">{sim.author}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
