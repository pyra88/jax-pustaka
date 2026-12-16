import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Heart,
  Quote,
  Share2,
} from 'lucide-react';
import type { Book, DailyQuote, QuoteLike } from '../types';
import {
  pickDailyQuoteWithMeta,
  QUOTE_CATEGORIES,
  safeImageUrl,
} from '../utils/phaseTwo';
import { todayIsoDate } from '../utils/readingStats';

function formatDateLabelId(dateIso: string): string {
  const parsed = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateIso;
  return parsed.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

async function shareQuoteText(quote: DailyQuote): Promise<'shared' | 'copied' | 'failed'> {
  const attribution = quote.sourceRef
    ? `${quote.author} (${quote.sourceRef})`
    : quote.sourceBookTitle
      ? `${quote.author} — ${quote.sourceBookTitle}`
      : quote.author;
  const shareText = `"${quote.text}"\n— ${attribution}\n\nDibagikan dari Tatang Lib`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: 'Quote of the Day — Tatang Lib',
        text: shareText,
      });
      return 'shared';
    } catch {
      // User cancelled or share unsupported in iframe -> fall through to copy
    }
  }

  try {
    await navigator.clipboard.writeText(shareText);
    return 'copied';
  } catch {
    return 'failed';
  }
}

interface QuoteOfTheDayCardProps {
  quote: DailyQuote | null;
  isLiked: boolean;
  displayDate?: string;
  isScheduledForDate?: boolean;
  onToggleLike: (quote: DailyQuote) => Promise<void>;
  onOpenPage: () => void;
  onOpenSourceBook?: (bookId: string) => void;
}

