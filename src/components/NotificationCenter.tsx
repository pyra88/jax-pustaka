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
      <section className="max-w-3xl mx-auto py-16 px-6 text-center space-y-4 bg-white border border-stone-200 rounded-xl">
        <Bell className="w-8 h-8 text-[#9A3412] mx-auto" />
        <h2 className="text-2xl font-semibold text-stone-900">
          Pusat Notifikasi Pengembalian
        </h2>
        <p className="text-sm text-stone-600 max-w-md mx-auto leading-relaxed">
          Masuk dengan akun Google Anda untuk menerima pengingat otomatis apabila masa peminjaman buku hampir berakhir atau mengalami keterlambatan.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#9A3412] text-white rounded-lg hover:bg-[#7C2D12] transition-colors whitespace-nowrap"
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-stone-500">
            Sistem Pengingat Otomatis
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-stone-900">
            Notifikasi Sirkulasi &amp; Keterlambatan
          </h2>
          <p className="text-sm text-stone-600">
            Pemantauan tenggat berjalan otomatis setiap kali sesi pinjaman aktif melewati batas waktu pengembalian.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => onMarkAllRead()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-stone-800 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Tandai Semua Dibaca ({unreadCount})
            </button>
          )}
        </div>
      </div>

      {/* Segmented Filter Control */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-stone-100 border border-stone-200 rounded-lg">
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
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Notification List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-2">
          <Bell className="w-7 h-7 text-stone-400 mx-auto" />
          <p className="text-base font-medium text-stone-900">Tidak ada notifikasi pada filter ini</p>
          <p className="text-sm text-stone-500">
            Notifikasi otomatis akan muncul di sini saat buku mendekati tenggat atau terlambat dikembalikan.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-200 overflow-hidden">
          {filtered.map((notif) => {
            const linkedLoan = loanMap.get(notif.loanId);
            const isOverdue = notif.type === 'overdue_auto' || notif.type === 'admin_reminder';
            const isActiveLoan = linkedLoan && linkedLoan.status !== 'returned';

            return (
              <article
                key={notif.id}
                className={`p-5 sm:p-6 transition-colors ${
                  notif.isRead ? 'bg-white' : 'bg-[#FAF6EF]'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold ${
                          isOverdue ? 'text-red-700' : 'text-amber-700'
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
                            : 'Pengingat Jatuh Tempo'}
                      </span>
                      <span aria-hidden="true" className="text-stone-300">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-stone-500">
                        {formatTanggalId(notif.createdAt, true)}
                      </span>
                      {!notif.isRead && (
                        <>
                          <span aria-hidden="true" className="text-stone-300">
                            ·
                          </span>
                          <span className="font-semibold text-[#9A3412]">Baru</span>
                        </>
                      )}
                    </div>

                    <h3 className="text-base font-semibold text-stone-900">{notif.title}</h3>
                    <p className="text-sm text-stone-700 leading-relaxed max-w-3xl">
                      {notif.message}
                    </p>
                    <p className="text-xs text-stone-500">
                      Koleksi: <span className="font-medium text-stone-700">{notif.bookTitle}</span>
                      {linkedLoan?.status === 'returned' && ' · Sudah dikembalikan'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isActiveLoan && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenReader(linkedLoan)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-800 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors whitespace-nowrap"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Baca PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReturn(linkedLoan)}
                          disabled={busyLoanId === linkedLoan.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] disabled:opacity-50 transition-colors whitespace-nowrap"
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
                        className="px-3 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition-colors whitespace-nowrap"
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
