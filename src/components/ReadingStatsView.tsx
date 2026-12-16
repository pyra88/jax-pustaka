import { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Clock,
  LogIn,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { Book, ReadingListEntry, ReadingLog, ReadingStatus } from '../types';
import { formatTanggalId } from '../utils/formatters';
import {
  buildMonthlyReadingSeries,
  buildWeeklyReadingSeries,
  computePeriodComparison,
  formatMinutesLabel,
  todayIsoDate,
} from '../utils/readingStats';

interface ReadingStatsViewProps {
  isSignedIn: boolean;
  isSuspended: boolean;
  books: Book[];
  readingList: ReadingListEntry[];
  readingLogs: ReadingLog[];
  loading: boolean;
  onSignIn: () => void;
  onUpdateReadingStatus: (book: Book, status: ReadingStatus) => Promise<void>;
  onLogReadingSession: (payload: {
    book: Book;
    pagesRead: number;
    minutesSpent: number;
    activityDate: string;
    note: string;
  }) => Promise<void>;
  onDeleteReadingLog: (logId: string) => Promise<void>;
}

const STATUS_LABELS: Record<ReadingStatus, string> = {
  want_to_read: 'Ingin Dibaca',
  reading: 'Sedang Dibaca',
  completed: 'Selesai Dibaca',
  paused: 'Ditunda',
};

export function ReadingStatsView({
  isSignedIn,
  isSuspended,
  books,
  readingList,
  readingLogs,
  loading,
  onSignIn,
  onUpdateReadingStatus,
  onLogReadingSession,
  onDeleteReadingLog,
}: ReadingStatsViewProps) {
  const [chartMode, setChartMode] = useState<'weekly' | 'monthly'>('weekly');
  const [shelfFilter, setShelfFilter] = useState<'all' | ReadingStatus>('all');

  // Session Logger State
  const [logBookId, setLogBookId] = useState<string>(books[0]?.id || '');
  const [logPages, setLogPages] = useState<number>(5);
  const [logMinutes, setLogMinutes] = useState<number>(20);
  const [logDate, setLogDate] = useState<string>(() => todayIsoDate());
  const [logNote, setLogNote] = useState<string>('');
  const [logging, setLogging] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const completedCount = useMemo(
    () => readingList.filter((e) => e.status === 'completed').length,
    [readingList]
  );
  const readingCount = useMemo(
    () => readingList.filter((e) => e.status === 'reading').length,
    [readingList]
  );
  const wantToReadCount = useMemo(
    () => readingList.filter((e) => e.status === 'want_to_read').length,
    [readingList]
  );

  const totalPages = useMemo(() => {
    const logSum = readingLogs.reduce((sum, l) => sum + l.pagesRead, 0);
    const listSum = readingList.reduce((sum, e) => sum + e.pagesRead, 0);
    return Math.max(logSum, listSum);
  }, [readingLogs, readingList]);

  const totalMinutes = useMemo(() => {
    const logSum = readingLogs.reduce((sum, l) => sum + l.minutesSpent, 0);
    const listSum = readingList.reduce((sum, e) => sum + e.minutesSpent, 0);
    return Math.max(logSum, listSum);
  }, [readingLogs, readingList]);

  const chartSeries = useMemo(
    () =>
      chartMode === 'weekly'
        ? buildWeeklyReadingSeries(readingLogs, 8)
        : buildMonthlyReadingSeries(readingLogs, 6),
    [readingLogs, chartMode]
  );

  const maxChartPages = useMemo(
    () => Math.max(1, ...chartSeries.map((b) => b.pages)),
    [chartSeries]
  );

  const comparison = useMemo(() => computePeriodComparison(readingLogs), [readingLogs]);

  const topCategories = useMemo(() => {
    const map = new Map<string, { category: string; count: number; pages: number }>();
    readingList.forEach((entry) => {
      const prev = map.get(entry.bookCategory) || {
        category: entry.bookCategory,
        count: 0,
        pages: 0,
      };
      map.set(entry.bookCategory, {
        category: entry.bookCategory,
        count: prev.count + 1,
        pages: prev.pages + entry.pagesRead,
      });
    });
    readingLogs.forEach((log) => {
      const prev = map.get(log.bookCategory) || {
        category: log.bookCategory,
        count: 0,
        pages: 0,
      };
      map.set(log.bookCategory, {
        category: log.bookCategory,
        count: prev.count,
        pages: prev.pages + log.pagesRead,
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.pages - a.pages || b.count - a.count)
      .slice(0, 6);
  }, [readingList, readingLogs]);

  const maxCatMetric = useMemo(
    () => Math.max(1, ...topCategories.map((c) => c.pages || c.count)),
    [topCategories]
  );

  const filteredShelf = useMemo(
    () =>
      shelfFilter === 'all'
        ? readingList
        : readingList.filter((e) => e.status === shelfFilter),
    [readingList, shelfFilter]
  );

  if (!isSignedIn) {
    return (
      <section className="max-w-3xl mx-auto py-16 px-6 text-center space-y-4 bg-white border border-[#DCE7EE] rounded-xl">
        <BarChart3 className="w-8 h-8 text-[#0284C7] mx-auto" />
        <h2 className="text-2xl font-semibold text-[#0F2740]">Statistik Membaca Personal</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Masuk untuk memantau buku yang selesai dibaca, durasi membaca, grafik mingguan &amp; bulanan, serta kategori favorit Anda.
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

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const book = books.find((b) => b.id === (logBookId || books[0]?.id));
    if (!book) {
      setFeedback({ type: 'err', text: 'Pilih buku terlebih dahulu.' });
      return;
    }
    if (logPages <= 0 && logMinutes <= 0) {
      setFeedback({ type: 'err', text: 'Masukkan jumlah halaman atau durasi membaca.' });
      return;
    }
    setLogging(true);
    setFeedback(null);
    try {
      await onLogReadingSession({
        book,
        pagesRead: Math.max(0, Math.round(logPages)),
        minutesSpent: Math.max(0, Math.round(logMinutes)),
        activityDate: logDate,
        note: logNote.trim(),
      });
      setLogNote('');
      setFeedback({ type: 'ok', text: 'Sesi membaca berhasil dicatat.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mencatat aktivitas membaca.',
      });
    } finally {
      setLogging(false);
    }
  };

  return (
    <section className="space-y-8">
      <div className="border-b border-[#CBE0EE] pb-5 space-y-1">
        <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
          Analitik Personal Anggota
        </p>
        <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">Statistik Membaca</h2>
        <p className="text-sm text-slate-600">
          Pantau perkembangan bacaan, total halaman, durasi sesi, dan perbandingan aktivitas antarperiode.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-24 bg-white border border-[#DCE7EE] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* 5 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Selesai Dibaca</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-800">
                {completedCount}
              </p>
            </div>
            <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Sedang Dibaca</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#0369A1]">
                {readingCount}
              </p>
            </div>
            <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Ingin Dibaca</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
                {wantToReadCount}
              </p>
            </div>
            <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Total Halaman</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
                {totalPages}
              </p>
            </div>
            <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-1 col-span-2 lg:col-span-1">
              <p className="text-xs text-slate-500">Total Waktu</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
                {formatMinutesLabel(totalMinutes)}
              </p>
            </div>
          </div>

          {/* Period Comparisons */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Minggu Ini vs Minggu Lalu</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#0F2740]">
                  {comparison.currWeek.pages} hal · {formatMinutesLabel(comparison.currWeek.minutes)}
                </p>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  Minggu lalu: {comparison.prevWeek.pages} hal · {formatMinutesLabel(comparison.prevWeek.minutes)}
                </p>
              </div>
              <div
                className={`inline-flex items-center gap-1 text-xs font-semibold font-mono tabular-nums ${
                  comparison.weekPagesDelta >= 0 ? 'text-emerald-800' : 'text-[#B91C1C]'
                }`}
              >
                {comparison.weekPagesDelta >= 0 ? (
                  <TrendingUp className="w-4 h-4" />
                ) : (
                  <TrendingDown className="w-4 h-4" />
                )}
                {comparison.weekPagesDelta >= 0 ? '+' : ''}
                {comparison.weekPagesDelta} hal
              </div>
            </div>

            <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Bulan Ini vs Bulan Lalu</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#0F2740]">
                  {comparison.currMonth.pages} hal · {formatMinutesLabel(comparison.currMonth.minutes)}
                </p>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  Bulan lalu: {comparison.prevMonth.pages} hal · {formatMinutesLabel(comparison.prevMonth.minutes)}
                </p>
              </div>
              <div
                className={`inline-flex items-center gap-1 text-xs font-semibold font-mono tabular-nums ${
                  comparison.monthPagesDelta >= 0 ? 'text-emerald-800' : 'text-[#B91C1C]'
                }`}
              >
                {comparison.monthPagesDelta >= 0 ? (
                  <TrendingUp className="w-4 h-4" />
                ) : (
                  <TrendingDown className="w-4 h-4" />
                )}
                {comparison.monthPagesDelta >= 0 ? '+' : ''}
                {comparison.monthPagesDelta} hal
              </div>
            </div>
          </div>

          {/* Chart + Top Categories */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white border border-[#DCE7EE] rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-[#0F2740]">Grafik Aktivitas Membaca</h3>
                  <p className="text-xs text-slate-500">Jumlah halaman dibaca per periode</p>
                </div>
                <div className="inline-flex items-center gap-1 p-1 bg-[#E0F2FE]/80 border border-[#CBE0EE] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setChartMode('weekly')}
                    className={`px-3 py-1 text-xs font-medium rounded-md ${
                      chartMode === 'weekly'
                        ? 'bg-white text-[#0F2740] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Mingguan
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('monthly')}
                    className={`px-3 py-1 text-xs font-medium rounded-md ${
                      chartMode === 'monthly'
                        ? 'bg-white text-[#0F2740] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Bulanan
                  </button>
                </div>
              </div>

              <div className="h-52 flex items-end gap-2 sm:gap-4 pt-6 border-b border-[#EBF2F7]">
                {chartSeries.map((bucket) => {
                  const pct = Math.max(bucket.pages > 0 ? 8 : 2, Math.round((bucket.pages / maxChartPages) * 100));
                  return (
                    <div key={bucket.key} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                      <span className="text-[11px] font-mono tabular-nums text-slate-600">
                        {bucket.pages > 0 ? bucket.pages : ''}
                      </span>
                      <div
                        className={`w-full rounded-t-md transition-all ${
                          bucket.pages > 0 ? 'bg-[#0369A1]' : 'bg-[#E0F2FE]'
                        }`}
                        style={{ height: `${pct}%` }}
                        title={`${bucket.label}: ${bucket.pages} hal · ${formatMinutesLabel(bucket.minutes)}`}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 sm:gap-4 text-[11px] font-mono text-slate-500">
                {chartSeries.map((bucket) => (
                  <span key={bucket.key} className="flex-1 text-center truncate">
                    {bucket.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 bg-white border border-[#DCE7EE] rounded-xl p-6 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-[#0F2740]">Kategori Paling Sering Dibaca</h3>
                <p className="text-xs text-slate-500">Berdasarkan daftar baca &amp; sesi tercatat</p>
              </div>

              {topCategories.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  Belum ada data kategori. Mulai tandai buku atau catat sesi membaca Anda.
                </p>
              ) : (
                <div className="space-y-3">
                  {topCategories.map((cat) => {
                    const metric = cat.pages || cat.count;
                    const widthPct = Math.round((metric / maxCatMetric) * 100);
                    return (
                      <div key={cat.category} className="space-y-1">
                        <div className="flex justify-between gap-2 text-xs">
                          <span className="font-medium text-[#0F2740] truncate">{cat.category}</span>
                          <span className="font-mono tabular-nums text-slate-500 whitespace-nowrap">
                            {cat.pages} hal · {cat.count} buku
                          </span>
                        </div>
                        <div className="h-2 bg-[#E0F2FE] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0284C7] rounded-full"
                            style={{ width: `${Math.max(6, widthPct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Log New Reading Session Form */}
          <form
            onSubmit={handleLogSubmit}
            className="bg-white border border-[#CBE0EE] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0284C7]" />
              <h3 className="text-base font-semibold text-[#0F2740]">Catat Sesi Membaca</h3>
            </div>

            {feedback && (
              <p
                className={`text-xs rounded-lg px-3.5 py-2 border ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {feedback.text}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs text-slate-600">Pilih Buku</label>
                <select
                  value={logBookId || books[0]?.id || ''}
                  onChange={(e) => setLogBookId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
                >
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-600">Halaman Dibaca</label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={logPages}
                  onChange={(e) => setLogPages(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-600">Durasi (menit)</label>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  value={logMinutes}
                  onChange={(e) => setLogMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-600">Tanggal</label>
                <input
                  type="date"
                  value={logDate}
                  max={todayIsoDate()}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                maxLength={240}
                value={logNote}
                onChange={(e) => setLogNote(e.target.value)}
                placeholder="Catatan singkat sesi membaca (opsional)..."
                className="flex-1 px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
              />
              <button
                type="submit"
                disabled={logging || isSuspended || books.length === 0}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] disabled:opacity-50 rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {logging ? 'Menyimpan...' : 'Simpan Sesi'}
              </button>
            </div>
          </form>

          {/* Reading Shelf + Session History */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#DCE7EE] bg-[#EFF7FC]/60 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F2740]">Daftar Baca Saya</h3>
                <select
                  value={shelfFilter}
                  onChange={(e) => setShelfFilter(e.target.value as typeof shelfFilter)}
                  className="px-2.5 py-1 text-xs bg-white border border-[#CBE0EE] rounded-md"
                >
                  <option value="all">Semua ({readingList.length})</option>
                  <option value="completed">Selesai ({completedCount})</option>
                  <option value="reading">Sedang Dibaca ({readingCount})</option>
                  <option value="want_to_read">Ingin Dibaca ({wantToReadCount})</option>
                </select>
              </div>
              {filteredShelf.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  <BookOpen className="w-6 h-6 text-[#7DD3FC] mx-auto mb-2" />
                  Belum ada buku pada status ini. Ubah status baca dari Detail Buku di katalog.
                </div>
              ) : (
                <div className="divide-y divide-[#EBF2F7] max-h-80 overflow-y-auto">
                  {filteredShelf.map((entry) => {
                    const matchedBook = books.find((b) => b.id === entry.bookId);
                    return (
                      <div key={entry.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#0F2740] truncate">
                            {entry.bookTitle}
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            {entry.bookCategory} · {entry.pagesRead}/{entry.totalPages} hal ·{' '}
                            {formatMinutesLabel(entry.minutesSpent)}
                          </p>
                        </div>
                        {matchedBook ? (
                          <select
                            value={entry.status}
                            disabled={isSuspended}
                            onChange={(e) =>
                              onUpdateReadingStatus(matchedBook, e.target.value as ReadingStatus)
                            }
                            className="px-2.5 py-1 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-md shrink-0"
                          >
                            {(Object.keys(STATUS_LABELS) as ReadingStatus[]).map((st) => (
                              <option key={st} value={st}>
                                {STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-slate-500">{STATUS_LABELS[entry.status]}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#DCE7EE] bg-[#EFF7FC]/60 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#0F2740]">Riwayat Aktivitas Membaca</h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {readingLogs.length} sesi
                </span>
              </div>
              {readingLogs.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Belum ada riwayat sesi membaca tercatat.
                </div>
              ) : (
                <div className="divide-y divide-[#EBF2F7] max-h-80 overflow-y-auto">
                  {readingLogs.map((log) => (
                    <div key={log.id} className="px-5 py-3.5 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-medium text-[#0F2740] truncate">
                          {log.bookTitle}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-slate-500">
                          {log.activityDate} · {log.pagesRead} hal ·{' '}
                          {formatMinutesLabel(log.minutesSpent)}
                        </p>
                        {log.note && <p className="text-xs text-slate-600">{log.note}</p>}
                        <p className="text-[11px] text-slate-400">
                          Dicatat {formatTanggalId(log.createdAt, true)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteReadingLog(log.id)}
                        aria-label="Hapus catatan sesi membaca"
                        className="p-1.5 text-slate-400 hover:text-[#B91C1C]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