export function QuoteOfTheDayCard({
  quote,
  isLiked,
  displayDate,
  isScheduledForDate,
  onToggleLike,
  onOpenPage,
  onOpenSourceBook,
}: QuoteOfTheDayCardProps) {
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const shownDate = displayDate || todayIsoDate();

  if (!quote) return null;

  const safeImg = safeImageUrl(quote.imageUrl);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`"${quote.text}" — ${quote.author}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleShare = async () => {
    const res = await shareQuoteText(quote);
    if (res === 'shared') setShareNote('Kutipan dibagikan.');
    else if (res === 'copied') setShareNote('Tautan/teks kutipan disalin untuk dibagikan.');
    else setShareNote('Berbagi tidak tersedia di peramban ini.');
    window.setTimeout(() => setShareNote(null), 2500);
  };

  return (
    <section className="bg-white border border-[#CBE0EE] rounded-xl p-6 lg:p-8 relative overflow-hidden">
      {/* Subtle Tatang Lib decorative quotation watermark */}
      <Quote
        aria-hidden="true"
        className="w-28 h-28 text-[#E0F2FE] absolute -top-3 -right-3 pointer-events-none select-none"
      />
      <div className="relative z-10 flex flex-col lg:flex-row gap-6 justify-between">
        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#0369A1]">
              <Quote className="w-3.5 h-3.5 text-[#B91C1C]" />
              <span>Quote of the Day</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>{quote.category}</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="normal-case text-slate-600">{formatDateLabelId(shownDate)}</span>
            </div>
            <button
              type="button"
              onClick={onOpenPage}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0369A1] hover:underline"
            >
              Jelajahi kutipan
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <blockquote className="font-serif text-xl sm:text-2xl text-[#0F2740] leading-relaxed italic">
            &ldquo;{quote.text}&rdquo;
          </blockquote>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
            <span className="font-semibold text-[#0F2740]">— {quote.author}</span>
            {quote.sourceRef && (
              <span className="text-xs text-slate-500">· {quote.sourceRef}</span>
            )}
            {quote.sourceBookTitle && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                {quote.sourceBookId && onOpenSourceBook ? (
                  <button
                    type="button"
                    onClick={() => onOpenSourceBook(quote.sourceBookId!)}
                    className="text-[#0369A1] hover:underline text-xs font-medium"
                  >
                    {quote.sourceBookTitle}
                  </button>
                ) : (
                  <span className="text-xs italic">{quote.sourceBookTitle}</span>
                )}
              </>
            )}
            {isScheduledForDate === false && (
              <span className="text-[11px] font-mono text-slate-400">(kutipan pilihan cadangan)</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#EBF2F7]">
            <button
              type="button"
              onClick={() => onToggleLike(quote)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                isLiked
                  ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                  : 'bg-[#FAF6EE] border-[#CBE0EE] text-[#0F2740] hover:bg-[#EFF7FC]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#B91C1C]' : ''}`} />
              {isLiked ? 'Tersimpan' : 'Simpan Favorit'} ({quote.likeCount})
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] hover:bg-[#EFF7FC] rounded-lg transition-colors"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#0284C7]" />
              )}
              {copied ? 'Disalin' : 'Salin'}
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] hover:bg-[#EFF7FC] rounded-lg transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 text-[#0369A1]" />
              Bagikan
            </button>

            {shareNote && (
              <span className="text-xs text-emerald-700 font-medium">{shareNote}</span>
            )}
          </div>
        </div>

        {safeImg && (
          <div className="lg:w-44 h-36 lg:h-auto rounded-lg overflow-hidden border border-[#DCE7EE] shrink-0 bg-[#EFF7FC]">
            <img
              src={safeImg}
              alt={`Ilustrasi kutipan ${quote.category}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        )}
      </div>
    </section>
  );
}

interface QuotesViewProps {
  quotes: DailyQuote[];
  myQuoteLikes: QuoteLike[];
  books: Book[];
  onToggleLike: (quote: DailyQuote) => Promise<void>;
  onOpenBookDetail: (book: Book) => void;
}

export function QuotesView({
  quotes,
  myQuoteLikes,
  books,
  onToggleLike,
  onOpenBookDetail,
}: QuotesViewProps) {
  const today = todayIsoDate();
  const [selectedDate, setSelectedDate] = useState(today);
  const [tab, setTab] = useState<'all' | 'archive' | 'saved'>('all');
  const [catFilter, setCatFilter] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const likedIds = useMemo(() => new Set(myQuoteLikes.map((l) => l.quoteId)), [myQuoteLikes]);
  const { quote: dateQuote, isScheduledForDate } = useMemo(
    () => pickDailyQuoteWithMeta(quotes, selectedDate),
    [quotes, selectedDate]
  );
  const bookById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  const categories = useMemo(() => {
    const set = new Set<string>(QUOTE_CATEGORIES);
    quotes.filter((q) => q.isActive).forEach((q) => set.add(q.category));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [quotes]);

  const archiveCount = useMemo(
    () => quotes.filter((q) => q.isActive && q.scheduledDate && q.scheduledDate < today).length,
    [quotes, today]
  );

  const list = useMemo(() => {
    const filtered = quotes.filter((q) => {
      if (!q.isActive) return false;
      if (tab === 'saved' && !likedIds.has(q.id)) return false;
      if (tab === 'archive' && !(q.scheduledDate && q.scheduledDate < today)) return false;
      if (catFilter !== 'all' && q.category !== catFilter) return false;
      return true;
    });
    if (tab === 'archive') {
      return filtered.sort((a, b) => (b.scheduledDate || '').localeCompare(a.scheduledDate || ''));
    }
    return filtered;
  }, [quotes, tab, likedIds, catFilter, today]);

  const handleCopy = async (quote: DailyQuote) => {
    try {
      await navigator.clipboard.writeText(`"${quote.text}" — ${quote.author}`);
      setCopiedId(quote.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleShare = async (quote: DailyQuote) => {
    const res = await shareQuoteText(quote);
    if (res === 'shared') setShareMsg('Kutipan berhasil dibagikan.');
    else if (res === 'copied') setShareMsg('Kutipan disalin ke papan klip untuk dibagikan.');
    else setShareMsg('Fitur berbagi tidak tersedia di peramban ini.');
    window.setTimeout(() => setShareMsg(null), 2500);
  };

  return (
    <section className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#CBE0EE] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Inspirasi Literasi Harian
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
            Quote of the Day
          </h2>
          <p className="text-sm text-slate-600">
            Jelajahi kutipan harian, simpan kutipan favorit, dan telusuri arsip berdasarkan tanggal.
          </p>
        </div>

        {/* Date browser */}
        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg px-3 py-2 shrink-0">
          <Calendar className="w-3.5 h-3.5 text-[#0284C7]" />
          <span>Tanggal:</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value || today)}
            className="text-xs font-mono bg-transparent focus:outline-none"
          />
          {selectedDate !== today && (
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className="text-[#0369A1] hover:underline ml-1"
            >
              Hari Ini
            </button>
          )}
        </label>
      </div>

      {shareMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg px-4 py-2.5 text-xs font-medium">
          {shareMsg}
        </div>
      )}

      {/* Main Highlight Quote Card */}
      {dateQuote ? (
        <div className="bg-[#EFF7FC] border border-[#BAE6FD] rounded-xl p-8 lg:p-10 space-y-5 relative overflow-hidden">
          <Quote
            aria-hidden="true"
            className="w-36 h-36 text-[#BAE6FD]/60 absolute -bottom-4 -right-4 pointer-events-none"
          />
          <div className="relative z-10 flex flex-col lg:flex-row gap-6 justify-between">
            <div className="flex-1 space-y-4">
              <p className="text-xs font-mono uppercase tracking-widest text-[#0369A1]">
                {selectedDate === today ? 'Kutipan Hari Ini' : 'Kutipan Tanggal'} ·{' '}
                {formatDateLabelId(selectedDate)} · {dateQuote.category}
                {!isScheduledForDate ? ' · Cadangan' : ''}
              </p>
              <blockquote className="font-serif text-2xl lg:text-3xl text-[#0F2740] leading-relaxed italic">
                &ldquo;{dateQuote.text}&rdquo;
              </blockquote>
              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#CBE0EE]">
                <div className="space-y-0.5">
                  <p className="font-semibold text-[#0F2740]">— {dateQuote.author}</p>
                  {dateQuote.sourceRef && (
                    <p className="text-xs text-slate-600">Sumber: {dateQuote.sourceRef}</p>
                  )}
                  {dateQuote.sourceBookTitle && (
                    <p className="text-xs text-slate-600">Buku: {dateQuote.sourceBookTitle}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {dateQuote.sourceBookId && bookById.has(dateQuote.sourceBookId) && (
                    <button
                      type="button"
                      onClick={() => onOpenBookDetail(bookById.get(dateQuote.sourceBookId!)!)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Lihat Bukunya
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleLike(dateQuote)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border ${
                      likedIds.has(dateQuote.id)
                        ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                        : 'bg-white border-[#CBE0EE] text-[#0F2740] hover:bg-[#FAF6EE]'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${likedIds.has(dateQuote.id) ? 'fill-[#B91C1C]' : ''}`}
                    />
                    {likedIds.has(dateQuote.id) ? 'Tersimpan' : 'Simpan'} ({dateQuote.likeCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(dateQuote)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#FAF6EE]"
                  >
                    {copiedId === dateQuote.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#0284C7]" />
                    )}
                    {copiedId === dateQuote.id ? 'Disalin' : 'Salin'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShare(dateQuote)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#FAF6EE]"
                  >
                    <Share2 className="w-3.5 h-3.5 text-[#0369A1]" />
                    Bagikan
                  </button>
                </div>
              </div>
            </div>

            {safeImageUrl(dateQuote.imageUrl) && (
              <div className="lg:w-56 h-48 lg:h-auto rounded-xl overflow-hidden border border-[#BAE6FD] shrink-0 bg-white">
                <img
                  src={safeImageUrl(dateQuote.imageUrl)}
                  alt={`Ilustrasi kutipan ${dateQuote.category}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-10 text-center text-sm text-slate-500">
          Belum ada kutipan aktif yang tersedia.
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#E0F2FE]/80 border border-[#CBE0EE] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
              tab === 'all' ? 'bg-white text-[#0F2740] shadow-xs' : 'text-slate-600'
            }`}
          >
            Semua Kutipan
          </button>
          <button
            type="button"
            onClick={() => setTab('archive')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
              tab === 'archive' ? 'bg-white text-[#0F2740] shadow-xs' : 'text-slate-600'
            }`}
          >
            Arsip Sebelumnya ({archiveCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
              tab === 'saved' ? 'bg-white text-[#0F2740] shadow-xs' : 'text-slate-600'
            }`}
          >
            Favorit Saya ({myQuoteLikes.length})
          </button>
        </div>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3.5 py-2 text-xs font-medium bg-white border border-[#CBE0EE] rounded-lg text-[#0F2740]"
        >
          <option value="all">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Quotes Grid */}
      {list.length === 0 ? (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-10 text-center text-sm text-slate-500">
          {tab === 'saved'
            ? 'Belum ada kutipan favorit. Klik tombol Simpan untuk menyimpan kutipan ke koleksi Anda.'
            : tab === 'archive'
              ? 'Belum ada kutipan terjadwal pada tanggal sebelumnya.'
              : 'Tidak ada kutipan pada kategori ini.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {list.map((q) => {
            const isLiked = likedIds.has(q.id);
            const img = safeImageUrl(q.imageUrl);
            return (
              <article
                key={q.id}
                className="bg-white border border-[#DCE7EE] rounded-xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {img && (
                    <div className="h-36 rounded-lg overflow-hidden border border-[#DCE7EE] bg-[#EFF7FC]">
                      <img
                        src={img}
                        alt={`Ilustrasi kutipan ${q.category}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#0369A1]">
                    {q.category}
                    {q.scheduledDate ? ` · Tayang ${q.scheduledDate}` : ''}
                  </p>
                  <blockquote className="font-serif text-lg text-[#0F2740] italic leading-relaxed">
                    &ldquo;{q.text}&rdquo;
                  </blockquote>
                  <p className="text-xs text-slate-600">
                    <strong className="text-[#0F2740]">— {q.author}</strong>
                    {q.sourceRef ? ` · ${q.sourceRef}` : ''}
                    {q.sourceBookTitle ? ` · ${q.sourceBookTitle}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EBF2F7]">
                  <button
                    type="button"
                    onClick={() => onToggleLike(q)}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                      isLiked ? 'text-[#B91C1C]' : 'text-slate-600 hover:text-[#B91C1C]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#B91C1C]' : ''}`} />
                    {q.likeCount} tersimpan
                  </button>
                  <div className="inline-flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleCopy(q)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0369A1] hover:underline"
                    >
                      {copiedId === q.id ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === q.id ? 'Disalin' : 'Salin'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShare(q)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0F2740]"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Bagikan
                    </button>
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
