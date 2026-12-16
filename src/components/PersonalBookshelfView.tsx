import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Heart,
  Library,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Book,
  FavoriteItem,
  PersonalShelfPrefs,
  ReadingListEntry,
  ReadingStatus,
  ShelfTheme,
  ShelfViewMode,
} from '../types';
import { BookCoverImage } from './BookCoverImage';

interface PersonalBookshelfViewProps {
  books: Book[];
  readingList: ReadingListEntry[];
  favorites: FavoriteItem[];
  prefs: PersonalShelfPrefs | null;
  isSignedIn: boolean;
  onRequireLogin: () => void;
  onUpdateEntry: (
    book: Book,
    patch: {
      status: ReadingStatus;
      pagesRead?: number;
      shelfNote?: string;
    }
  ) => Promise<void>;
  onRemoveEntry: (entryId: string) => Promise<void>;
  onSavePrefs: (prefs: {
    theme: ShelfTheme;
    viewMode: ShelfViewMode;
    sortBy: 'recent' | 'title' | 'progress' | 'category';
  }) => Promise<void>;
  onOpenBookDetail: (book: Book) => void;
}

const SHELF_CATEGORIES: { id: ReadingStatus | 'favorite'; label: string }[] = [
  { id: 'reading', label: 'Sedang Dibaca' },
  { id: 'want_to_read', label: 'Ingin Dibaca' },
  { id: 'completed', label: 'Selesai Dibaca' },
  { id: 'paused', label: 'Ditunda' },
  { id: 'favorite', label: 'Favorit' },
];

const THEME_STYLES: Record<ShelfTheme, { label: string; plank: string; bg: string; border: string }> = {
  cream_wood: {
    label: 'Kayu Cream',
    plank: 'bg-[#C49A6C] border-[#9C754A]',
    bg: 'bg-[#FAF6EE]',
    border: 'border-[#DECBB1]',
  },
  sky_modern: {
    label: 'Biru Modern',
    plank: 'bg-[#7DD3FC] border-[#0284C7]',
    bg: 'bg-[#EFF7FC]',
    border: 'border-[#BAE6FD]',
  },
  sage_cozy: {
    label: 'Sage Tenang',
    plank: 'bg-[#86A888] border-[#5D7F5F]',
    bg: 'bg-[#F2F7F2]',
    border: 'border-[#CFE0CF]',
  },
  minimal_card: {
    label: 'Minimalis',
    plank: 'bg-slate-200 border-slate-300',
    bg: 'bg-white',
    border: 'border-[#DCE7EE]',
  },
};

