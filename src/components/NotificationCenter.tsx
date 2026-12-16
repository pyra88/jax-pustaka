import { useMemo, useState } from 'react';
import { AlertTriangle, Bell, BookOpen, CheckCheck, Clock, RotateCcw } from 'lucide-react';
import type { LibraryNotification, Loan } from '../types';
import { formatTanggalId } from '../utils/formatters';

interface NotificationCenterProps {
  notifications: LibraryNotification[];
  loans: Loan[];
  isSignedIn: boolean;
  onSignIn: () => void;
  onMarkRead: (notifId: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onOpenReader: (loan: Loan) => void;
  onReturnBook: (loan: Loan) => Promise<void>;
}

export function NotificationCenter({
  notifications,
  loans,
  isSignedIn,
  onSignIn,
  onMarkRead,
  onMarkAllRead,
  onOpenReader,
  onReturnBook,
}: NotificationCenterProps) {
  const [filter, setFilter] = useState<'all' | 'unread' | 'overdue'>('all');
  const [busyLoanId, setBusyLoanId] = useState<string | null>(null);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === 'unread') return !n.isRead;
      if (filter === 'overdue') return n.type === 'overdue_auto' || n.type === 'admin_reminder';
      return true;
    });
  }, [notifications, filter]);

  if (!isSignedIn) {
    return (
      <section className="max-w-3xl mx-auto py-16 px-6 text-center space-y-4 bg-white border border-[#DCE7EE] rounded-xl">
        <Bell className="w-8 h-8 text-[#0284C7] mx-auto" />
        <h2 className="text-2xl font-semibold text-[#0F2740]">
          Pusat Notifikasi Pengembalian
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          Masuk dengan akun anggota Anda untuk menerima pengingat otomatis apabila masa peminjaman buku hampir berakhir atau mengalami keterlambatan.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#0369A1] text-white rounded-lg hover:bg-[#075985] transition-colors whitespace-nowrap"
        >
          Masuk untuk Melihat Notifikasi
        </button>
      </section>
    );
  }

  const loanMap = new Map(loans.map((l) => [l.id, l]));

  const handleReturn = async (loan: Loan) => {
    setBusyLoanId(loan.id);
    try {
      await onReturnBook(loan);
    } finally {
      setBusyLoanId(null);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#CBE0EE] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Sistem Pengingat Otomatis
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
            Notifikasi Sirkulasi &amp; Keterlambatan
          </h2>
          <p className="text-sm text-slate-600">
            Pemantauan tenggat berjalan otomatis setiap kali sesi pinjaman aktif melewati batas waktu pengembalian.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => onMarkAllRead()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC] transition-colors whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5 text-[#0284C7]" />
              Tandai Semua Dibaca ({unreadCount})
            </button>
          )}
        </div>
      </div>

      {/* Segmented Filter Control */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#E0F2FE]/80 border border-[#CBE0EE] rounded-lg">
          {(
            [
              { id: 'all', label: `Semua (${notifications.length})` },
              { id: 'unread', label: `Belum Dibaca (${unreadCount})` },
              { id: 'overdue', label: 'Keterlambatan' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-[#0F2740] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F2740]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Notification List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center space-y-2">
          <Bell className="w-7 h-7 text-[#7DD3FC] mx-auto" />
          <p className="text-base font-medium text-[#0F2740]">Tidak ada notifikasi pada filter ini</p>
          <p className="text-sm text-slate-500">
            Notifikasi otomatis akan muncul di sini saat buku mendekati tenggat atau terlambat dikembalikan.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#DCE7EE] rounded-xl divide-y divide-[#E4EEF5] overflow-hidden">
          {filtered.map((notif) => {
            const linkedLoan = notif.loanId ? loanMap.get(notif.loanId) : undefined;
            const isOverdue = notif.type === 'overdue_auto' || notif.type === 'admin_reminder';
            const isActiveLoan = linkedLoan && linkedLoan.status !== 'returned';

            return (
              <article
                key={notif.id}
                className={`p-5 sm:p-6 transition-colors ${
                  notif.isRead ? 'bg-white' : 'bg-[#EFF7FC]'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold ${
                          isOverdue ? 'text-[#B91C1C]' : 'text-[#0369A1]'
                        }`}
                      >
                        {isOverdue ? (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                        )}
                        {notif.type === 'overdue_auto'
                          ? 'Peringatan Terlambat Otomatis'
                          : notif.type === 'admin_reminder'
                            ? 'Pengingat Admin'
                            : notif.type === 'reservation_update'
                              ? 'Pembaruan Reservasi'
                              : notif.type === 'challenge_completed'
                                ? 'Target Challenge Tercapai'
                                : notif.type === 'badge_earned'
                                  ? 'Badge Baru Diperoleh'
                                  : 'Pengingat Jatuh Tempo'}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {formatTanggalId(notif.createdAt, true)}
                      </span>
                      {!notif.isRead && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-semibold text-[#B91C1C]">Baru</span>
                        </>
                      )}
                    </div>

                    <h3 className="text-base font-semibold text-[#0F2740]">{notif.title}</h3>
                    <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">
                      {notif.message}
                    </p>
                    <p className="text-xs text-slate-500">
                      Koleksi: <span className="font-medium text-[#0F2740]">{notif.bookTitle}</span>
                      {linkedLoan?.status === 'returned' && ' · Sudah dikembalikan'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isActiveLoan && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenReader(linkedLoan)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC] transition-colors whitespace-nowrap"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[#0284C7]" />
                          Baca PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReturn(linkedLoan)}
                          disabled={busyLoanId === linkedLoan.id}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap ${
                            isOverdue
                              ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                              : 'bg-[#0369A1] hover:bg-[#075985]'
                          }`}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {busyLoanId === linkedLoan.id ? 'Memproses...' : 'Kembalikan Buku'}
                        </button>
                      </>
                    )}
                    {!notif.isRead && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(notif.id)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-[#0F2740] rounded-lg hover:bg-white transition-colors whitespace-nowrap"
                      >
                        Tandai Dibaca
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
