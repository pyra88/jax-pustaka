import type {
  AchievementCategory,
  AchievementDefinition,
  AchievementRarity,
  AchievementRuleType,
  BuildingRoomCategory,
  DailyRewardDefinition,
  DailyRewardSettings,
  MemberRewardStreak,
  RewardClaimRecord,
} from '../types';

export function getJakartaDateParts(date: Date = new Date(), resetHourWib = 0): {
  dateKey: string;
  hour: number;
  minute: number;
  displayLabel: string;
  msUntilReset: number;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const y = Number(pick('year'));
  const m = Number(pick('month'));
  const d = Number(pick('day'));
  const h = Number(pick('hour')) % 24;
  const min = Number(pick('minute'));
  const s = Number(pick('second'));

  // Adjust logical reward day when resetHourWib > 0 and current WIB hour < resetHourWib
  const effectiveUtc = new Date(Date.UTC(y, m - 1, d));
  if (h < resetHourWib) {
    effectiveUtc.setUTCDate(effectiveUtc.getUTCDate() - 1);
  }
  const ey = effectiveUtc.getUTCFullYear();
  const em = String(effectiveUtc.getUTCMonth() + 1).padStart(2, '0');
  const ed = String(effectiveUtc.getUTCDate()).padStart(2, '0');
  const dateKey = `${ey}-${em}-${ed}`;

  // Seconds until next resetHourWib in Asia/Jakarta
  let secsUntil = (resetHourWib - h) * 3600 - min * 60 - s;
  if (secsUntil <= 0) secsUntil += 86400;

  const displayLabel = `${ed}/${em}/${ey} • WIB`;
  return {
    dateKey,
    hour: h,
    minute: min,
    displayLabel,
    msUntilReset: secsUntil * 1000,
  };
}

export function addDaysToIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function computeNextStreak(
  current: MemberRewardStreak | null,
  todayKey: string,
  settings: DailyRewardSettings
): { nextStreak: number; nextLongest: number; dayNumber: number } {
  const cycle = Math.max(1, Math.min(30, settings.cycleLengthDays || 7));
  if (!current || !current.lastClaimDate) {
    return { nextStreak: 1, nextLongest: 1, dayNumber: 1 };
  }
  if (current.lastClaimDate === todayKey) {
    const dayNumber = ((Math.max(1, current.currentStreak) - 1) % cycle) + 1;
    return {
      nextStreak: current.currentStreak,
      nextLongest: Math.max(current.longestStreak, current.currentStreak),
      dayNumber,
    };
  }
  const yesterdayKey = addDaysToIsoDate(todayKey, -1);
  const twoDaysAgoKey = addDaysToIsoDate(todayKey, -2);
  const kept =
    current.lastClaimDate === yesterdayKey ||
    (settings.streakResetPolicy === 'grace_1_day' && current.lastClaimDate === twoDaysAgoKey);

  const nextStreak = kept ? Math.max(1, current.currentStreak) + 1 : 1;
  const nextLongest = Math.max(current.longestStreak || 0, nextStreak);
  const dayNumber = ((nextStreak - 1) % cycle) + 1;
  return { nextStreak, nextLongest, dayNumber };
}