export function PersonalBookshelfView({
  books,
  readingList,
  favorites,
  prefs,
  isSignedIn,
  onRequireLogin,
  onUpdateEntry,
  onRemoveEntry,
  onSavePrefs,
  onOpenBookDetail,
}: PersonalBookshelfViewProps) {
  const [activeTab, setActiveTab] = useState<ReadingStatus | 'favorite' | 'all'>('all');
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [addBookId, setAddBookId] = useState(books[0]?.id || '');
  const [addStatus, setAddStatus] = useState<ReadingStatus>('want_to_read');
  const [editingEntry, setEditingEntry] = useState<ReadingListEntry | null>(null);
  const [editStatus, setEditStatus] = useState<ReadingStatus>('reading');
  const [editPages, setEditPages] = useState<number>(0);
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const theme: ShelfTheme = prefs?.theme || 'cream_wood';
  const viewMode: ShelfViewMode = prefs?.viewMode || 'bookshelf';
  const sortBy = prefs?.sortBy || 'recent';
  const themeStyle = THEME_STYLES[theme];

  const bookById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const favoriteBookIds = useMemo(() => new Set(favorites.map((f) => f.bookId)), [favorites]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = readingList.filter((e) => {
      if (activeTab === 'favorite') return favoriteBookIds.has(e.bookId);
      if (activeTab !== 'all' && e.status !== activeTab) return false;
      if (!q) return true;
      return (
        e.bookTitle.toLowerCase().includes(q) ||
        e.bookAuthor.toLowerCase().includes(q) ||
        e.bookCategory.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'title') list = [...list].sort((a, b) => a.bookTitle.localeCompare(b.bookTitle));
    else if (sortBy === 'category')
      list = [...list].sort((a, b) => a.bookCategory.localeCompare(b.bookCategory));
    else if (sortBy === 'progress')
      list = [...list].sort(
        (a, b) => b.pagesRead / Math.max(1, b.totalPages) - a.pagesRead / Math.max(1, a.totalPages)
      );
    return list;
  }, [readingList, activeTab, search, sortBy, favoriteBookIds]);

  const counts = useMemo(() => {
    return {
      reading: readingList.filter((e) => e.status === 'reading').length,
      want_to_read: readingList.filter((e) => e.status === 'want_to_read').length,
      completed: readingList.filter((e) => e.status === 'completed').length,
      paused: readingList.filter((e) => e.status === 'paused').length,
      favorite: favorites.length,
    };
  }, [readingList, favorites.length]);

  const openEditor = (entry: ReadingListEntry) => {
    setEditingEntry(entry);
    setEditStatus(entry.status);
    setEditPages(entry.pagesRead || 0);
    setEditNote(entry.shelfNote || '');
    setFeedback(null);
  };

  const handleSaveEdit = async () => {
    if (!editingEntry) return;
    const book = bookById.get(editingEntry.bookId);
    if (!book) return;
    const maxPages = Math.max(1, book.pageCount || editingEntry.totalPages || 100);
    const clampedPages = Math.min(maxPages, Math.max(0, Math.round(editPages)));
    setSaving(true);
    try {
      await onUpdateEntry(book, {
        status: editStatus,
        pagesRead: editStatus === 'completed' ? maxPages : clampedPages,
        shelfNote: editNote.trim().slice(0, 400),
      });
      setEditingEntry(null);
      setFeedback('Rak buku pribadi berhasil diperbarui.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAdd = async () => {
    const book = bookById.get(addBookId);
    if (!book) return;
    setSaving(true);
    try {
      await onUpdateEntry(book, { status: addStatus });
      setShowAddModal(false);
      setFeedback(`"${book.title}" ditambahkan ke rak.`);
    } finally {
      setSaving(false);
    }
  };

  if (!isSignedIn) {
    return (
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-12 text-center space-y-4">
        <Library className="w-9 h-9 text-[#0284C7] mx-auto" />
        <h2 className="text-xl font-semibold text-[#0F2740]">Masuk untuk Mengakses Rak Buku Personal</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Simpan buku yang ingin dibaca, catat halaman terakhir, tulis catatan pribadi, dan atur tema rak buku Anda.
        </p>
        <button
          type="button"
          onClick={onRequireLogin}
          className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
        >
          Masuk Sekarang
        </button>
      </div>
    );
  }

  const shelfSections =
    activeTab === 'all'
      ? SHELF_CATEGORIES.filter((c) => c.id !== 'favorite')
      : SHELF_CATEGORIES.filter((c) => c.id === activeTab);

  return (
    <section className="space-y-6">
      <div className="border-b border-[#CBE0EE] pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Ruang Koleksi Pribadi
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
            Rak Buku Personal
          </h2>
          <p className="text-sm text-slate-600">
            Kelola bacaan dalam tampilan rak kayu visual, catat halaman, dan simpan catatan pribadi.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setAddBookId(books[0]?.id || '');
            setShowAddModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambahkan dari Katalog
        </button>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs text-emerald-900 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Personalization & Filter Bar */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
              activeTab === 'all'
                ? 'bg-[#0369A1] text-white border-[#0369A1]'
                : 'bg-[#FAF6EE] text-[#0F2740] border-[#DCE7EE]'
            }`}
          >
            Semua Rak ({readingList.length})
          </button>
          {SHELF_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveTab(c.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                activeTab === c.id
                  ? 'bg-[#0369A1] text-white border-[#0369A1]'
                  : 'bg-[#FAF6EE] text-[#0F2740] border-[#DCE7EE]'
              }`}
            >
              {c.label} ({counts[c.id]})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul, penulis, atau kategori..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) =>
              void onSavePrefs({
                theme,
                viewMode,
                sortBy: e.target.value as 'recent' | 'title' | 'progress' | 'category',
              })
            }
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            <option value="recent">Terbaru</option>
            <option value="title">Judul A-Z</option>
            <option value="progress">Progress Tertinggi</option>
            <option value="category">Kategori</option>
          </select>

          <select
            value={theme}
            onChange={(e) =>
              void onSavePrefs({ theme: e.target.value as ShelfTheme, viewMode, sortBy })
            }
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            {(Object.keys(THEME_STYLES) as ShelfTheme[]).map((t) => (
              <option key={t} value={t}>
                Tema: {THEME_STYLES[t].label}
              </option>
            ))}
          </select>

          <select
            value={viewMode}
            onChange={(e) =>
              void onSavePrefs({ theme, viewMode: e.target.value as ShelfViewMode, sortBy })
            }
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            <option value="bookshelf">Tampilan Rak Visual</option>
            <option value="grid">Tampilan Grid</option>
          </select>
        </div>
      </div>

      {/* Shelf Display */}
      {activeTab === 'favorite' ? (
        favorites.length === 0 ? (
          <div className="bg-white border border-[#DCE7EE] rounded-xl p-10 text-center text-sm text-slate-600">
            Belum ada buku di daftar Favorit Anda.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {favorites.map((fav) => {
              const book = bookById.get(fav.bookId);
              const existingEntry = readingList.find((e) => e.bookId === fav.bookId);
              return (
                <div
                  key={fav.id}
                  className="bg-white border border-[#DCE7EE] rounded-xl p-3 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="aspect-[2/3] rounded-lg overflow-hidden bg-[#EFF7FC] border border-[#DCE7EE]">
                      <BookCoverImage
                        src={fav.bookCoverUrl}
                        title={fav.bookTitle}
                        author={fav.bookAuthor}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="text-xs font-semibold text-[#0F2740] line-clamp-2">
                      {fav.bookTitle}
                    </p>
                  </div>
                  {book && (
                    <button
                      type="button"
                      onClick={() =>
                        existingEntry
                          ? openEditor(existingEntry)
                          : void onUpdateEntry(book, { status: 'want_to_read' })
                      }
                      className="w-full py-1.5 text-[11px] font-semibold rounded-lg bg-[#EFF7FC] text-[#0369A1] border border-[#CBE0EE] hover:bg-[#E0F2FE]"
                    >
                      {existingEntry ? 'Kelola di Rak' : '+ Masuk Rak'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-6">
          {shelfSections.map((sec) => {
            const items = filteredEntries.filter((e) => e.status === sec.id);
            return (
              <div
                key={sec.id}
                className={`rounded-2xl border p-5 space-y-4 ${themeStyle.bg} ${themeStyle.border}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#0F2740]">
                    {sec.label}{' '}
                    <span className="text-xs font-mono text-slate-500">({items.length})</span>
                  </h3>
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-slate-500 italic py-4 text-center border border-dashed border-[#CBE0EE] rounded-xl bg-white/50">
                    Rak {sec.label} masih kosong.
                  </p>
                ) : viewMode === 'bookshelf' ? (
                  <div className="space-y-0">
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 items-end px-2 pb-1">
                      {items.map((entry) => {
                        const book = bookById.get(entry.bookId);
                        const pct = Math.min(
                          100,
                          Math.round((entry.pagesRead / Math.max(1, entry.totalPages)) * 100)
                        );
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => openEditor(entry)}
                            className="group text-left space-y-2 focus:outline-none cursor-pointer"
                          >
                            <div className="relative aspect-[2/3] rounded-t-md rounded-b-xs overflow-hidden shadow-md border border-black/10 group-hover:-translate-y-1.5 transition-transform bg-white">
                              <BookCoverImage
                                src={book?.coverUrl || ''}
                                title={entry.bookTitle}
                                author={entry.bookAuthor}
                                className="w-full h-full object-cover"
                              />
                              {favoriteBookIds.has(entry.bookId) && (
                                <Heart className="w-3.5 h-3.5 text-[#DC2626] fill-[#DC2626] absolute top-1.5 right-1.5 drop-shadow" />
                              )}
                              <div className="absolute bottom-0 inset-x-0 bg-black/65 px-2 py-1">
                                <div className="h-1 bg-white/30 rounded-full overflow-hidden">
                                  <div className="h-full bg-[#38BDF8]" style={{ width: `${pct}%` }} />
                                </div>
                              </div>
                            </div>
                            <p className="text-[11px] font-semibold text-[#0F2740] line-clamp-1">
                              {entry.bookTitle}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                    <div className={`h-3.5 rounded-full border-b-4 shadow-sm ${themeStyle.plank}`} />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {items.map((entry) => {
                      const book = bookById.get(entry.bookId);
                      const pct = Math.min(
                        100,
                        Math.round((entry.pagesRead / Math.max(1, entry.totalPages)) * 100)
                      );
                      return (
                        <div
                          key={entry.id}
                          className="bg-white border border-[#DCE7EE] rounded-xl p-4 flex gap-3.5"
                        >
                          <div className="w-16 h-24 rounded-md overflow-hidden shrink-0 border border-[#DCE7EE]">
                            <BookCoverImage
                              src={book?.coverUrl || ''}
                              title={entry.bookTitle}
                              author={entry.bookAuthor}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <p className="text-sm font-semibold text-[#0F2740] line-clamp-1">
                              {entry.bookTitle}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{entry.bookAuthor}</p>
                            <div className="space-y-1">
                              <div className="flex justify-between text-[10px] font-mono text-slate-600">
                                <span>
                                  {entry.pagesRead}/{entry.totalPages} hal
                                </span>
                                <span>{pct}%</span>
                              </div>
                              <div className="h-1.5 bg-[#E0F2FE] rounded-full overflow-hidden">
                                <div className="h-full bg-[#0284C7]" style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => openEditor(entry)}
                              className="text-[11px] font-semibold text-[#0369A1] hover:underline"
                            >
                              Ubah Status &amp; Catatan
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Book Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-[#0F2740]/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF6EE] border border-[#CBE0EE] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#0F2740]">Tambah Buku ke Rak</h3>
              <button type="button" onClick={() => setShowAddModal(false)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div className="space-y-3">
              <select
                value={addBookId}
                onChange={(e) => setAddBookId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
              >
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} — {b.author}
                  </option>
                ))}
              </select>
              <select
                value={addStatus}
                onChange={(e) => setAddStatus(e.target.value as ReadingStatus)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
              >
                <option value="want_to_read">Ingin Dibaca</option>
                <option value="reading">Sedang Dibaca</option>
                <option value="completed">Selesai Dibaca</option>
                <option value="paused">Ditunda</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#CBE0EE] bg-white"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving || !addBookId}
                onClick={() => void handleQuickAdd()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
              >
                {saving ? 'Menyimpan...' : 'Tambahkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Reading Activity Modal */}
      {editingEntry && (
        <div className="fixed inset-0 z-50 bg-[#0F2740]/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF6EE] border border-[#CBE0EE] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-[#0F2740]">{editingEntry.bookTitle}</h3>
                <p className="text-xs text-slate-500">
                  {editingEntry.bookAuthor} · {editingEntry.bookCategory}
                </p>
              </div>
              <button type="button" onClick={() => setEditingEntry(null)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#0F2740]">Status Rak</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ReadingStatus)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
                >
                  <option value="want_to_read">Ingin Dibaca</option>
                  <option value="reading">Sedang Dibaca</option>
                  <option value="completed">Selesai Dibaca</option>
                  <option value="paused">Ditunda</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#0F2740]">
                  Halaman Dibaca (maks {editingEntry.totalPages})
                </label>
                <input
                  type="number"
                  min={0}
                  max={editingEntry.totalPages}
                  value={editPages}
                  onChange={(e) =>
                    setEditPages(
                      Math.min(editingEntry.totalPages, Math.max(0, Number(e.target.value) || 0))
                    )
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#0F2740]">Catatan Pribadi</label>
              <textarea
                rows={3}
                maxLength={400}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Tulis kesan atau poin penting dari buku ini..."
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBE0EE] rounded-lg"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DECBB1]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onRemoveEntry(editingEntry.id);
                    setEditingEntry(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus dari Rak
                </button>
                {bookById.get(editingEntry.bookId) && (
                  <button
                    type="button"
                    onClick={() => {
                      const b = bookById.get(editingEntry.bookId);
                      setEditingEntry(null);
                      if (b) onOpenBookDetail(b);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0369A1] hover:bg-[#EFF7FC] rounded-lg"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Detail Buku
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                {editStatus !== 'completed' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      const book = bookById.get(editingEntry.bookId);
                      if (!book) return;
                      setSaving(true);
                      try {
                        await onUpdateEntry(book, {
                          status: 'completed',
                          pagesRead: Math.max(1, book.pageCount || editingEntry.totalPages),
                          shelfNote: editNote.trim().slice(0, 400),
                        });
                        setEditingEntry(null);
                        setFeedback(`Selamat! "${book.title}" ditandai selesai dibaca.`);
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tandai Selesai
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveEdit()}
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
                >
                  Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
