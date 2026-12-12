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
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="borrow-modal-title"
    >
      <div className="bg-[#FBF9F5] border border-stone-200 rounded-xl max-w-xl w-full overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-white">
          <h2 id="borrow-modal-title" className="text-lg font-semibold text-stone-900">
            Konfirmasi Peminjaman Daring
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-2 text-stone-500 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="flex gap-5 items-start">
            <div className="w-24 aspect-[3/4] shrink-0 rounded-md overflow-hidden border border-stone-200 bg-stone-100">
              <BookCoverImage src={book.coverUrl} title={book.title} author={book.author} />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 text-xs text-stone-500">
                <span>{book.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{book.year}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{book.pageCount} halaman</span>
              </div>
              <h3 className="text-xl font-semibold text-stone-900 leading-snug">{book.title}</h3>
              <p className="text-sm text-stone-600">{book.author}</p>
              <p className="text-xs text-stone-500 font-mono tabular-nums pt-1">
                Tersedia {book.availableCopies} dari {book.totalCopies} salinan digital
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center gap-2 text-sm font-medium text-stone-800">
              <Clock className="w-4 h-4 text-[#9A3412]" />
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
                        ? 'bg-white border-[#9A3412] ring-1 ring-[#9A3412]'
                        : 'bg-white/70 border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-semibold text-stone-900">{opt.label}</span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          active ? 'border-[#9A3412]' : 'border-stone-300'
                        }`}
                      >
                        {active && <span className="w-2 h-2 rounded-full bg-[#9A3412]" />}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">{opt.sublabel}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-stone-600 leading-relaxed border-t border-stone-200 pt-4">
            Setelah dipinjam, buku PDF dapat langsung dibaca melalui pembaca terintegrasi di aplikasi. Sistem akan mengirim notifikasi otomatis apabila melewati batas pengembalian.
          </p>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-stone-700 hover:text-stone-900 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 transition-colors whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || book.availableCopies < 1}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#9A3412] hover:bg-[#7C2D12] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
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
