import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  Clock,
  Heart,
  Mail,
  RotateCcw,
  Sparkles,
  Trophy,
  UserCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Book, LibraryNotification, Loan, UserProfile } from '../types';
import { formatTanggalId, hitungDetailTenggat } from '../utils/formatters';
import { BookCoverImage } from './BookCoverImage';

interface MemberDashboardProps {
  firebaseUser: User;
  profile: UserProfile | null;
  books: Book[];
  loans: Loan[];
  notifications: LibraryNotification[];
  favoriteCount: number;
  activeReservationCount: number;
  completedReadingCount: number;
  joinedChallengeCount?: number;
  earnedBadgeCount?: number;
  nowMs: number;
  onOpenReader: (loan: Loan) => void;
  onReturnBook: (loan: Loan) => Promise<void>;
  onNavigate: (
    section:
      | 'katalog'
      | 'pinjaman'
      | 'notifikasi'
      | 'profil'
      | 'favorit'
      | 'reservasi'
      | 'statistik'
      | 'rekomendasi'
      | 'challenge'
      | 'badge'
      | 'kutipan'
      | 'buku-minggu-ini'
  ) => void;
  onResendVerification: () => Promise<void>;
}

export function MemberDashboard({
  firebaseUser,
  profile,
  books,
  loans,
  notifications,
  favoriteCount,
  activeReservationCount,
  completedReadingCount,
  joinedChallengeCount = 0,
  earnedBadgeCount = 0,
  nowMs,
  onOpenReader,
  onReturnBook,
  onNavigate,
  onResendVerification,
}: MemberDashboardProps) {
  const activeLoans = useMemo(() => loans.filter((l) => l.status !== 'returned'), [loans]);
  const overdueLoans = useMemo(
    () =>
      activeLoans.filter(
        (l) => l.status === 'overdue' || hitungDetailTenggat(l.dueAt, nowMs).isOverdue
      ),
    [activeLoans, nowMs]
  );
  const returnedCount = useMemo(
    () => loans.filter((l) => l.status === 'returned').length,
    [loans]
  );
  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.isRead),
    [notifications]
  );

  const bookPageMap = useMemo(() => new Map(books.map((b) => [b.id, b.pageCount])), [books]);
  const isSuspended = profile?.status === 'suspended';

  return (
    <section className="space-y-8">
      {/* Header Greeting */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#CBE0EE] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Dasbor Anggota · {profile?.role === 'admin' ? 'Administrator' : 'Member'}
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
            Selamat datang, {profile?.displayName || firebaseUser.displayName || 'Anggota'}
          </h2>
          <p className="text-sm text-slate-600">
            Ringkasan peminjaman aktif, progres membaca PDF, dan status akun perpustakaan Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('katalog')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0369A1] rounded-lg hover:bg-[#075985] transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Jelajahi Katalog
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profil')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC] transition-colors whitespace-nowrap"
          >
            <UserCircle className="w-3.5 h-3.5 text-[#0284C7]" />
            Kelola Profil
          </button>
        </div>
      </div>

      {/* Account Status / Verification Alerts */}
      {isSuspended && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 flex items-start gap-3 text-sm text-red-900">
          <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
          <p>
            Akun Anda sedang ditangguhkan oleh administrator. Anda masih dapat melihat riwayat dan profil, tetapi peminjaman buku baru sementara dibatasi.
          </p>
        </div>
      )}

      {!firebaseUser.emailVerified && !isSuspended && (
        <div className="bg-[#EFF7FC] border border-[#BAE6FD] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#0F2740]">
          <div className="flex items-start gap-2.5">
            <Mail className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
            <span>
              Email <strong>{firebaseUser.email}</strong> belum terverifikasi. Verifikasi email untuk keamanan akun yang lebih baik.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onResendVerification()}
            className="px-3.5 py-1.5 text-xs font-semibold text-[#0369A1] bg-white border border-[#BAE6FD] rounded-lg hover:bg-[#E0F2FE]/60 transition-colors whitespace-nowrap shrink-0"
          >
            Kirim Ulang Email Verifikasi
          </button>
        </div>
      )}

      {/* 4-Column Tabular KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Pinjaman Aktif</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740] mt-1">
            {activeLoans.length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Terlambat Kembali</p>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${
              overdueLoans.length > 0 ? 'text-[#B91C1C]' : 'text-[#0F2740]'
            }`}
          >
            {overdueLoans.length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Selesai Dikembalikan</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740] mt-1">
            {returnedCount}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Notifikasi Baru</p>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${
              unreadNotifs.length > 0 ? 'text-[#B91C1C]' : 'text-[#0F2740]'
            }`}
          >
            {unreadNotifs.length}
          </p>
        </div>
      </div>

      {/* Quick Access Modules (Phase 1) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('favorit')}
          className="bg-white border border-[#DCE7EE] hover:border-[#0284C7] rounded-xl p-4 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div className="flex items-center gap-3">
            <Heart className="w-5 h-5 text-[#B91C1C] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#0F2740]">Koleksi Favorit</p>
              <p className="text-xs font-mono tabular-nums text-slate-500">
                {favoriteCount} buku tersimpan
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reservasi')}
          className="bg-white border border-[#DCE7EE] hover:border-[#0284C7] rounded-xl p-4 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div className="flex items-center gap-3">
            <CalendarClock className="w-5 h-5 text-[#0284C7] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#0F2740]">Reservasi Buku</p>
              <p className="text-xs font-mono tabular-nums text-slate-500">
                {activeReservationCount} permintaan aktif
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('statistik')}
          className="bg-white border border-[#DCE7EE] hover:border-[#0284C7] rounded-xl p-4 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div className="flex items-center gap-3">
            <BarChart3 className="w-5 h-5 text-emerald-700 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#0F2740]">Statistik Membaca</p>
              <p className="text-xs font-mono tabular-nums text-slate-500">
                {completedReadingCount} selesai dibaca
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>
      </div>

      {/* Quick Access Modules (Phase 2) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('rekomendasi')}
          className="bg-[#EFF7FC] border border-[#CBE0EE] hover:border-[#0284C7] rounded-xl p-4 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-[#0369A1] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#0F2740]">Rekomendasi Buku</p>
              <p className="text-xs text-slate-600">Sesuai minat &amp; riwayat Anda</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#0369A1] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('challenge')}
          className="bg-[#EFF7FC] border border-[#CBE0EE] hover:border-[#0284C7] rounded-xl p-4 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-[#B91C1C] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#0F2740]">Reading Challenge</p>
              <p className="text-xs font-mono tabular-nums text-slate-600">
                {joinedChallengeCount} tantangan diikuti
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#0369A1] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('badge')}
          className="bg-[#EFF7FC] border border-[#CBE0EE] hover:border-[#0284C7] rounded-xl p-4 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div className="flex items-center gap-3">
            <Award className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#0F2740]">Badge Collection</p>
              <p className="text-xs font-mono tabular-nums text-slate-600">
                {earnedBadgeCount} badge diperoleh
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#0369A1] shrink-0" />
        </button>
      </div>

      {/* Main Asymmetric Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Active Reading List */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-[#0F2740]">Bacaan Aktif Anda</h3>
            <button
              type="button"
              onClick={() => onNavigate('pinjaman')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0369A1] hover:underline"
            >
              Semua pinjaman
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeLoans.length === 0 ? (
            <div className="bg-white border border-[#DCE7EE] rounded-xl p-10 text-center space-y-3">
              <BookOpen className="w-7 h-7 text-[#7DD3FC] mx-auto" />
              <p className="text-sm font-medium text-[#0F2740]">
                Belum ada buku yang sedang dipinjam
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Telusuri katalog Tatang Lib untuk meminjam buku digital dan mulai membaca langsung di dalam aplikasi.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('katalog')}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0369A1] rounded-lg hover:bg-[#075985] transition-colors"
              >
                Cari Buku di Katalog
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {activeLoans.slice(0, 4).map((loan) => {
                const detail = hitungDetailTenggat(loan.dueAt, nowMs);
                const isOverdue = loan.status === 'overdue' || detail.isOverdue;
                const totalPages = bookPageMap.get(loan.bookId) || Math.max(loan.lastReadPage, 1);
                const progress = Math.min(100, Math.round((loan.lastReadPage / totalPages) * 100));

                return (
                  <article
                    key={loan.id}
                    className={`bg-white border rounded-xl p-4 sm:p-5 flex gap-4 sm:gap-5 ${
                      isOverdue ? 'border-red-300' : 'border-[#DCE7EE]'
                    }`}
                  >
                    <div className="w-20 aspect-[3/4] rounded-md overflow-hidden border border-[#DCE7EE] shrink-0">
                      <BookCoverImage
                        src={loan.bookCoverUrl}
                        title={loan.bookTitle}
                        author={loan.bookAuthor}
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              isOverdue ? 'text-[#B91C1C] font-semibold' : 'text-emerald-800'
                            }`}
                          >
                            {isOverdue ? (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            ) : (
                              <Clock className="w-3.5 h-3.5" />
                            )}
                            {detail.overdueLabel}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-slate-500">
                            Tenggat {formatTanggalId(loan.dueAt)}
                          </span>
                        </div>
                        <h4 className="text-base font-semibold text-[#0F2740] truncate">
                          {loan.bookTitle}
                        </h4>
                        <p className="text-xs text-slate-600">{loan.bookAuthor}</p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                          <span>
                            Progres baca: Hal. {loan.lastReadPage} / {totalPages}
                          </span>
                          <span>{progress}%</span>
                        </div>
                        <div className="h-1.5 bg-[#E0F2FE] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0284C7] rounded-full transition-transform duration-150 origin-left"
                            style={{ transform: `scaleX(${progress / 100})` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenReader(loan)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg transition-colors whitespace-nowrap"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Baca PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => onReturnBook(loan)}
                          disabled={isSuspended}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] hover:bg-[#EFF7FC] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Kembalikan
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Recent Notifications & Profile Snapshot */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F2740]">Ringkasan Akun</h3>
              <button
                type="button"
                onClick={() => onNavigate('profil')}
                className="text-xs font-medium text-[#0369A1] hover:underline"
              >
                Edit
              </button>
            </div>
            <dl className="divide-y divide-[#EBF2F7] text-sm">
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-slate-500">Email</dt>
                <dd className="text-[#0F2740] truncate font-medium">{firebaseUser.email}</dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-slate-500">Peran</dt>
                <dd className="text-[#0F2740] font-medium">
                  {profile?.role === 'admin' ? 'Administrator' : 'Anggota (Member)'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-slate-500">Status</dt>
                <dd className={isSuspended ? 'text-[#B91C1C] font-semibold' : 'text-emerald-800 font-medium'}>
                  {isSuspended ? 'Ditangguhkan' : 'Aktif'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-slate-500">Bergabung</dt>
                <dd className="text-slate-700 font-mono tabular-nums text-xs">
                  {formatTanggalId(profile?.createdAt)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F2740]">Notifikasi Terbaru</h3>
              <button
                type="button"
                onClick={() => onNavigate('notifikasi')}
                className="text-xs font-medium text-[#0369A1] hover:underline"
              >
                Lihat semua
              </button>
            </div>

            {notifications.length === 0 ? (
              <div className="py-6 text-center space-y-1.5">
                <Bell className="w-5 h-5 text-[#7DD3FC] mx-auto" />
                <p className="text-xs text-slate-500">Belum ada pengingat keterlambatan.</p>
              </div>
            ) : (
              <div className="divide-y divide-[#EBF2F7]">
                {notifications.slice(0, 3).map((notif) => (
                  <div key={notif.id} className="py-3 space-y-1">
                    <p className="text-xs font-semibold text-[#0F2740] line-clamp-1">
                      {notif.title}
                    </p>
                    <p className="text-xs text-slate-600 line-clamp-2">{notif.message}</p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-400">
                      {formatTanggalId(notif.createdAt, true)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
