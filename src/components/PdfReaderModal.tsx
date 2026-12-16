import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { auth } from '../firebase';
import type { Loan } from '../types';
import { formatTanggalId, hitungDetailTenggat } from '../utils/formatters';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type ReaderTheme = 'light' | 'sepia' | 'dark';

interface PdfReaderModalProps {
  loan: Loan | null;
  onClose: () => void;
  onSaveProgress: (loanId: string, page: number) => Promise<void>;
  onReturnBook: (loan: Loan) => Promise<void>;
}

export function PdfReaderModal({
  loan,
  onClose,
  onSaveProgress,
  onReturnBook,
}: PdfReaderModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  const [numPages, setNumPages] = useState<number>(1);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.15);
  const [theme, setTheme] = useState<ReaderTheme>('light');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [returning, setReturning] = useState<boolean>(false);

  const renderPage = useCallback(async (pageNum: number, currentScale: number) => {
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!pdf || !canvas) return;

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // Ignore cancellation
      }
    }

    try {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: currentScale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const context = canvas.getContext('2d');
      if (!context) return;

      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      const renderTask = page.render({
        canvasContext: context,
        viewport,
        canvas,
      });
      renderTaskRef.current = renderTask;
      await renderTask.promise;
    } catch (err) {
      if (err instanceof Error && err.name === 'RenderingCancelledException') {
        return;
      }
      setError('Gagal merender halaman dokumen PDF.');
    }
  }, []);

  useEffect(() => {
    if (!loan) return;
    let cancelled = false;
    let activeLoadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    async function loadPdf() {
      setLoading(true);
      setError('');
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) {
          throw new Error('Silakan masuk kembali untuk mengakses dokumen PDF.');
        }

        const res = await fetch(`/api/pdfs/${encodeURIComponent(loan!.pdfFileId)}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) {
          const payload = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(payload.error || 'Dokumen PDF tidak dapat dimuat.');
        }

        const buffer = await res.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        activeLoadingTask = loadingTask;
        const pdf = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }

        pdfDocRef.current = pdf;
        setNumPages(pdf.numPages);
        const initialPage = Math.min(Math.max(1, loan!.lastReadPage || 1), pdf.numPages);
        setCurrentPage(initialPage);
        setLoading(false);
        await renderPage(initialPage, scale);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Gagal memuat buku PDF.');
          setLoading(false);
        }
      }
    }

    loadPdf();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // Ignore
        }
      }
      if (activeLoadingTask) {
        activeLoadingTask.destroy().catch(() => undefined);
      }
      if (pdfDocRef.current) {
        pdfDocRef.current.cleanup().catch(() => undefined);
        pdfDocRef.current = null;
      }
    };
  }, [loan?.id, loan?.pdfFileId]);

  useEffect(() => {
    if (!loading && !error && pdfDocRef.current) {
      renderPage(currentPage, scale);
    }
  }, [currentPage, scale, loading, error, renderPage]);

  const goToPage = useCallback(
    (nextPage: number) => {
      if (!loan) return;
      const clamped = Math.min(Math.max(1, nextPage), numPages);
      setCurrentPage(clamped);
      onSaveProgress(loan.id, clamped).catch(() => undefined);
    },
    [loan, numPages, onSaveProgress]
  );

  useEffect(() => {
    if (!loan) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goToPage(currentPage + 1);
      if (e.key === 'ArrowLeft') goToPage(currentPage - 1);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [loan, currentPage, goToPage, onClose]);

  if (!loan) return null;

  const dueDetail = hitungDetailTenggat(loan.dueAt);
  const progressPercent = Math.round((currentPage / Math.max(1, numPages)) * 100);

  const canvasSurfaceFilter =
    theme === 'sepia'
      ? 'sepia-[0.28] contrast-[0.96] brightness-[0.98]'
      : theme === 'dark'
        ? 'invert-[0.9] hue-rotate-180 contrast-[0.95]'
        : '';

  const viewportBg =
    theme === 'dark'
      ? 'bg-slate-950'
      : theme === 'sepia'
        ? 'bg-[#EFE5D1]'
        : 'bg-[#E9F1F6]';

  const handleReturnClick = async () => {
    setReturning(true);
    try {
      await onReturnBook(loan);
      onClose();
    } finally {
      setReturning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#0F2740]/85"
      role="dialog"
      aria-modal="true"
      aria-label={`Pembaca PDF ${loan.bookTitle}`}
    >
      {/* Top Reader Toolbar */}
      <header className="bg-[#EFF7FC] border-b border-[#CBE0EE] px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="truncate">{loan.bookAuthor}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums whitespace-nowrap">
              Tenggat {formatTanggalId(loan.dueAt, true)}
            </span>
          </div>
          <h2 className="text-base lg:text-lg font-semibold text-[#0F2740] truncate">
            {loan.bookTitle}
          </h2>
        </div>

        {/* Center Page & Zoom Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center border border-[#CBE0EE] rounded-lg bg-white px-1 py-1">
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1 || loading}
              aria-label="Halaman sebelumnya"
              className="p-1.5 text-[#0F2740] hover:bg-[#EFF7FC] rounded disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-mono tabular-nums text-[#0F2740] whitespace-nowrap">
              Hal. {currentPage} / {numPages}
            </span>
            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage >= numPages || loading}
              aria-label="Halaman berikutnya"
              className="p-1.5 text-[#0F2740] hover:bg-[#EFF7FC] rounded disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center border border-[#CBE0EE] rounded-lg bg-white px-1 py-1">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.7, Number((s - 0.15).toFixed(2))))}
              aria-label="Perkecil tampilan"
              className="p-1.5 text-[#0F2740] hover:bg-[#EFF7FC] rounded transition-colors"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-mono tabular-nums text-[#0F2740] whitespace-nowrap">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(2.0, Number((s + 0.15).toFixed(2))))}
              aria-label="Perbesar tampilan"
              className="p-1.5 text-[#0F2740] hover:bg-[#EFF7FC] rounded transition-colors"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden sm:flex items-center border border-[#CBE0EE] rounded-lg bg-[#E0F2FE]/80 p-1 gap-1">
            {(
              [
                { id: 'light', label: 'Terang' },
                { id: 'sepia', label: 'Sepia' },
                { id: 'dark', label: 'Gelap' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  theme === opt.id
                    ? 'bg-white text-[#0F2740] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F2740]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReturnClick}
            disabled={returning}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F2740] border border-[#CBE0EE] bg-white hover:bg-[#E0F2FE]/60 rounded-lg transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#0284C7]" />
            {returning ? 'Mengembalikan...' : 'Kembalikan Buku'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pembaca PDF"
            className="p-2 text-slate-600 hover:text-[#0F2740] hover:bg-white/80 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Thin reading depth indicator */}
      <div className="h-1 w-full bg-[#DCE7EE] shrink-0">
        <div
          className="h-full bg-[#0284C7] transition-transform duration-150 origin-left"
          style={{ transform: `scaleX(${progressPercent / 100})` }}
        />
      </div>

      {/* Overdue Warning Ribbon inside Reader */}
      {dueDetail.isOverdue && (
        <div className="bg-red-50 border-b border-red-200 px-6 py-2.5 flex items-center justify-between gap-4 text-sm text-red-900 shrink-0">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" />
            <span>
              Pinjaman buku ini telah melewati batas pengembalian ({dueDetail.overdueLabel}). Mohon segera kembalikan setelah selesai membaca.
            </span>
          </div>
          <button
            type="button"
            onClick={handleReturnClick}
            disabled={returning}
            className="px-3 py-1.5 text-xs font-semibold bg-[#B91C1C] text-white rounded-md hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0"
          >
            Kembalikan Sekarang
          </button>
        </div>
      )}

      {/* Main Scrollable PDF Page Canvas */}
      <div className={`flex-1 overflow-auto p-4 sm:p-8 flex justify-center items-start ${viewportBg}`}>
        {loading && (
          <div className="my-20 bg-white border border-[#CBE0EE] rounded-xl px-8 py-6 text-center space-y-2 shadow-xs">
            <p className="text-sm font-medium text-[#0F2740]">Memuat dokumen PDF...</p>
            <p className="text-xs text-slate-500">Menyiapkan halaman baca untuk Anda</p>
          </div>
        )}

        {error && !loading && (
          <div className="my-20 max-w-md bg-white border border-red-200 rounded-xl p-6 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 text-[#B91C1C] font-semibold text-sm">
              <AlertTriangle className="w-4 h-4" />
              Gagal Membuka Dokumen
            </div>
            <p className="text-sm text-slate-600">{error}</p>
          </div>
        )}

        {!loading && !error && (
          <div className="shadow-2xl border border-[#CBE0EE] bg-white">
            <canvas ref={canvasRef} className={`block ${canvasSurfaceFilter}`} />
          </div>
        )}
      </div>
    </div>
  );
}
