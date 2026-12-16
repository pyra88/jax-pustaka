import type {
  BadgeCategory,
  BadgeDefinition,
  BadgeRuleType,
  Book,
  BookOfTheWeek,
  BookReview,
  ChallengeParticipant,
  ChallengeType,
  DailyQuote,
  FavoriteItem,
  Loan,
  ReadingChallenge,
  ReadingListEntry,
  ReadingLog,
  RecommendationEvent,
  RecommendationPref,
} from '../types';
import { toMillis } from './formatters';
import { todayIsoDate } from './readingStats';

export const CHALLENGE_TYPE_LABELS: Record<ChallengeType, string> = {
  books_completed: 'Buku Selesai',
  pages_read: 'Total Halaman Dibaca',
  distinct_categories: 'Kategori Berbeda',
  reading_days: 'Hari Aktif Membaca',
  category_books: 'Buku per Kategori',
};

export const BADGE_CATEGORY_LABELS: Record<BadgeCategory, string> = {
  reading: 'Reading Badge',
  challenge: 'Challenge Badge',
  exploration: 'Exploration Badge',
  activity: 'Activity Badge',
  special: 'Special Badge',
};

export const BADGE_RULE_LABELS: Record<BadgeRuleType, string> = {
  books_completed: 'Buku selesai dibaca',
  challenges_completed: 'Reading Challenge selesai',
  reading_streak: 'Hari membaca berturut-turut',
  distinct_categories: 'Kategori berbeda dibaca',
  reviews_written: 'Ulasan buku ditulis',
  favorites_saved: 'Buku disimpan ke favorit',
  exploration_visits: 'Area fitur Tatang Lib dijelajahi',
  pages_read: 'Total halaman dicatat',
};

export function safeImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function normalizeSlug(raw: string): string {
  return (
    raw
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'item'
  );
}

/* =====================================================================
 * 6. REKOMENDASI BUKU (Non-AI deterministic matching)
 * ===================================================================== */
export interface ScoredRecommendation {
  book: Book;
  score: number;
  reason: string;
}

function tokenSet(values: (string | undefined)[]): Set<string> {
  const out = new Set<string>();
  values.forEach((v) => {
    if (!v) return;
    v.toLowerCase()
      .split(/[\s,;/·]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 3)
      .forEach((t) => out.add(t));
  });
  return out;
}

