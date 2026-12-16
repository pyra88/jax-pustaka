import { useMemo, useState } from 'react';
import { History, RotateCcw, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type {
  AdvancedSearchFilters,
  CategoryConfig,
  SearchHistoryEntry,
  SearchSettings,
} from '../types';
import { countActiveAdvancedFilters, DEFAULT_SEARCH_FILTERS } from '../utils/catalogSearch';

interface AdvancedSearchPanelProps {
  filters: AdvancedSearchFilters;
  categories: CategoryConfig[];
  searchSettings: SearchSettings;
  resultCount: number;
  isSignedIn: boolean;
  searchHistory: SearchHistoryEntry[];
  onChangeFilters: (next: AdvancedSearchFilters) => void;
  onSubmitSearch: (overrideQuery?: string) => void;
  onDeleteHistoryItem: (id: string) => Promise<void>;
  onClearHistory: () => Promise<void>;
}

export function AdvancedSearchPanel({
  filters,
  categories,
  searchSettings,
  resultCount,
  isSignedIn,
  searchHistory,
  onChangeFilters,
  onSubmitSearch,
  onDeleteHistoryItem,
  onClearHistory,
}: AdvancedSearchPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const activeAdvCount = useMemo(() => countActiveAdvancedFilters(filters), [filters]);

  const subcategoryOptions = useMemo(() => {
    if (filters.category === 'Semua') {
      const set = new Set<string>();
      categories.forEach((c) => c.subcategories.forEach((s) => set.add(s)));
      return Array.from(set);
    }
    const found = categories.find((c) => c.name === filters.category);
    return found ? found.subcategories : [];
  }, [categories, filters.category]);

  const categoryNames = useMemo(() => ['Semua', ...categories.map((c) => c.name)], [categories]);

  const updateField = <K extends keyof AdvancedSearchFilters>(
    key: K,
    value: AdvancedSearchFilters[K]
  ) => {
    const next = { ...filters, [key]: value };
    if (key === 'category') {
      next.subcategory = 'Semua';
    }
    onChangeFilters(next);
  };

  const handleReset = () => {
    onChangeFilters({ ...DEFAULT_SEARCH_FILTERS });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitSearch();
  };

  return (
    <div className="space-y-4">
      {/* Main Search Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#CBE0EE] pb-5">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold text-[#0F2740]">Katalog Koleksi Digital</h2>
          <p className="text-sm text-slate-600">
            Cari berdasarkan judul, penulis, penerbit, ISBN, subjek, atau kata kunci.
          </p>
        </div>

        <form onSubmit={handleFormSubmit} className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 min-w-[220px] md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={filters.query}
              onChange={(e) => updateField('query', e.target.value)}
              placeholder="Judul, penulis, penerbit, ISBN, subjek..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg whitespace-nowrap"
          >
            Cari
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg border whitespace-nowrap transition-colors ${
              expanded || activeAdvCount > 0
                ? 'bg-[#EFF7FC] border-[#0284C7] text-[#0369A1]'
                : 'bg-white border-[#CBE0EE] text-[#0F2740] hover:bg-[#EFF7FC]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filter{activeAdvCount > 0 ? ` (${activeAdvCount})` : ''}
          </button>
          {isSignedIn && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-lg border whitespace-nowrap transition-colors ${
                showHistory
                  ? 'bg-[#EFF7FC] border-[#0284C7] text-[#0369A1]'
                  : 'bg-white border-[#CBE0EE] text-slate-700 hover:bg-[#EFF7FC]'
              }`}
              aria-label="Riwayat pencarian"
            >
              <History className="w-3.5 h-3.5" />
              Riwayat
            </button>
          )}
        </form>
      </div>

      {/* Category Filter Tabs + Sort + Count */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {categoryNames.map((cat) => {
            const active = filters.category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => updateField('category', cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0369A1] text-white border-[#0369A1]'
                    : 'bg-white text-slate-700 border-[#CBE0EE] hover:bg-[#EFF7FC] hover:text-[#0F2740]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="text-xs font-mono tabular-nums text-slate-600">
            <strong className="text-[#0F2740]">{resultCount}</strong> hasil ditemukan
          </span>
          <select
            value={filters.sortBy}
            onChange={(e) => updateField('sortBy', e.target.value as AdvancedSearchFilters['sortBy'])}
            aria-label="Urutkan hasil"
            className="px-3 py-1.5 text-xs bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
          >
            <option value="title_asc">Urut: Judul (A–Z)</option>
            <option value="author_asc">Urut: Penulis (A–Z)</option>
            <option value="year_desc">Urut: Tahun Terbaru</option>
            <option value="rating_desc">Urut: Rating Tertinggi</option>
            <option value="popular_desc">Urut: Paling Populer</option>
          </select>
          {(filters.query || filters.category !== 'Semua' || activeAdvCount > 0) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:underline whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Advanced Filters */}
      {expanded && (
        <div className="bg-white border border-[#CBE0EE] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Subkategori</label>
            <select
              value={filters.subcategory}
              onChange={(e) => updateField('subcategory', e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
            >
              <option value="Semua">Semua Subkategori</option>
              {subcategoryOptions.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Bahasa</label>
            <select
              value={filters.language}
              onChange={(e) => updateField('language', e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
            >
              <option value="Semua">Semua Bahasa</option>
              {searchSettings.languages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Jenis Koleksi</label>
            <select
              value={filters.collectionType}
              onChange={(e) => updateField('collectionType', e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
            >
              <option value="Semua">Semua Jenis</option>
              {searchSettings.collectionTypes.map((ct) => (
                <option key={ct} value={ct}>
                  {ct}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Ketersediaan</label>
            <select
              value={filters.availability}
              onChange={(e) =>
                updateField('availability', e.target.value as AdvancedSearchFilters['availability'])
              }
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
            >
              <option value="all">Semua Status</option>
              <option value="available">Tersedia untuk Dipinjam</option>
              <option value="borrowed">Sedang Dipinjam / Habis</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Tahun Terbit (Dari)</label>
            <input
              type="number"
              min={1400}
              max={2100}
              value={filters.yearFrom}
              onChange={(e) => updateField('yearFrom', e.target.value)}
              placeholder="Contoh: 2020"
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg font-mono tabular-nums focus:outline-none focus:border-[#0284C7]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Tahun Terbit (Sampai)</label>
            <input
              type="number"
              min={1400}
              max={2100}
              value={filters.yearTo}
              onChange={(e) => updateField('yearTo', e.target.value)}
              placeholder="Contoh: 2026"
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg font-mono tabular-nums focus:outline-none focus:border-[#0284C7]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Klasifikasi (DDC)</label>
            <input
              type="text"
              value={filters.classification}
              onChange={(e) => updateField('classification', e.target.value)}
              placeholder="Contoh: 005.73"
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg font-mono focus:outline-none focus:border-[#0284C7]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Nomor Panggil</label>
            <input
              type="text"
              value={filters.callNumber}
              onChange={(e) => updateField('callNumber', e.target.value)}
              placeholder="Contoh: WIJ s"
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg font-mono focus:outline-none focus:border-[#0284C7]"
            />
          </div>
        </div>
      )}

      {/* Personal Search History Panel */}
      {isSignedIn && showHistory && (
        <div className="bg-white border border-[#CBE0EE] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-[#0F2740]">
              Riwayat Pencarian Pribadi ({searchHistory.length})
            </h3>
            <div className="flex items-center gap-3">
              {searchHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => onClearHistory()}
                  className="inline-flex items-center gap-1 text-xs text-[#B91C1C] hover:underline"
                >
                  <Trash2 className="w-3 h-3" />
                  Hapus Semua
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="p-1 text-slate-400 hover:text-[#0F2740]"
                aria-label="Tutup riwayat pencarian"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {searchHistory.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada riwayat pencarian. Tekan tombol Cari atau Enter untuk menyimpan riwayat pencarian Anda.
            </p>
          ) : (
            <div className="divide-y divide-[#EBF2F7] max-h-56 overflow-y-auto">
              {searchHistory.map((item) => (
                <div
                  key={item.id}
                  className="py-2 flex items-center justify-between gap-3 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      updateField('query', item.queryText);
                      onSubmitSearch(item.queryText);
                    }}
                    className="flex-1 text-left hover:text-[#0369A1] min-w-0"
                  >
                    <span className="font-medium text-[#0F2740]">{item.queryText}</span>
                    {item.filtersSummary && (
                      <span className="text-slate-500"> · {item.filtersSummary}</span>
                    )}
                    <span className="font-mono tabular-nums text-slate-400">
                      {' '}
                      · {item.resultCount} hasil
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHistoryItem(item.id)}
                    aria-label={`Hapus riwayat ${item.queryText}`}
                    className="p-1 text-slate-400 hover:text-[#B91C1C]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
