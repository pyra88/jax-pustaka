import { useMemo, useState } from 'react';
import { CalendarClock, LogIn, XCircle } from 'lucide-react';
import type { Book, BookReservation, ReservationStatus } from '../types';
import { formatTanggalId } from '../utils/formatters';
import { RESERVATION_STATUS_META } from '../utils/readingStats';
import { BookCoverImage } from './BookCoverImage';

interface ReservationsViewProps {
  isSignedIn: boolean;
  reservations: BookReservation[];
  books: Book[];
  loading: boolean;
  onSignIn: () => void;
  onGoToCatalog: () => void;
  onCancelReservation: (reservation: BookReservation) => Promise<void>;
  onOpenDetail: (book: Book) => void;
}

const ACTIVE_STATUSES: ReservationStatus[] = ['pending', 'approved', 'queued', 'ready'];

export function ReservationsView({
  isSignedIn,
  reservations,
  books,
  loading,
  onSignIn,
  onGoToCatalog,
  onCancelReservation,
  onOpenDetail,
}: ReservationsViewProps) {
  const [filter, setFilter] = useState<'all' | 'active' | 'history'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  const filtered = useMemo(() => {
    return reservations.filter((r) => {
      const isActive = ACTIVE_STATUSES.includes(r.status);
      if (filter === 'active') return isActive;
      if (filter === 'history') return !isActive;
      return true;
    });
  }, [reservations, filter]);

  const activeCount = useMemo(
    () => reservations.filter((r) => ACTIVE_STATUSES.includes(r.status)).length,
    [reservations]
  );

  const readyCount = useMemo(
    () => reservations.filter((r) => r.status === 'ready').length,
    [reservations]
  );

  if (!isSignedIn) {
    return (
      <section className="max-w-3xl mx-auto py-16 px-6 text-center space-y-4 bg-white border border-[#DCE7EE] rounded-xl">
        <CalendarClock className="w-8 h-8 text-[#0284C7] mx-auto" />
        <h2 className="text-2xl font-semibold text-[#0F2740]">Reservasi &amp; Antrean Buku</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Masuk ke akun anggota untuk mengajukan reservasi buku, memantau posisi antrean, serta melihat batas waktu pengambilan.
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

  const handleCancel = async (reservation: BookReservation) => {
    setBusyId(reservation.id);
    setFeedback(null);
    try {
      await onCancelReservation(reservation);
      setFeedback({ type: 'ok', text: `Reservasi "${reservation.bookTitle}" telah dibatalkan.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membatalkan reservasi.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#CBE0EE] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Sirkulasi &amp; Antrean
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
            Reservasi Buku Saya
          </h2>
          <p className="text-sm text-slate-600">
            Pantau status Menunggu, Disetujui, Dalam Antrean, Siap Diambil, Ditolak, maupun Kedaluwarsa.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 bg-white border border-[#DCE7EE] rounded-xl px-5 py-3 text-center">
          <div>
            <p className="text-[11px] text-slate-500">Total</p>
            <p className="text-lg font-semibold font-mono tabular-nums text-[#0F2740]">
              {reservations.length}
            </p>
          </div>
          <div className="border-l border-[#DCE7EE] pl-4">
            <p className="text-[11px] text-slate-500">Aktif</p>
            <p className="text-lg font-semibold font-mono tabular-nums text-[#0369A1]">
              {activeCount}
            </p>
          </div>
          <div className="border-l border-[#DCE7EE] pl-4">
            <p className="text-[11px] text-slate-500">Siap Ambil</p>
            <p className="text-lg font-semibold font-mono tabular-nums text-emerald-800">
              {readyCount}
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <p
          className={`text-sm rounded-xl px-4 py-3 border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.text}
        </p>
      )}

      <div className="inline-flex items-center gap-1 p-1 bg-[#E0F2FE]/80 border border-[#CBE0EE] rounded-lg">
        {(
          [
            { id: 'all', label: `Semua (${reservations.length})` },
            { id: 'active', label: `Aktif (${activeCount})` },
            { id: 'history', label: `Riwayat (${reservations.length - activeCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filter === tab.id
                ? 'bg-white text-[#0F2740] shadow-xs'
                : 'text-slate-600 hover:text-[#0F2740]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-32 bg-white border border-[#DCE7EE] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center space-y-3">
          <CalendarClock className="w-8 h-8 text-[#7DD3FC] mx-auto" />
          <h3 className="text-lg font-semibold text-[#0F2740]">
            {reservations.length === 0
              ? 'Belum ada reservasi buku'
              : 'Tidak ada reservasi pada filter ini'}
          </h3>
          <p className="text-sm text-slate-500">
            Buka detail buku di katalog untuk mengajukan permintaan reservasi baru.
          </p>
          <button
            type="button"
            onClick={onGoToCatalog}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg"
          >
            Lihat Katalog Buku
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((res) => {
            const meta = RESERVATION_STATUS_META[res.status];
            const linkedBook = bookMap.get(res.bookId) || null;

            return (
              <article
                key={res.id}
                className="bg-white border border-[#DCE7EE] rounded-xl p-5 flex gap-4"
              >
                <div className="w-20 aspect-[3/4] rounded-md overflow-hidden border border-[#DCE7EE] shrink-0">
                  <BookCoverImage
                    src={res.bookCoverUrl}
                    title={res.bookTitle}
                    author={res.bookAuthor}
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`font-semibold ${meta.colorClass}`}>{meta.label}</span>
                      {res.queuePosition && res.queuePosition > 0 && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-slate-600">
                            Antrean #{res.queuePosition}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-[#0F2740] leading-snug">
                      {res.bookTitle}
                    </h3>
                    <p className="text-xs text-slate-600">{res.bookAuthor}</p>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 space-y-0.5 pt-1">
                      <p>Diajukan: {formatTanggalId(res.createdAt, true)}</p>
                      {res.pickupDeadline && (
                        <p className="text-[#0369A1] font-medium">
                          Batas ambil: {formatTanggalId(res.pickupDeadline, true)}
                        </p>
                      )}
                    </div>
                    {res.notes && (
                      <p className="text-xs text-slate-600">Catatan Anda: {res.notes}</p>
                    )}
                    {res.adminNote && (
                      <p className="text-xs text-[#0F2740] bg-[#EFF7FC] border border-[#CBE0EE] rounded-md px-2.5 py-1.5">
                        Admin: {res.adminNote}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {linkedBook && (
                      <button
                        type="button"
                        onClick={() => onOpenDetail(linkedBook)}
                        className="px-3 py-1.5 text-xs font-medium text-[#0F2740] bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC]"
                      >
                        Detail Buku
                      </button>
                    )}
                    {res.status === 'pending' && (
                      <button
                        type="button"
                        disabled={busyId === res.id}
                        onClick={() => handleCancel(res)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        {busyId === res.id ? 'Membatalkan...' : 'Batalkan'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