export function computePersonalizedRecommendations(params: {
  books: Book[];
  prefs: RecommendationPref | null;
  favorites: FavoriteItem[];
  readingList: ReadingListEntry[];
  readingLogs: ReadingLog[];
  myReviews: BookReview[];
  ratingSummary: Map<string, { avg: number; count: number }>;
  popularity: Map<string, number>;
}): ScoredRecommendation[] {
  const { books, prefs, favorites, readingList, readingLogs, myReviews, ratingSummary, popularity } =
    params;

  const dismissed = new Set(prefs?.dismissedBookIds || []);
  const preferredCats = new Set((prefs?.preferredCategories || []).map((c) => c.toLowerCase()));
  const completedIds = new Set(
    readingList.filter((e) => e.status === 'completed').map((e) => e.bookId)
  );
  const favIds = new Set(favorites.map((f) => f.bookId));

  const catWeights = new Map<string, number>();
  const authorWeights = new Map<string, number>();
  const tagWeights = new Map<string, number>();
  const bookById = new Map(books.map((b) => [b.id, b]));

  const boostBookSignals = (book: Book | undefined, weight: number) => {
    if (!book) return;
    const catKey = book.category.toLowerCase();
    catWeights.set(catKey, (catWeights.get(catKey) || 0) + weight * 2);
    const authorKey = book.author.toLowerCase();
    authorWeights.set(authorKey, (authorWeights.get(authorKey) || 0) + weight * 1.5);
    const tokens = tokenSet([...(book.subjects || []), ...(book.keywords || [])]);
    tokens.forEach((t) => tagWeights.set(t, (tagWeights.get(t) || 0) + weight));
  };

  preferredCats.forEach((c) => catWeights.set(c, (catWeights.get(c) || 0) + 5));
  favorites.forEach((f) => boostBookSignals(bookById.get(f.bookId), 3));
  readingList.forEach((e) =>
    boostBookSignals(bookById.get(e.bookId), e.status === 'completed' ? 3 : 2)
  );
  readingLogs.forEach((l) => {
    const catKey = l.bookCategory.toLowerCase();
    catWeights.set(catKey, (catWeights.get(catKey) || 0) + 1);
  });
  myReviews.forEach((r) => {
    const weight = r.rating >= 4 ? 3 : r.rating <= 2 ? -2 : 0.5;
    boostBookSignals(bookById.get(r.bookId), weight);
  });

  const hasPersonalSignal =
    preferredCats.size > 0 || favorites.length > 0 || readingList.length > 0 || myReviews.length > 0;

  return books
    .filter((b) => !dismissed.has(b.id))
    .map((book) => {
      let score = 0;
      const reasons: string[] = [];

      const catKey = book.category.toLowerCase();
      const catScore = catWeights.get(catKey) || 0;
      if (catScore > 0) {
        score += catScore;
        reasons.push(
          preferredCats.has(catKey)
            ? `Sesuai minat kategori ${book.category}`
            : `Sering Anda baca di kategori ${book.category}`
        );
      }

      const authScore = authorWeights.get(book.author.toLowerCase()) || 0;
      if (authScore > 0) {
        score += authScore;
        reasons.push(`Penulis relevan: ${book.author}`);
      }

      const tags = tokenSet([...(book.subjects || []), ...(book.keywords || [])]);
      let tagHits = 0;
      tags.forEach((t) => {
        const w = tagWeights.get(t) || 0;
        if (w > 0) {
          score += Math.min(w, 4);
          tagHits += 1;
        }
      });
      if (tagHits > 0 && reasons.length < 2) {
        reasons.push('Memiliki subjek & kata kunci serupa dengan bacaan Anda');
      }

      const pop = popularity.get(book.id) || 0;
      const rating = ratingSummary.get(book.id);
      if (rating && rating.count > 0) {
        score += rating.avg * 0.6;
      }
      score += Math.min(pop * 0.35, 6);

      // Slight boost for unread / non-favorited discoveries
      if (completedIds.has(book.id)) score -= 4;
      else if (!favIds.has(book.id)) score += 1.5;

      const reason =
        reasons[0] ||
        (rating && rating.count > 0
          ? `Dinilai tinggi pembaca (${rating.avg.toFixed(1)}/5)`
          : hasPersonalSignal
            ? 'Eksplorasi baru untuk memperluas koleksi bacaan Anda'
            : `Pilihan populer kategori ${book.category}`);

      return { book, score, reason };
    })
    .sort((a, b) => b.score - a.score || a.book.title.localeCompare(b.book.title, 'id'));
}

export function computeSimilarBooks(
  target: Book,
  books: Book[],
  dismissedIds: Set<string> = new Set(),
  limitCount = 4
): ScoredRecommendation[] {
  const targetTokens = tokenSet([
    target.subcategory,
    ...(target.subjects || []),
    ...(target.keywords || []),
  ]);

  return books
    .filter((b) => b.id !== target.id && !dismissedIds.has(b.id))
    .map((candidate) => {
      let score = 0;
      const reasons: string[] = [];

      if (candidate.category === target.category) {
        score += 5;
        reasons.push(`Kategori sama: ${candidate.category}`);
      }
      if (target.subcategory && candidate.subcategory === target.subcategory) {
        score += 4;
        reasons.push(`Subkategori serupa: ${candidate.subcategory}`);
      }
      if (candidate.author.toLowerCase() === target.author.toLowerCase()) {
        score += 6;
        reasons.push(`Penulis yang sama: ${candidate.author}`);
      }

      const candTokens = tokenSet([
        candidate.subcategory,
        ...(candidate.subjects || []),
        ...(candidate.keywords || []),
      ]);
      let shared = 0;
      candTokens.forEach((t) => {
        if (targetTokens.has(t)) shared += 1;
      });
      if (shared > 0) {
        score += shared * 2;
        if (reasons.length === 0) {
          reasons.push(`Kesamaan topik & kata kunci (${shared} kecocokan)`);
        }
      }

      if (reasons.length === 0) {
        reasons.push(`Koleksi terkait di katalog Tatang Lib`);
      }

      return { book: candidate, score, reason: reasons[0] };
    })
    .sort((a, b) => b.score - a.score || a.book.title.localeCompare(b.book.title, 'id'))
    .slice(0, limitCount);
}

export interface PopularBookMetric {
  book: Book;
  score: number;
  loanCount: number;
  favoriteCount: number;
  recClickCount: number;
  ratingAvg: number;
  ratingCount: number;
}

