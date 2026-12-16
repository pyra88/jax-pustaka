import { useState } from 'react';
import { BookOpen, Clock, X } from 'lucide-react';
import type { Book } from '../types';
import { BookCoverImage } from './BookCoverImage';

interface BorrowModalProps {
  book: Book | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirmBorrow: (book: Book, durationMinutes: number) => Promise<void>;
}

const DURATION_OPTIONS = [
  {
    id: '7d',
    label: '7 Hari',
    sublabel: 'Durasi pinjam standar perpustakaan',
    minutes: 7 * 24 * 60,
  },
  {
    id: '14d',
    label: '14 Hari',
    sublabel: 'Cocok untuk studi dan penulisan riset',
    minutes: 14 * 24 * 60,
  },
  {
    id: '1m',
    label: '1 Menit (Simulasi Uji Terlambat)',
    sublabel: 'Otomatis memicu notifikasi keterlambatan setelah 1 menit',
    minutes: 1,
  },
];

export function BorrowModal({
  book,
  isSubmitting,
  onClose,
  onConfirmBorrow,
}: BorrowModalProps) {
  const [selectedId, setSelectedId] = useState<string>('7d');

  if (!book) return null;

  const selectedOption = DURATION_OPTIONS.find((opt) => opt.id === selectedId) ?? DURATION_OPTIONS[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConfirmBorrow(book, selectedOption.minutes);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F2740]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="borrow-modal-title"
    >
      <div className="bg-[#FAF6EE] border border-[#CBE0EE] rounded-xl max-w-xl w-full overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#CBE0EE] bg-[#EFF7FC]">
          <h2 id="borrow-modal-title" className="text-lg font-semibold text-[#0F2740]">
            Konfirmasi Peminjaman Daring
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-2 text-slate-600 hover:text-[#0F2740] rounded-lg hover:bg-white/70 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="flex gap-5 items-start">
            <div className="w-24 aspect-[3/4] shrink-0 rounded-md overflow-hidden border border-[#DCE7EE] bg-[#EFF7FC]">
              <BookCoverImage src={book.coverUrl} title={book.title} author={book.author} />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{book.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{book.year}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{book.pageCount} halaman</span>
              </div>
              <h3 className="text-xl font-semibold text-[#0F2740] leading-snug">{book.title}</h3>
              <p className="text-sm text-slate-600">{book.author}</p>
              <p className="text-xs text-[#0369A1] font-mono tabular-nums pt-1">
                Tersedia {book.availableCopies} dari {book.totalCopies} salinan digital
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center gap-2 text-sm font-medium text-[#0F2740]">
              <Clock className="w-4 h-4 text-[#0284C7]" />
              Pilih Durasi Peminjaman
            </label>
            <div className="space-y-2">
              {DURATION_OPTIONS.map((opt) => {
                const active = opt.id === selectedId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedId(opt.id)}
                    className={`w-full text-left px-4 py-3 rounded-lg border transition-colors ${
                      active
                        ? 'bg-white border-[#0284C7] ring-1 ring-[#0284C7]'
                        : 'bg-white/80 border-[#DCE7EE] hover:border-[#93C5E8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-semibold text-[#0F2740]">{opt.label}</span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          active ? 'border-[#0284C7]' : 'border-slate-300'
                        }`}
                      >
                        {active && <span className="w-2 h-2 rounded-full bg-[#0284C7]" />}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{opt.sublabel}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed border-t border-[#E6DEC8] pt-4">
            Setelah dipinjam, buku PDF dapat langsung dibaca melalui pembaca terintegrasi di Tatang Lib. Sistem akan mengirim notifikasi otomatis apabila melewati batas pengembalian.
          </p>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-[#0F2740] hover:bg-[#EFF7FC] rounded-lg border border-[#CBE0EE] bg-white transition-colors whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || book.availableCopies < 1}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#0369A1] hover:bg-[#075985] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              {isSubmitting ? 'Memproses...' : 'Pinjam & Baca Sekarang'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
