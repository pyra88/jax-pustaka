import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { ADMIN_EMAIL, auth } from '../firebase';
import { COVER_PRESETS } from '../seedBooks';
import type { Book, LibraryNotification, Loan, UserProfile } from '../types';
import {
  formatTanggalId,
  formatUkuranFile,
  hitungDetailTenggat,
} from '../utils/formatters';

interface AdminDashboardProps {
  profile: UserProfile | null;
  books: Book[];
  loans: Loan[];
  notifications: LibraryNotification[];
  onCreateBook: (book: Omit<Book, 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateBookCopies: (book: Book, delta: number) => Promise<void>;
  onDeleteBook: (book: Book) => Promise<void>;
  onSimulateOverdue: (loan: Loan) => Promise<void>;
  onSendManualReminder: (loan: Loan) => Promise<void>;
  onAdminReturnLoan: (loan: Loan) => Promise<void>;
}

const CATEGORIES = [
  'Filsafat & Budaya',
  'Ilmu Komputer',
  'Arsitektur & Desain',
  'Ekologi & Ekonomi',
  'Sastra & Sejarah',
  'Sains & Teknologi',
];

export function AdminDashboard({
  profile,
  books,
  loans,
  notifications,
  onCreateBook,
  onUpdateBookCopies,
  onDeleteBook,
  onSimulateOverdue,
  onSendManualReminder,
  onAdminReturnLoan,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'upload' | 'katalog' | 'keterlambatan'>('upload');

  // Upload PDF Form State
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [isbn, setIsbn] = useState('978-602-8412-90-6');
  const [year, setYear] = useState(2026);
  const [totalCopies, setTotalCopies] = useState(3);
  const [synopsis, setSynopsis] = useState('');
  const [coverUrl, setCoverUrl] = useState(COVER_PRESETS[0].url);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Table Filters
  const [bookSearch, setBookSearch] = useState('');
  const [loanFilter, setLoanFilter] = useState<'all' | 'overdue' | 'active'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const isAdmin = profile?.role === 'admin' && profile.email === ADMIN_EMAIL;

  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
    );
  }, [books, bookSearch]);

  const monitoredLoans = useMemo(() => {
    return loans.filter((l) => {
      if (l.status === 'returned') return loanFilter === 'all';
      const detail = hitungDetailTenggat(l.dueAt);
      if (loanFilter === 'overdue') return l.status === 'overdue' || detail.isOverdue;
      if (loanFilter === 'active') return l.status === 'active' && !detail.isOverdue;
      return true;
    });
  }, [loans, loanFilter]);

  const overdueCount = useMemo(
    () =>
      loans.filter(
        (l) => l.status !== 'returned' && (l.status === 'overdue' || hitungDetailTenggat(l.dueAt).isOverdue)
      ).length,
    [loans]
  );

  const activeLoanCount = useMemo(
    () => loans.filter((l) => l.status !== 'returned').length,
    [loans]
  );

  if (!isAdmin) {
    return (
      <section className="max-w-2xl mx-auto bg-white border border-stone-200 rounded-xl p-10 text-center space-y-4">
        <Lock className="w-8 h-8 text-stone-500 mx-auto" />
        <h2 className="text-2xl font-semibold text-stone-900">Akses Khusus Administrator</h2>
        <p className="text-sm text-stone-600 leading-relaxed">
          Dasbor unggah PDF dan pemantauan keterlambatan hanya tersedia untuk akun administrator terverifikasi ({ADMIN_EMAIL}). Anda saat ini dapat meminjam dan membaca buku sebagai anggota perpustakaan.
        </p>
      </section>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] || null;
    setUploadStatus(null);
    if (!selected) {
      setPdfFile(null);
      return;
    }
    if (selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf')) {
      setUploadStatus({ type: 'err', text: 'Berkas harus berformat PDF (.pdf).' });
      return;
    }
    if (selected.size > 25 * 1024 * 1024) {
      setUploadStatus({ type: 'err', text: 'Ukuran berkas maksimal 25 MB.' });
      return;
    }
    setPdfFile(selected);
    if (!title) {
      const cleanName = selected.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
      setTitle(cleanName.slice(0, 120));
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfFile) {
      setUploadStatus({ type: 'err', text: 'Pilih berkas PDF terlebih dahulu.' });
      return;
    }
    if (!title.trim() || !author.trim() || !synopsis.trim()) {
      setUploadStatus({ type: 'err', text: 'Judul, penulis, dan sinopsis wajib diisi.' });
      return;
    }

    setUploading(true);
    setUploadStatus(null);

    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sesi admin tidak valid. Silakan masuk kembali.');

      const formData = new FormData();
      formData.append('pdf', pdfFile);

      const uploadRes = await fetch('/api/pdfs/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const uploadJson = (await uploadRes.json()) as {
        pdfFileId?: string;
        pdfFileName?: string;
        fileSizeBytes?: number;
        pageCount?: number;
        error?: string;
      };

      if (!uploadRes.ok || !uploadJson.pdfFileId) {
        throw new Error(uploadJson.error || 'Gagal mengunggah file PDF ke server.');
      }

      const bookId = `book_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await onCreateBook({
        id: bookId,
        title: title.trim(),
        author: author.trim(),
        category,
        isbn: isbn.trim() || '978-602-0000-00-0',
        year: Number(year) || 2026,
        pageCount: uploadJson.pageCount || 1,
        synopsis: synopsis.trim(),
        coverUrl,
        pdfFileId: uploadJson.pdfFileId,
        pdfFileName: uploadJson.pdfFileName || pdfFile.name,
        fileSizeBytes: uploadJson.fileSizeBytes || pdfFile.size,
        totalCopies: Math.max(1, Number(totalCopies) || 1),
        availableCopies: Math.max(1, Number(totalCopies) || 1),
        isSeeded: false,
        uploadedBy: profile.uid,
      });

      setPdfFile(null);
      setTitle('');
      setAuthor('');
      setSynopsis('');
      setTotalCopies(3);
      setUploadStatus({
        type: 'ok',
        text: `Buku PDF berhasil diunggah (${uploadJson.pageCount} halaman) dan ditambahkan ke katalog.`,
      });
    } catch (err) {
      setUploadStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengunggah koleksi PDF.',
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="space-y-8">
      {/* Admin Summary Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-stone-200 pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-stone-500">
            Konsol Kurator &amp; Sirkulasi
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-stone-900">
            Dashboard Admin Perpustakaan
          </h2>
          <p className="text-sm text-stone-600">
            Unggah berkas PDF koleksi baru, kelola salinan, dan pantau notifikasi pengembalian yang terlambat.
          </p>
        </div>

        {/* Tabular Summary Strip */}
        <div className="grid grid-cols-3 gap-6 bg-white border border-stone-200 rounded-xl px-5 py-3.5 shrink-0">
          <div>
            <p className="text-xs text-stone-500">Koleksi PDF</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-stone-900">
              {books.length}
            </p>
          </div>
          <div className="border-l border-stone-200 pl-5">
            <p className="text-xs text-stone-500">Pinjaman Aktif</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-stone-900">
              {activeLoanCount}
            </p>
          </div>
          <div className="border-l border-stone-200 pl-5">
            <p className="text-xs text-stone-500">Terlambat</p>
            <p
              className={`text-xl font-semibold font-mono tabular-nums ${
                overdueCount > 0 ? 'text-red-700' : 'text-stone-900'
              }`}
            >
              {overdueCount}
            </p>
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-stone-100 border border-stone-200 rounded-lg">
        <button
          type="button"
          onClick={() => setActiveTab('upload')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'upload'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Unggah Buku PDF
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('katalog')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'katalog'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Manajemen Katalog ({books.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('keterlambatan')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'keterlambatan'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Pemantauan Terlambat ({overdueCount})
        </button>
      </div>

      {/* TAB 1: UPLOAD PDF */}
      {activeTab === 'upload' && (
        <form
          onSubmit={handleUploadSubmit}
          className="bg-white border border-stone-200 rounded-xl p-6 lg:p-8 space-y-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: PDF Dropzone + Cover Picker */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-stone-900">
                  Berkas Dokumen PDF
                </label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-stone-300 hover:border-[#9A3412] rounded-xl p-6 text-center cursor-pointer bg-[#FBF9F5] transition-colors">
                  <Upload className="w-7 h-7 text-[#9A3412] mb-2" />
                  {pdfFile ? (
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-stone-900 break-all">
                        {pdfFile.name}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-stone-500">
                        {formatUkuranFile(pdfFile.size)} · Klik untuk mengganti file
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-stone-800">
                        Pilih file PDF dari komputer Anda
                      </p>
                      <p className="text-xs text-stone-500">
                        Format .pdf · Maksimal 25 MB · Jumlah halaman terdeteksi otomatis
                      </p>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="space-y-2.5">
                <label className="block text-sm font-semibold text-stone-900">
                  Pilih Sampul Edisi
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {COVER_PRESETS.map((preset) => {
                    const selected = coverUrl === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setCoverUrl(preset.url)}
                        className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition-colors ${
                          selected
                            ? 'border-[#9A3412] bg-[#FAF5EF] ring-1 ring-[#9A3412]'
                            : 'border-stone-200 hover:border-stone-300'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-10 h-14 object-cover rounded border border-stone-200 shrink-0"
                        />
                        <span className="text-xs font-medium text-stone-800 leading-snug">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Column: Bibliographic Metadata */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="book-title" className="block text-xs font-medium text-stone-700">
                    Judul Buku
                  </label>
                  <input
                    id="book-title"
                    type="text"
                    required
                    maxLength={200}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Pengantar Sistem Terdistribusi"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#9A3412]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="book-author" className="block text-xs font-medium text-stone-700">
                    Penulis / Kurator
                  </label>
                  <input
                    id="book-author"
                    type="text"
                    required
                    maxLength={120}
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="Contoh: Dr. Andi Nugroho"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#9A3412]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="book-cat" className="block text-xs font-medium text-stone-700">
                    Kategori Koleksi
                  </label>
                  <select
                    id="book-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#9A3412]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="book-isbn" className="block text-xs font-medium text-stone-700">
                    ISBN
                  </label>
                  <input
                    id="book-isbn"
                    type="text"
                    maxLength={40}
                    value={isbn}
                    onChange={(e) => setIsbn(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#9A3412]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="book-year" className="block text-xs font-medium text-stone-700">
                      Tahun
                    </label>
                    <input
                      id="book-year"
                      type="number"
                      min={1900}
                      max={2100}
                      value={year}
                      onChange={(e) => setYear(Number(e.target.value))}
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#9A3412]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="book-copies" className="block text-xs font-medium text-stone-700">
                      Salinan
                    </label>
                    <input
                      id="book-copies"
                      type="number"
                      min={1}
                      max={500}
                      value={totalCopies}
                      onChange={(e) => setTotalCopies(Number(e.target.value))}
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#9A3412]"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="book-synopsis" className="block text-xs font-medium text-stone-700">
                    Sinopsis Ringkas
                  </label>
                  <textarea
                    id="book-synopsis"
                    required
                    rows={4}
                    maxLength={1500}
                    value={synopsis}
                    onChange={(e) => setSynopsis(e.target.value)}
                    placeholder="Jelaskan pokok bahasan buku agar peminjam mudah menemukan referensi ini..."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#9A3412]"
                  />
                </div>
              </div>

              {uploadStatus && (
                <div
                  className={`flex items-center gap-2 text-sm px-4 py-3 rounded-lg border ${
                    uploadStatus.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {uploadStatus.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
                  )}
                  <span>{uploadStatus.text}</span>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#9A3412] text-white rounded-lg hover:bg-[#7C2D12] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  {uploading ? 'Mengunggah PDF...' : 'Unggah & Terbitkan ke Katalog'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: KATALOG MANAGEMENT */}
      {activeTab === 'katalog' && (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative max-w-sm w-full">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                placeholder="Cari judul, penulis, atau kategori..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#9A3412]"
              />
            </div>
            <span className="text-xs font-mono tabular-nums text-stone-500">
              Menampilkan {filteredBooks.length} buku
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs font-medium text-stone-600">
                  <th className="py-3 px-4">Judul &amp; Penulis</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Berkas PDF</th>
                  <th className="py-3 px-4 text-right">Halaman</th>
                  <th className="py-3 px-4 text-right">Tersedia / Total</th>
                  <th className="py-3 px-4 text-right">Kelola</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-sm">
                {filteredBooks.map((book) => (
                  <tr key={book.id} className="hover:bg-stone-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-medium text-stone-900">{book.title}</p>
                      <p className="text-xs text-stone-500">{book.author}</p>
                    </td>
                    <td className="py-3 px-4 text-stone-700 whitespace-nowrap">{book.category}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 text-xs font-mono text-stone-600">
                        <FileText className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <span className="truncate max-w-[160px]">{book.pdfFileName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-700">
                      {book.pageCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-900">
                      {book.availableCopies} / {book.totalCopies}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateBookCopies(book, 1)}
                          className="px-2 py-1 text-xs font-mono border border-stone-200 rounded hover:bg-stone-100"
                          title="Tambah 1 salinan"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateBookCopies(book, -1)}
                          disabled={book.totalCopies <= 1 || book.availableCopies <= 0}
                          className="px-2 py-1 text-xs font-mono border border-stone-200 rounded hover:bg-stone-100 disabled:opacity-40"
                          title="Kurangi 1 salinan"
                        >
                          -1
                        </button>
                        {!book.isSeeded && (
                          <button
                            type="button"
                            onClick={() => onDeleteBook(book)}
                            aria-label={`Hapus ${book.title}`}
                            className="p-1.5 text-red-700 hover:bg-red-50 rounded transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: OVERDUE MONITOR */}
      {activeTab === 'keterlambatan' && (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-stone-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'Semua Sirkulasi' },
                  { id: 'overdue', label: `Terlambat (${overdueCount})` },
                  { id: 'active', label: 'Berjalan' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLoanFilter(opt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    loanFilter === opt.id
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-stone-500">
              Notifikasi keterlambatan dikirim otomatis saat tenggat terlewati
            </p>
          </div>

          {monitoredLoans.length === 0 ? (
            <div className="p-12 text-center space-y-1.5">
              <p className="text-sm font-medium text-stone-900">Belum ada data peminjaman</p>
              <p className="text-xs text-stone-500">
                Pinjam salah satu buku dari katalog untuk melihat log sirkulasi dan simulasi keterlambatan.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50 text-xs font-medium text-stone-600">
                    <th className="py-3 px-4">Peminjam</th>
                    <th className="py-3 px-4">Judul Buku</th>
                    <th className="py-3 px-4">Tenggat Pengembalian</th>
                    <th className="py-3 px-4">Status Sirkulasi</th>
                    <th className="py-3 px-4">Notifikasi Terakhir</th>
                    <th className="py-3 px-4 text-right">Aksi Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 text-sm">
                  {monitoredLoans.map((loan) => {
                    const detail = hitungDetailTenggat(loan.dueAt);
                    const isReturned = loan.status === 'returned';
                    const isOverdue = !isReturned && (loan.status === 'overdue' || detail.isOverdue);
                    const relatedNotifs = notifications.filter((n) => n.loanId === loan.id);

                    return (
                      <tr key={loan.id} className="hover:bg-stone-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-medium text-stone-900">{loan.userName}</p>
                          <p className="text-xs text-stone-500">{loan.userEmail}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-stone-900">{loan.bookTitle}</p>
                          <p className="text-xs font-mono tabular-nums text-stone-500">
                            Hal. {loan.lastReadPage}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-stone-700 whitespace-nowrap">
                          {formatTanggalId(loan.dueAt, true)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isReturned ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                              Dikembalikan
                            </span>
                          ) : isOverdue ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {detail.overdueLabel}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                              <Clock className="w-3.5 h-3.5" />
                              {detail.overdueLabel}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-stone-600 whitespace-nowrap">
                          {relatedNotifs.length > 0
                            ? `${relatedNotifs.length} notifikasi terkirim`
                            : 'Belum ada'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {!isReturned && (
                            <div className="inline-flex items-center gap-2">
                              {!isOverdue && (
                                <button
                                  type="button"
                                  disabled={busyId === loan.id}
                                  onClick={async () => {
                                    setBusyId(loan.id);
                                    try {
                                      await onSimulateOverdue(loan);
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                  className="px-2.5 py-1 text-xs font-medium text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-md transition-colors"
                                >
                                  Simulasikan Terlambat
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyId === loan.id}
                                onClick={async () => {
                                  setBusyId(loan.id);
                                  try {
                                    await onSendManualReminder(loan);
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-stone-800 border border-stone-300 bg-white hover:bg-stone-50 rounded-md transition-colors"
                              >
                                <BellRing className="w-3 h-3" />
                                Kirim Pengingat
                              </button>
                              <button
                                type="button"
                                disabled={busyId === loan.id}
                                onClick={async () => {
                                  setBusyId(loan.id);
                                  try {
                                    await onAdminReturnLoan(loan);
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-stone-900 hover:bg-stone-800 rounded-md transition-colors"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Selesaikan
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