export function computePopularBooks(params: {
  books: Book[];
  loans: Loan[];
  favorites: FavoriteItem[];
  ratingSummary: Map<string, { avg: number; count: number }>;
  recEvents: RecommendationEvent[];
}): PopularBookMetric[] {
  const loanMap = new Map<string, number>();
  params.loans.forEach((l) => loanMap.set(l.bookId, (loanMap.get(l.bookId) || 0) + 1));

  const favMap = new Map<string, number>();
  params.favorites.forEach((f) => favMap.set(f.bookId, (favMap.get(f.bookId) || 0) + 1));

  const recOpenMap = new Map<string, number>();
  params.recEvents
    .filter((e) => e.action === 'open')
    .forEach((e) => recOpenMap.set(e.bookId, (recOpenMap.get(e.bookId) || 0) + 1));

  return params.books
    .map((book) => {
      const loanCount = loanMap.get(book.id) || 0;
      const favoriteCount = favMap.get(book.id) || 0;
      const recClickCount = recOpenMap.get(book.id) || 0;
      const r = params.ratingSummary.get(book.id) || { avg: 0, count: 0 };
      const score = loanCount * 3 + favoriteCount * 2 + recClickCount * 1.5 + r.avg * r.count;
      return {
        book,
        score,
        loanCount,
        favoriteCount,
        recClickCount,
        ratingAvg: r.avg,
        ratingCount: r.count,
      };
    })
    .sort((a, b) => b.score - a.score || a.book.title.localeCompare(b.book.title, 'id'));
}

/* =====================================================================
 * 7. READING CHALLENGE
 * ===================================================================== */
export function getChallengeTimeStatus(
  challenge: ReadingChallenge,
  today = todayIsoDate()
): 'upcoming' | 'active' | 'ended' {
  if (today < challenge.startDate) return 'upcoming';
  if (today > challenge.endDate) return 'ended';
  return 'active';
}

export function computeChallengeProgress(
  challenge: ReadingChallenge,
  readingList: ReadingListEntry[],
  readingLogs: ReadingLog[]
): number {
  const { startDate, endDate, challengeType, targetCategory } = challenge;

  const logsInWindow = readingLogs.filter(
    (l) => l.activityDate >= startDate && l.activityDate <= endDate
  );

  const completedInWindow = readingList.filter((e) => {
    if (e.status !== 'completed') return false;
    const ms = toMillis(e.completedAt || e.updatedAt);
    if (!ms) return false;
    const d = new Date(ms);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return iso >= startDate && iso <= endDate;
  });

  switch (challengeType) {
    case 'books_completed':
      return completedInWindow.length;
    case 'pages_read':
      return logsInWindow.reduce((sum, l) => sum + (l.pagesRead || 0), 0);
    case 'distinct_categories': {
      const cats = new Set<string>();
      logsInWindow.forEach((l) => cats.add(l.bookCategory));
      completedInWindow.forEach((e) => cats.add(e.bookCategory));
      return cats.size;
    }
    case 'reading_days': {
      const days = new Set<string>();
      logsInWindow.forEach((l) => days.add(l.activityDate));
      return days.size;
    }
    case 'category_books': {
      const targetCat = (targetCategory || '').toLowerCase();
      if (!targetCat) return completedInWindow.length;
      const booksInCat = new Set<string>();
      completedInWindow
        .filter((e) => e.bookCategory.toLowerCase() === targetCat)
        .forEach((e) => booksInCat.add(e.bookId));
      return booksInCat.size;
    }
    default:
      return 0;
  }
}

/* =====================================================================
 * 8. BADGE PROGRESS & STREAK
 * ===================================================================== */
export function computeMaxReadingStreak(readingLogs: ReadingLog[]): number {
  const uniqueDays = Array.from(new Set(readingLogs.map((l) => l.activityDate))).sort();
  if (uniqueDays.length === 0) return 0;

  let maxStreak = 1;
  let current = 1;
  for (let i = 1; i < uniqueDays.length; i += 1) {
    const prev = new Date(`${uniqueDays[i - 1]}T00:00:00Z`).getTime();
    const curr = new Date(`${uniqueDays[i]}T00:00:00Z`).getTime();
    const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      current += 1;
      maxStreak = Math.max(maxStreak, current);
    } else if (diffDays > 1) {
      current = 1;
    }
  }
  return maxStreak;
}

export interface BadgeProgressContext {
  readingList: ReadingListEntry[];
  readingLogs: ReadingLog[];
  participants: ChallengeParticipant[];
  myReviews: BookReview[];
  myFavorites: FavoriteItem[];
  visitedAreasCount: number;
}