export function resolveRewardForDay(
  rewards: DailyRewardDefinition[],
  dayNumber: number,
  todayKey: string
): DailyRewardDefinition | null {
  const active = rewards.filter((r) => r.isActive);
  const dateOverride = active.find((r) => r.scheduledDate === todayKey);
  if (dateOverride) return dateOverride;
  return active.find((r) => r.dayNumber === dayNumber) || active[0] || null;
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface AchievementProgressCtx {
  booksCompleted: number;
  pagesRead: number;
  reviewsWritten: number;
  favoritesSaved: number;
  quotesSaved: number;
  challengesCompleted: number;
  quizzesPassed: number;
  questsClaimed: number;
  dailyClaims: number;
  dailyStreak: number;
  badgesEarned: number;
  xpTotal: number;
  roomDecorated: number;
  explored3d: number;
  distinctCategories: number;
}

export function computeAchievementProgress(
  def: AchievementDefinition,
  ctx: AchievementProgressCtx
): number {
  switch (def.ruleType) {
    case 'books_completed':
      return ctx.booksCompleted;
    case 'pages_read':
      return ctx.pagesRead;
    case 'reviews_written':
      return ctx.reviewsWritten;
    case 'favorites_saved':
      return ctx.favoritesSaved;
    case 'quotes_saved':
      return ctx.quotesSaved;
    case 'challenges_completed':
      return ctx.challengesCompleted;
    case 'quizzes_passed':
      return ctx.quizzesPassed;
    case 'quests_claimed':
      return ctx.questsClaimed;
    case 'daily_claims':
      return ctx.dailyClaims;
    case 'daily_streak':
      return ctx.dailyStreak;
    case 'badges_earned':
      return ctx.badgesEarned;
    case 'xp_total':
      return ctx.xpTotal;
    case 'room_decorated':
      return ctx.roomDecorated;
    case 'explored_3d':
      return ctx.explored3d;
    case 'distinct_categories':
      return ctx.distinctCategories;
    default:
      return 0;
  }
}

export const ACHIEVEMENT_CATEGORY_LABELS: Record<AchievementCategory, string> = {
  membaca: 'Membaca',
  kuis: 'Kuis',
  quest: 'Quest',
  challenge: 'Challenge',
  reward: 'Daily Rewards',
  eksplorasi: 'Eksplorasi',
  komunitas: 'Komunitas',
  spesial: 'Spesial',
};

export const ACHIEVEMENT_RARITY_STYLES: Record<
  AchievementRarity,
  { label: string; badgeCls: string; borderCls: string }
> = {
  umum: {
    label: 'Umum',
    badgeCls: 'bg-[#EFF7FC] text-[#0369A1] border-[#CBE0EE]',
    borderCls: 'border-[#DCE7EE]',
  },
  langka: {
    label: 'Langka',
    badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    borderCls: 'border-emerald-200',
  },
  epistem: {
    label: 'Epik',
    badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
    borderCls: 'border-amber-300',
  },
  legendaris: {
    label: 'Legendaris',
    badgeCls: 'bg-red-50 text-[#B91C1C] border-red-200',
    borderCls: 'border-red-300',
  },
};

export const ACHIEVEMENT_RULE_LABELS: Record<AchievementRuleType, string> = {
  books_completed: 'Buku Selesai Dibaca',
  pages_read: 'Total Halaman Dibaca',
  reviews_written: 'Ulasan Buku Ditulis',
  favorites_saved: 'Buku Favorit Disimpan',
  quotes_saved: 'Kutipan Disimpan',
  challenges_completed: 'Reading Challenge Selesai',
  quizzes_passed: 'Kuis Literasi Lulus',
  quests_claimed: 'Quest Diklaim',
  daily_claims: 'Total Klaim Daily Reward',
  daily_streak: 'Streak Harian Terbaik',
  badges_earned: 'Badge Diperoleh',
  xp_total: 'Total XP Terkumpul',
  room_decorated: 'Dekorasi Terpasang di Room',
  explored_3d: 'Kunjungan 3D Explorer',
  distinct_categories: 'Kategori Buku Berbeda',
};

export const ROOM_CATEGORY_LABELS: Record<BuildingRoomCategory, string> = {
  ruang_baca: 'Ruang Baca',
  referensi: 'Ruang Referensi',
  diskusi: 'Ruang Diskusi',
  koleksi: 'Area Koleksi',
  layanan: 'Area Layanan',
  multimedia: 'Ruang Multimedia',
  opac: 'Komputer OPAC',
  tangga: 'Tangga',
  lift: 'Lift',
  lainnya: 'Lainnya',
};

export function hasClaimedOnDate(
  claims: RewardClaimRecord[],
  jakartaDate: string
): boolean {
  return claims.some((c) => c.jakartaDate === jakartaDate && c.status === 'claimed');
}
