import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  EyeOff,
  Flag,
  Heart,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  Book,
  BookReservation,
  BookReview,
  CategoryConfig,
  FavoriteItem,
  ReadingListEntry,
  ReadingLog,
  ReportStatus,
  ReservationStatus,
  ReviewModerationStatus,
  ReviewReport,
  SearchAnalytic,
  SearchSettings,
} from '../types';
import { downloadCsvFile, getIncompleteMetadataFields } from '../utils/catalogSearch';
import { formatTanggalId, toMillis } from '../utils/formatters';
import {
  buildMonthlyReadingSeries,
  buildWeeklyReadingSeries,
  formatMinutesLabel,
  RESERVATION_STATUS_META,
} from '../utils/readingStats';

/* =====================================================================
 * 1. ADMIN FAVORITES TAB (Read-Only Aggregate)
 * ===================================================================== */
export function AdminFavoritesTab({
  books,
  favorites,
}: {
  books: Book[];
  favorites: FavoriteItem[];
}) {
  const [periodDays, setPeriodDays] = useState<number>(0); // 0 = all time
  const [search, setSearch] = useState('');

  const filteredFavs = useMemo(() => {
    if (periodDays <= 0) return favorites;
    const cutoff = Date.now() - periodDays * 24 * 60 * 60 * 1000;
    return favorites.filter((f) => toMillis(f.createdAt) >= cutoff);
  }, [favorites, periodDays]);

  const rankedBooks = useMemo(() => {
    const countMap = new Map<string, number>();
    filteredFavs.forEach((f) => countMap.set(f.bookId, (countMap.get(f.bookId) || 0) + 1));

    const q = search.trim().toLowerCase();
    return books
      .map((book) => ({ book, favCount: countMap.get(book.id) || 0 }))
      .filter(({ book }) =>
        !q
          ? true
          : book.title.toLowerCase().includes(q) ||
            book.author.toLowerCase().includes(q) ||
            book.category.toLowerCase().includes(q)
      )
      .sort((a, b) => b.favCount - a.favCount || a.book.title.localeCompare(b.book.title, 'id'));
  }, [books, filteredFavs, search]);

  const handleExport = () => {
    downloadCsvFile(
      'tatang-lib-laporan-favorit.csv',
      ['Judul Buku', 'Penulis', 'Kategori', 'Jumlah Favorit', 'Periode'],
      rankedBooks.map(({ book, favCount }) => [
        book.title,
        book.author,
        book.category,
        favCount,
        periodDays === 0 ? 'Semua waktu' : `${periodDays} hari terakhir`,
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="bg-[#EFF7FC] border border-[#CBE0EE] rounded-xl px-5 py-3.5 text-xs text-[#0F2740]">
        Data favorit ditampilkan secara agregat (hanya baca). Administrator tidak dapat mengubah koleksi favorit pribadi anggota.
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter judul / kategori..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
            />
          </div>
          <select
            value={periodDays}
            onChange={(e) => setPeriodDays(Number(e.target.value))}
            className="px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
          >
            <option value={0}>Semua Periode</option>
            <option value={7}>7 Hari Terakhir</option>
            <option value={30}>30 Hari Terakhir</option>
            <option value={90}>90 Hari Terakhir</option>
          </select>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC]"
        >
          <Download className="w-3.5 h-3.5 text-[#0284C7]" />
          Unduh Laporan CSV
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Tanda Favorit</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#B91C1C]">
            {filteredFavs.length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Buku Pernah Difavoritkan</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
            {rankedBooks.filter((r) => r.favCount > 0).length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-slate-500">Buku Paling Populer</p>
          <p className="text-sm font-semibold text-[#0F2740] truncate mt-1">
            {rankedBooks[0]?.favCount ? rankedBooks[0].book.title : 'Belum ada data'}
          </p>
        </div>
      </div>

      <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse min-w-[640px]">
          <thead className="bg-[#EFF7FC] border-b border-[#CBE0EE] text-xs font-medium text-slate-600">
            <tr>
              <th className="px-5 py-3">Peringkat</th>
              <th className="px-5 py-3">Judul Buku</th>
              <th className="px-5 py-3">Kategori</th>
              <th className="px-5 py-3 text-right">Jumlah Favorit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBF2F7]">
            {rankedBooks.map(({ book, favCount }, idx) => (
              <tr key={book.id} className="hover:bg-[#EFF7FC]/40">
                <td className="px-5 py-3 font-mono tabular-nums text-xs text-slate-500">
                  #{idx + 1}
                </td>
                <td className="px-5 py-3">
                  <p className="font-medium text-[#0F2740]">{book.title}</p>
                  <p className="text-xs text-slate-500">{book.author}</p>
                </td>
                <td className="px-5 py-3 text-xs text-slate-600">{book.category}</td>
                <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold text-[#B91C1C]">
                  <span className="inline-flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 fill-[#B91C1C]/20" />
                    {favCount}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* =====================================================================
 * 2. ADMIN RESERVATIONS TAB
 * ===================================================================== */
export function AdminReservationsTab({
  reservations,
  onUpdateReservation,
}: {
  reservations: BookReservation[];
  onUpdateReservation: (
    reservation: BookReservation,
    updates: {
      status: ReservationStatus;
      queuePosition?: number;
      pickupDeadline?: string;
      adminNote?: string;
    }
  ) => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState<'all' | ReservationStatus>('all');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [editing, setEditing] = useState<BookReservation | null>(null);
  const [nextStatus, setNextStatus] = useState<ReservationStatus>('approved');
  const [queuePos, setQueuePos] = useState<number>(1);
  const [deadline, setDeadline] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reservations.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (dateFilter) {
        const iso = r.createdAt ? new Date(toMillis(r.createdAt)).toISOString().slice(0, 10) : '';
        if (iso !== dateFilter) return false;
      }
      if (!q) return true;
      return (
        r.bookTitle.toLowerCase().includes(q) ||
        r.userName.toLowerCase().includes(q) ||
        r.userEmail.toLowerCase().includes(q)
      );
    });
  }, [reservations, statusFilter, search, dateFilter]);

  const openEditor = (res: BookReservation) => {
    setEditing(res);
    setNextStatus(res.status === 'pending' ? 'approved' : res.status);
    setQueuePos(res.queuePosition || 1);
    setDeadline(
      res.pickupDeadline
        ? new Date(toMillis(res.pickupDeadline)).toISOString().slice(0, 16)
        : ''
    );
    setAdminNote(res.adminNote || '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await onUpdateReservation(editing, {
        status: nextStatus,
        queuePosition: nextStatus === 'queued' ? Math.max(1, Math.round(queuePos)) : undefined,
        pickupDeadline: deadline || undefined,
        adminNote: adminNote.trim() || undefined,
      });
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul buku / anggota..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
        >
          <option value="all">Semua Status</option>
          {(Object.keys(RESERVATION_STATUS_META) as ReservationStatus[]).map((st) => (
            <option key={st} value={st}>
              {RESERVATION_STATUS_META[st].label}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg font-mono"
        />
        {(statusFilter !== 'all' || dateFilter || search) && (
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setDateFilter('');
              setSearch('');
            }}
            className="text-xs text-[#B91C1C] hover:underline"
          >
            Reset
          </button>
        )}
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-[#EFF7FC] border border-[#0284C7] rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#0F2740]">
              Kelola Reservasi: {editing.bookTitle} ({editing.userName})
            </h4>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-slate-600 hover:text-[#0F2740]"
            >
              Tutup
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-600">Status Reservasi</label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as ReservationStatus)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
              >
                <option value="pending">Menunggu</option>
                <option value="approved">Disetujui</option>
                <option value="queued">Dalam Antrean</option>
                <option value="ready">Siap Diambil</option>
                <option value="rejected">Ditolak</option>
                <option value="expired">Kedaluwarsa</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-600">Posisi Antrean (jika antrean)</label>
              <input
                type="number"
                min={1}
                disabled={nextStatus !== 'queued'}
                value={queuePos}
                onChange={(e) => setQueuePos(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg font-mono disabled:opacity-50"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-600">Batas Pengambilan</label>
              <input
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg font-mono"
              />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              maxLength={400}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="Catatan untuk anggota (akan dikirim lewat notifikasi)..."
              className="flex-1 px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
            />
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg disabled:opacity-50 whitespace-nowrap"
            >
              {saving ? 'Menyimpan...' : 'Simpan & Notifikasi Anggota'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse min-w-[780px]">
          <thead className="bg-[#EFF7FC] border-b border-[#CBE0EE] text-xs font-medium text-slate-600">
            <tr>
              <th className="px-5 py-3">Buku</th>
              <th className="px-5 py-3">Anggota</th>
              <th className="px-5 py-3">Status &amp; Antrean</th>
              <th className="px-5 py-3">Diajukan / Batas Ambil</th>
              <th className="px-5 py-3 text-right">Tindakan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBF2F7]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                  Tidak ada permintaan reservasi yang sesuai filter.
                </td>
              </tr>
            ) : (
              filtered.map((res) => {
                const meta = RESERVATION_STATUS_META[res.status];
                return (
                  <tr key={res.id} className="hover:bg-[#EFF7FC]/40">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#0F2740]">{res.bookTitle}</p>
                      <p className="text-xs text-slate-500">{res.bookAuthor}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-xs font-medium text-[#0F2740]">{res.userName}</p>
                      <p className="text-[11px] text-slate-500">{res.userEmail}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <span className={`font-semibold ${meta.colorClass}`}>{meta.label}</span>
                      {res.queuePosition && res.queuePosition > 0 && (
                        <span className="font-mono text-slate-500"> · #{res.queuePosition}</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-mono tabular-nums text-slate-600">
                      <p>{formatTanggalId(res.createdAt, true)}</p>
                      {res.pickupDeadline && (
                        <p className="text-[#0369A1]">
                          Batas: {formatTanggalId(res.pickupDeadline, true)}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEditor(res)}
                        className="px-3 py-1.5 text-xs font-medium text-[#0369A1] border border-[#CBE0EE] rounded-md hover:bg-[#EFF7FC]"
                      >
                        Proses
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* =====================================================================
 * 3. ADMIN REVIEWS & MODERATION TAB
 * ===================================================================== */
export function AdminReviewsTab({
  reviews,
  reports,
  onModerateReview,
  onDeleteReview,
  onResolveReport,
}: {
  reviews: BookReview[];
  reports: ReviewReport[];
  onModerateReview: (
    review: BookReview,
    status: ReviewModerationStatus,
    note?: string
  ) => Promise<void>;
  onDeleteReview: (review: BookReview) => Promise<void>;
  onResolveReport: (report: ReviewReport, status: ReportStatus, note?: string) => Promise<void>;
}) {
  const [ratingFilter, setRatingFilter] = useState<number>(0);
  const [modFilter, setModFilter] = useState<'all' | ReviewModerationStatus>('all');
  const [dateFilter, setDateFilter] = useState('');

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    return reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  }, [reviews]);

  const openReports = useMemo(() => reports.filter((r) => r.status === 'open'), [reports]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (ratingFilter > 0 && r.rating !== ratingFilter) return false;
      if (modFilter !== 'all' && r.moderationStatus !== modFilter) return false;
      if (dateFilter) {
        const iso = r.createdAt ? new Date(toMillis(r.createdAt)).toISOString().slice(0, 10) : '';
        if (iso !== dateFilter) return false;
      }
      return true;
    });
  }, [reviews, ratingFilter, modFilter, dateFilter]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Ulasan</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
            {reviews.length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Rata-rata Rating</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-amber-600 inline-flex items-center gap-1">
            <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
            {avgRating > 0 ? avgRating.toFixed(1) : '—'}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Disembunyikan</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
            {reviews.filter((r) => r.moderationStatus === 'hidden').length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Laporan Terbuka</p>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums ${
              openReports.length > 0 ? 'text-[#B91C1C]' : 'text-[#0F2740]'
            }`}
          >
            {openReports.length}
          </p>
        </div>
      </div>

      {/* Reports Queue */}
      {reports.length > 0 && (
        <div className="bg-white border border-red-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-red-200 bg-red-50 flex items-center gap-2">
            <Flag className="w-4 h-4 text-[#B91C1C]" />
            <h4 className="text-sm font-semibold text-red-900">
              Antrean Laporan Ulasan ({openReports.length} terbuka)
            </h4>
          </div>
          <div className="divide-y divide-[#EBF2F7]">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5 min-w-0 flex-1">
                  <p className="font-semibold text-[#0F2740]">
                    {rep.bookTitle} · <span className="text-[#B91C1C]">{rep.reason}</span>
                  </p>
                  <p className="text-slate-600">
                    Pelapor: {rep.reporterName}
                    {rep.details ? ` — "${rep.details}"` : ''}
                  </p>
                  <p className="font-mono text-slate-400">
                    Status: {rep.status === 'open' ? 'Terbuka' : rep.status === 'resolved' ? 'Ditindaklanjuti' : 'Diabaikan'} · {formatTanggalId(rep.createdAt, true)}
                  </p>
                </div>
                {rep.status === 'open' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onResolveReport(rep, 'resolved', 'Ditolak/disembunyikan moderator')}
                      className="px-2.5 py-1.5 font-medium text-white bg-[#0369A1] rounded-md hover:bg-[#075985]"
                    >
                      Selesaikan
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveReport(rep, 'dismissed', 'Tidak melanggar aturan')}
                      className="px-2.5 py-1.5 font-medium text-slate-700 border border-[#CBE0EE] rounded-md hover:bg-[#EFF7FC]"
                    >
                      Abaikan
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(Number(e.target.value))}
          className="px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
        >
          <option value={0}>Semua Rating</option>
          {[5, 4, 3, 2, 1].map((s) => (
            <option key={s} value={s}>
              {s} Bintang
            </option>
          ))}
        </select>
        <select
          value={modFilter}
          onChange={(e) => setModFilter(e.target.value as typeof modFilter)}
          className="px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
        >
          <option value="all">Semua Status Moderasi</option>
          <option value="approved">Disetujui / Tampil</option>
          <option value="pending">Menunggu</option>
          <option value="hidden">Disembunyikan</option>
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg font-mono"
        />
      </div>

      <div className="bg-white border border-[#DCE7EE] rounded-xl divide-y divide-[#EBF2F7]">
        {filteredReviews.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Tidak ada ulasan yang cocok dengan filter ini.
          </p>
        ) : (
          filteredReviews.map((rev) => (
            <div key={rev.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[#0F2740]">{rev.bookTitle}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-600">{rev.userName}</span>
                  <span className="text-slate-300">·</span>
                  <span className="font-mono text-amber-600 font-semibold">{rev.rating}/5 ★</span>
                  <span className="text-slate-300">·</span>
                  <span
                    className={
                      rev.moderationStatus === 'hidden'
                        ? 'text-[#B91C1C] font-semibold'
                        : 'text-emerald-800 font-medium'
                    }
                  >
                    {rev.moderationStatus === 'hidden'
                      ? 'Disembunyikan'
                      : rev.moderationStatus === 'pending'
                        ? 'Menunggu'
                        : 'Tampil'}
                  </span>
                </div>
                <p className="text-sm text-slate-700">{rev.comment}</p>
                <p className="text-[11px] font-mono text-slate-400">
                  {formatTanggalId(rev.updatedAt || rev.createdAt, true)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {rev.moderationStatus !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => onModerateReview(rev, 'approved')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-800 border border-emerald-200 bg-emerald-50 rounded-md hover:bg-emerald-100"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Setujui
                  </button>
                )}
                {rev.moderationStatus !== 'hidden' && (
                  <button
                    type="button"
                    onClick={() => onModerateReview(rev, 'hidden', 'Disembunyikan oleh administrator')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F2740] border border-[#CBE0EE] bg-white rounded-md hover:bg-[#EFF7FC]"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    Sembunyikan
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteReview(rev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] border border-red-200 bg-red-50 rounded-md hover:bg-red-100"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* =====================================================================
 * 4. ADMIN SEARCH & METADATA TAB
 * ===================================================================== */
export function AdminSearchMetaTab({
  books,
  categories,
  searchSettings,
  searchAnalytics,
  onSaveCategory,
  onDeleteCategory,
  onSaveSearchSettings,
  onEditBook,
}: {
  books: Book[];
  categories: CategoryConfig[];
  searchSettings: SearchSettings;
  searchAnalytics: SearchAnalytic[];
  onSaveCategory: (cat: { id?: string; name: string; subcategories: string[]; description: string }) => Promise<void>;
  onDeleteCategory: (catId: string) => Promise<void>;
  onSaveSearchSettings: (settings: { languages: string[]; collectionTypes: string[] }) => Promise<void>;
  onEditBook: (book: Book) => void;
}) {
  const [catName, setCatName] = useState('');
  const [catSubs, setCatSubs] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  const [langsInput, setLangsInput] = useState(searchSettings.languages.join(', '));
  const [typesInput, setTypesInput] = useState(searchSettings.collectionTypes.join(', '));
  const [savingSettings, setSavingSettings] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setLangsInput(searchSettings.languages.join(', '));
    setTypesInput(searchSettings.collectionTypes.join(', '));
  }, [searchSettings.languages, searchSettings.collectionTypes]);

  const incompleteBooks = useMemo(
    () =>
      books
        .map((book) => ({ book, missing: getIncompleteMetadataFields(book) }))
        .filter((x) => x.missing.length > 0),
    [books]
  );

  const popularTerms = useMemo(
    () => [...searchAnalytics].sort((a, b) => b.searchCount - a.searchCount).slice(0, 10),
    [searchAnalytics]
  );

  const zeroResultTerms = useMemo(
    () =>
      searchAnalytics
        .filter((t) => t.zeroResultCount > 0)
        .sort((a, b) => b.zeroResultCount - a.zeroResultCount)
        .slice(0, 10),
    [searchAnalytics]
  );

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      const subs = catSubs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
      await onSaveCategory({ name: catName.trim(), subcategories: subs, description: catDesc.trim() });
      setCatName('');
      setCatSubs('');
      setCatDesc('');
      setFeedback('Kategori berhasil disimpan.');
    } finally {
      setSavingCat(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const languages = langsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
      const collectionTypes = typesInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
      await onSaveSearchSettings({ languages, collectionTypes });
      setFeedback('Opsi filter pencarian berhasil diperbarui.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <p className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg px-4 py-2.5">
          {feedback}
        </p>
      )}

      {/* Search Index Health */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Indeks Katalog</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-800">
            {books.length} buku
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Metadata Belum Lengkap</p>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums ${
              incompleteBooks.length > 0 ? 'text-[#B91C1C]' : 'text-[#0F2740]'
            }`}
          >
            {incompleteBooks.length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Kata Kunci Terlacak</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
            {searchAnalytics.length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Pencarian Tanpa Hasil</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0369A1]">
            {zeroResultTerms.length}
          </p>
        </div>
      </div>

      {/* Category & Subcategory Management */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-4">
          <h4 className="text-sm font-semibold text-[#0F2740]">Kelola Kategori &amp; Subkategori</h4>
          <form onSubmit={handleAddCategory} className="space-y-2.5">
            <input
              type="text"
              required
              maxLength={80}
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Nama kategori baru"
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
            <input
              type="text"
              value={catSubs}
              onChange={(e) => setCatSubs(e.target.value)}
              placeholder="Subkategori (pisahkan dengan koma)"
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={300}
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Deskripsi singkat (opsional)"
                className="flex-1 px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
              />
              <button
                type="submit"
                disabled={savingCat}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Simpan
              </button>
            </div>
          </form>

          <div className="divide-y divide-[#EBF2F7] max-h-60 overflow-y-auto">
            {categories.map((cat) => (
              <div key={cat.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-[#0F2740]">{cat.name}</p>
                  <p className="text-slate-500">
                    {cat.subcategories.length > 0
                      ? cat.subcategories.join(', ')
                      : 'Belum ada subkategori'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteCategory(cat.id)}
                  className="p-1 text-slate-400 hover:text-[#B91C1C]"
                  aria-label={`Hapus kategori ${cat.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Filter Options */}
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-4"
        >
          <h4 className="text-sm font-semibold text-[#0F2740]">Pilihan Filter Pencarian</h4>
          <div className="space-y-1">
            <label className="text-xs text-slate-600">Daftar Bahasa (pisahkan koma)</label>
            <textarea
              rows={2}
              value={langsInput}
              onChange={(e) => setLangsInput(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-600">Daftar Jenis Koleksi (pisahkan koma)</label>
            <textarea
              rows={2}
              value={typesInput}
              onChange={(e) => setTypesInput(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={savingSettings}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg disabled:opacity-50"
          >
            {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Filter'}
          </button>
        </form>
      </div>

      {/* Incomplete Metadata Audit */}
      <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DCE7EE] bg-[#EFF7FC]/60">
          <h4 className="text-sm font-semibold text-[#0F2740]">
            Audit Metadata Koleksi Belum Lengkap ({incompleteBooks.length})
          </h4>
        </div>
        {incompleteBooks.length === 0 ? (
          <p className="p-6 text-xs text-emerald-800">
            Seluruh koleksi di katalog sudah memiliki metadata pencarian lengkap.
          </p>
        ) : (
          <div className="divide-y divide-[#EBF2F7]">
            {incompleteBooks.map(({ book, missing }) => (
              <div
                key={book.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#0F2740]">{book.title}</p>
                  <p className="text-[#B91C1C]">Belum diisi: {missing.join(', ')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onEditBook(book)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-[#0369A1] border border-[#CBE0EE] rounded-md hover:bg-[#EFF7FC]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Lengkapi Metadata
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Popular & Zero Result Keywords */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-3">
          <h4 className="text-sm font-semibold text-[#0F2740]">Kata Kunci Pencarian Populer</h4>
          {popularTerms.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada kata kunci tercatat.</p>
          ) : (
            <div className="divide-y divide-[#EBF2F7]">
              {popularTerms.map((t) => (
                <div key={t.id} className="py-2 flex justify-between text-xs">
                  <span className="font-medium text-[#0F2740]">{t.term}</span>
                  <span className="font-mono tabular-nums text-slate-500">{t.searchCount}× dicari</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-3">
          <h4 className="text-sm font-semibold text-[#0F2740]">Pencarian Tanpa Hasil</h4>
          {zeroResultTerms.length === 0 ? (
            <p className="text-xs text-slate-500">Semua kata kunci sejauh ini menghasilkan temuan.</p>
          ) : (
            <div className="divide-y divide-[#EBF2F7]">
              {zeroResultTerms.map((t) => (
                <div key={t.id} className="py-2 flex justify-between text-xs">
                  <span className="font-medium text-[#B91C1C]">{t.term}</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {t.zeroResultCount}× nihil
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * 5. ADMIN READING STATS TAB (Strictly Aggregated, No PII)
 * ===================================================================== */
export function AdminReadingStatsTab({
  books,
  readingList,
  readingLogs,
}: {
  books: Book[];
  readingList: ReadingListEntry[];
  readingLogs: ReadingLog[];
}) {
  const [periodDays, setPeriodDays] = useState<number>(30);
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [trendMode, setTrendMode] = useState<'weekly' | 'monthly'>('weekly');

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(['Semua']);
    books.forEach((b) => set.add(b.category));
    readingLogs.forEach((l) => set.add(l.bookCategory));
    return Array.from(set);
  }, [books, readingLogs]);

  const filteredLogs = useMemo(() => {
    const cutoffIso =
      periodDays > 0
        ? new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
        : '';
    return readingLogs.filter((l) => {
      if (categoryFilter !== 'Semua' && l.bookCategory !== categoryFilter) return false;
      if (cutoffIso && l.activityDate < cutoffIso) return false;
      return true;
    });
  }, [readingLogs, periodDays, categoryFilter]);

  const filteredList = useMemo(() => {
    return readingList.filter((e) =>
      categoryFilter === 'Semua' ? true : e.bookCategory === categoryFilter
    );
  }, [readingList, categoryFilter]);

  const totalPages = useMemo(() => filteredLogs.reduce((s, l) => s + l.pagesRead, 0), [filteredLogs]);
  const totalMinutes = useMemo(() => filteredLogs.reduce((s, l) => s + l.minutesSpent, 0), [filteredLogs]);
  const uniqueBooksRead = useMemo(
    () => new Set(filteredLogs.map((l) => l.bookId)).size,
    [filteredLogs]
  );
  const completedEntries = useMemo(
    () => filteredList.filter((e) => e.status === 'completed').length,
    [filteredList]
  );

  const popularCategories = useMemo(() => {
    const map = new Map<string, { category: string; sessions: number; pages: number; minutes: number }>();
    filteredLogs.forEach((l) => {
      const prev = map.get(l.bookCategory) || {
        category: l.bookCategory,
        sessions: 0,
        pages: 0,
        minutes: 0,
      };
      map.set(l.bookCategory, {
        category: l.bookCategory,
        sessions: prev.sessions + 1,
        pages: prev.pages + l.pagesRead,
        minutes: prev.minutes + l.minutesSpent,
      });
    });
    return Array.from(map.values()).sort((a, b) => b.pages - a.pages);
  }, [filteredLogs]);

  const series = useMemo(
    () =>
      trendMode === 'weekly'
        ? buildWeeklyReadingSeries(filteredLogs, 8)
        : buildMonthlyReadingSeries(filteredLogs, 6),
    [filteredLogs, trendMode]
  );

  const maxPages = Math.max(1, ...series.map((s) => s.pages));

  const handleDownloadCsv = () => {
    downloadCsvFile(
      'tatang-lib-statistik-membaca-agregat.csv',
      ['Kategori', 'Jumlah Sesi', 'Total Halaman', 'Total Menit', 'Periode'],
      popularCategories.map((c) => [
        c.category,
        c.sessions,
        c.pages,
        c.minutes,
        periodDays === 0 ? 'Semua waktu' : `${periodDays} hari terakhir`,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#EFF7FC] border border-[#CBE0EE] rounded-xl px-5 py-3.5 text-xs text-[#0F2740]">
        Seluruh metrik di bawah ini adalah data agregat anonim tanpa menampilkan identitas personal anggota.
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={periodDays}
            onChange={(e) => setPeriodDays(Number(e.target.value))}
            className="px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
          >
            <option value={7}>7 Hari Terakhir</option>
            <option value={30}>30 Hari Terakhir</option>
            <option value={90}>90 Hari Terakhir</option>
            <option value={0}>Semua Waktu</option>
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
          >
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'Semua' ? 'Semua Kategori' : cat}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC]"
        >
          <Download className="w-3.5 h-3.5 text-[#0284C7]" />
          Unduh Laporan Agregat (CSV)
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Judul Dibaca (Periode)</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
            {uniqueBooksRead}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Buku Ditandai Selesai</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-800">
            {completedEntries}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Halaman</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0369A1]">
            {totalPages}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Durasi</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
            {formatMinutesLabel(totalMinutes)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#0F2740]">Tren Aktivitas Membaca</h4>
            <div className="inline-flex gap-1 p-1 bg-[#E0F2FE]/80 border border-[#CBE0EE] rounded-lg">
              <button
                type="button"
                onClick={() => setTrendMode('weekly')}
                className={`px-2.5 py-1 text-xs rounded ${
                  trendMode === 'weekly' ? 'bg-white text-[#0F2740] shadow-xs' : 'text-slate-600'
                }`}
              >
                Mingguan
              </button>
              <button
                type="button"
                onClick={() => setTrendMode('monthly')}
                className={`px-2.5 py-1 text-xs rounded ${
                  trendMode === 'monthly' ? 'bg-white text-[#0F2740] shadow-xs' : 'text-slate-600'
                }`}
              >
                Bulanan
              </button>
            </div>
          </div>
          <div className="h-44 flex items-end gap-2 pt-4 border-b border-[#EBF2F7]">
            {series.map((b) => {
              const pct = Math.max(b.pages > 0 ? 8 : 2, Math.round((b.pages / maxPages) * 100));
              return (
                <div key={b.key} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                  <span className="text-[10px] font-mono tabular-nums text-slate-500">
                    {b.pages > 0 ? b.pages : ''}
                  </span>
                  <div
                    className={`w-full rounded-t ${b.pages > 0 ? 'bg-[#0369A1]' : 'bg-[#E0F2FE]'}`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex gap-2 text-[10px] font-mono text-slate-500">
            {series.map((b) => (
              <span key={b.key} className="flex-1 text-center truncate">
                {b.label}
              </span>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-3">
          <h4 className="text-sm font-semibold text-[#0F2740]">Kategori Paling Populer</h4>
          {popularCategories.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Belum ada aktivitas membaca pada periode ini.
            </p>
          ) : (
            <div className="divide-y divide-[#EBF2F7]">
              {popularCategories.map((c) => (
                <div key={c.category} className="py-2.5 flex justify-between gap-2 text-xs">
                  <span className="font-medium text-[#0F2740] truncate">{c.category}</span>
                  <span className="font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {c.pages} hal · {c.sessions} sesi
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