export function computeBadgeProgress(badge: BadgeDefinition, ctx: BadgeProgressContext): number {
  switch (badge.ruleType) {
    case 'books_completed':
      return ctx.readingList.filter((e) => e.status === 'completed').length;
    case 'challenges_completed':
      return ctx.participants.filter((p) => p.status === 'completed' || p.status === 'claimed')
        .length;
    case 'reading_streak':
      return computeMaxReadingStreak(ctx.readingLogs);
    case 'distinct_categories': {
      const cats = new Set<string>();
      ctx.readingList.forEach((e) => cats.add(e.bookCategory));
      ctx.readingLogs.forEach((l) => cats.add(l.bookCategory));
      return cats.size;
    }
    case 'reviews_written':
      return ctx.myReviews.length;
    case 'favorites_saved':
      return ctx.myFavorites.length;
    case 'exploration_visits':
      return ctx.visitedAreasCount;
    case 'pages_read':
      return ctx.readingLogs.reduce((sum, l) => sum + (l.pagesRead || 0), 0);
    default:
      return 0;
  }
}

/* =====================================================================
 * 9. QUOTE OF THE DAY
 * ===================================================================== */
export const QUOTE_CATEGORIES = [
  'Membaca',
  'Literasi',
  'Pendidikan',
  'Pengetahuan',
  'Motivasi',
  'Pengembangan Diri',
] as const;

export function pickDailyQuote(quotes: DailyQuote[], today = todayIsoDate()): DailyQuote | null {
  const active = quotes.filter((q) => q.isActive);
  if (active.length === 0) return null;

  const scheduled = active.find((q) => q.scheduledDate === today);
  if (scheduled) return scheduled;

  const featured = active.filter((q) => q.isFeatured);
  const pool = featured.length > 0 ? featured : active;

  // Deterministic daily index from YYYY-MM-DD
  const numeric = Number(today.replace(/-/g, '')) || 1;
  return pool[numeric % pool.length];
}

export function pickDailyQuoteWithMeta(
  quotes: DailyQuote[],
  dateIso = todayIsoDate()
): { quote: DailyQuote | null; isScheduledForDate: boolean } {
  const active = quotes.filter((q) => q.isActive);
  if (active.length === 0) return { quote: null, isScheduledForDate: false };
  const scheduled = active.find((q) => q.scheduledDate === dateIso);
  if (scheduled) return { quote: scheduled, isScheduledForDate: true };
  return { quote: pickDailyQuote(quotes, dateIso), isScheduledForDate: false };
}

/* =====================================================================
 * 10. BOOK OF THE WEEK
 * ===================================================================== */
export function pickCurrentBookOfWeek(
  items: BookOfTheWeek[],
  today = todayIsoDate()
): BookOfTheWeek | null {
  const active = items.filter((i) => i.isActive);
  if (active.length === 0) return null;

  const inRange = active
    .filter((i) => i.weekStartDate <= today && i.weekEndDate >= today)
    .sort((a, b) => b.weekStartDate.localeCompare(a.weekStartDate));
  if (inRange.length > 0) return inRange[0];

  const sorted = [...active].sort((a, b) => b.weekStartDate.localeCompare(a.weekStartDate));
  return sorted[0];
}

export function getBookOfWeekPeriodInfo(
  item: BookOfTheWeek,
  today = todayIsoDate()
): { status: 'active' | 'upcoming' | 'ended'; label: string } {
  const todayMs = new Date(`${today}T00:00:00Z`).getTime();
  const startMs = new Date(`${item.weekStartDate}T00:00:00Z`).getTime();
  const endMs = new Date(`${item.weekEndDate}T00:00:00Z`).getTime();
  const dayMs = 1000 * 60 * 60 * 24;

  if (today < item.weekStartDate) {
    const days = Math.max(1, Math.round((startMs - todayMs) / dayMs));
    return { status: 'upcoming', label: `Dimulai dalam ${days} hari` };
  }
  if (today > item.weekEndDate) {
    return { status: 'ended', label: 'Periode selesai (Arsip)' };
  }
  const left = Math.round((endMs - todayMs) / dayMs);
  if (left <= 0) {
    return { status: 'active', label: 'Hari terakhir periode' };
  }
  return { status: 'active', label: `Tersisa ${left} hari` };
}

export function findOverlappingBookOfWeek(
  items: BookOfTheWeek[],
  startDate: string,
  endDate: string,
  excludeId?: string | null
): BookOfTheWeek | null {
  return (
    items.find((item) => {
      if (!item.isActive) return false;
      if (excludeId && item.id === excludeId) return false;
      return startDate <= item.weekEndDate && endDate >= item.weekStartDate;
    }) || null
  );
}

