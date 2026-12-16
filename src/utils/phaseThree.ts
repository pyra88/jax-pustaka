import type {
  LevelConfig,
  MemberInventoryItem,
  QuestActionType,
  QuestParticipant,
  QuizAnswerEntry,
  QuizQuestionPublic,
  QuizQuestionResult,
  ReadingQuest,
  RoomDecorationItem,
  XpSourceType,
} from '../types';
import { todayIsoDate } from './readingStats';

export function getQuestPeriodKey(quest: ReadingQuest, today = todayIsoDate()): string {
  if (quest.questType === 'daily') return today;
  if (quest.questType === 'weekly') {
    const d = new Date(`${today}T00:00:00`);
    if (Number.isNaN(d.getTime())) return today;
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil(((d.getTime() - start.getTime()) / 86400000 + start.getDay() + 1) / 7);
    return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
  }
  return 'special';
}

export interface QuestProgressContext {
  shelfCount: number;
  completedBookCount: number;
  reviewCount: number;
  joinedChallengeCount: number;
  completedQuizCount: number;
  favoriteCount: number;
  savedQuoteCount: number;
  explored3d: boolean;
}

export function computeQuestProgress(quest: ReadingQuest, ctx: QuestProgressContext): number {
  switch (quest.actionType) {
    case 'add_to_shelf':
      return ctx.shelfCount;
    case 'complete_book':
      return ctx.completedBookCount;
    case 'write_review':
      return ctx.reviewCount;
    case 'join_challenge':
      return ctx.joinedChallengeCount;
    case 'complete_quiz':
      return ctx.completedQuizCount;
    case 'explore_3d':
      return ctx.explored3d ? 1 : 0;
    case 'save_favorite':
      return ctx.favoriteCount;
    case 'save_quote':
      return ctx.savedQuoteCount;
    default:
      return 0;
  }
}

export const QUEST_ACTION_LABELS: Record<QuestActionType, string> = {
  add_to_shelf: 'Tambahkan Buku ke Rak Personal',
  complete_book: 'Selesaikan Buku',
  write_review: 'Tulis Ulasan & Rating',
  join_challenge: 'Ikuti Reading Challenge',
  complete_quiz: 'Selesaikan Kuis Literasi',
  explore_3d: 'Jelajahi 3D Explorer',
  save_favorite: 'Simpan Buku Favorit',
  save_quote: 'Simpan Quote of the Day',
};

export const XP_SOURCE_LABELS: Record<XpSourceType, string> = {
  book_completed: 'Menyelesaikan Buku',
  quiz_completed: 'Kuis Literasi',
  challenge_completed: 'Reading Challenge',
  quest_completed: 'Quest',
  review_written: 'Ulasan Buku',
  badge_earned: 'Badge Baru',
  achievement_completed: 'Achievement',
  daily_reward: 'Daily Rewards',
  admin_adjustment: 'Koreksi Admin',
};

export function getQuestStatus(
  quest: ReadingQuest,
  participant: QuestParticipant | undefined,
  progressValue: number,
  today = todayIsoDate()
): 'available' | 'in_progress' | 'claimable' | 'completed' | 'expired' {
  if (participant?.status === 'claimed') return 'completed';
  if (quest.isArchived || !quest.isActive || quest.endDate < today) return 'expired';
  if (participant && progressValue >= quest.targetValue) return 'claimable';
  if (participant) return 'in_progress';
  return 'available';
}

export interface ComputedLevelInfo {
  currentLevel: LevelConfig;
  nextLevel: LevelConfig | null;
  totalXp: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
  progressPercent: number;
}

export function computeLevelInfo(totalXp: number, levels: LevelConfig[]): ComputedLevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  const sorted = [...levels].sort((a, b) => a.level - b.level);
  if (sorted.length === 0) {
    return {
      currentLevel: {
        id: 'lvl_1',
        level: 1,
        name: 'New Reader',
        description: 'Pembaca baru Tatang Lib.',
        minXp: 0,
      },
      nextLevel: null,
      totalXp: safeXp,
      xpIntoLevel: safeXp,
      xpNeededForNext: 0,
      progressPercent: 100,
    };
  }

  let current = sorted[0];
  let next: LevelConfig | null = null;
  for (let i = 0; i < sorted.length; i++) {
    if (safeXp >= sorted[i].minXp) {
      current = sorted[i];
      next = sorted[i + 1] || null;
    }
  }

  if (!next) {
    return {
      currentLevel: current,
      nextLevel: null,
      totalXp: safeXp,
      xpIntoLevel: safeXp - current.minXp,
      xpNeededForNext: 0,
      progressPercent: 100,
    };
  }

  const span = Math.max(1, next.minXp - current.minXp);
  const xpIntoLevel = Math.max(0, safeXp - current.minXp);
  const xpNeededForNext = Math.max(0, next.minXp - safeXp);
  const progressPercent = Math.min(100, Math.round((xpIntoLevel / span) * 100));

  return {
    currentLevel: current,
    nextLevel: next,
    totalXp: safeXp,
    xpIntoLevel,
    xpNeededForNext,
    progressPercent,
  };
}

export function gradeQuizLocally(
  questions: QuizQuestionPublic[],
  answerKey: QuizAnswerEntry[],
  userAnswers: Record<string, string>
): {
  results: QuizQuestionResult[];
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
} {
  const keyById = new Map(answerKey.map((a) => [a.questionId, a]));
  let correctCount = 0;

  const results: QuizQuestionResult[] = questions.map((q) => {
    const entry = keyById.get(q.id);
    const rawUser = String(userAnswers[q.id] ?? '').trim();
    const rawCorrect = String(entry?.correctAnswer ?? '').trim();
    let isCorrect = false;

    if (q.type === 'short_answer') {
      const accepted = rawCorrect
        .toLowerCase()
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);
      const userLower = rawUser.toLowerCase();
      isCorrect = Boolean(userLower) && accepted.some((acc) => userLower.includes(acc));
    } else {
      isCorrect = Boolean(rawUser) && rawUser.toLowerCase() === rawCorrect.toLowerCase();
    }

    if (isCorrect) correctCount += 1;

    let readableCorrect = rawCorrect;
    if (q.type === 'multiple_choice') {
      const idx = Number(rawCorrect);
      if (Number.isInteger(idx) && q.options[idx] !== undefined) {
        readableCorrect = q.options[idx];
      }
    } else if (q.type === 'short_answer') {
      readableCorrect = rawCorrect.split('|').map((s) => s.trim()).join(' / ');
    }

    let readableUser = rawUser || '(Tidak dijawab)';
    if (q.type === 'multiple_choice') {
      const idx = Number(rawUser);
      if (rawUser !== '' && Number.isInteger(idx) && q.options[idx] !== undefined) {
        readableUser = q.options[idx];
      }
    }

    return {
      questionId: q.id,
      userAnswer: readableUser,
      correctAnswer: readableCorrect,
      isCorrect,
      explanation: entry?.explanation || 'Tidak ada pembahasan tambahan.',
    };
  });

  const totalQuestions = Math.max(1, questions.length);
  const scorePercent = Math.round((correctCount / totalQuestions) * 100);
  return { results, correctCount, totalQuestions: questions.length, scorePercent };
}

export function isDecorationUnlocked(
  item: RoomDecorationItem,
  currentLevel: number,
  inventory: MemberInventoryItem[],
  earnedBadgeIds: Set<string>
): { unlocked: boolean; reason: string } {
  if (item.unlockSource === 'free') {
    return { unlocked: true, reason: 'Tersedia gratis untuk semua anggota' };
  }
  if (inventory.some((inv) => inv.decorationId === item.id)) {
    return { unlocked: true, reason: 'Dimiliki di inventaris Anda' };
  }
  if (item.unlockSource === 'level') {
    const req = item.unlockLevel || 2;
    if (currentLevel >= req) {
      return { unlocked: true, reason: `Terbuka dari Level ${req}` };
    }
    return { unlocked: false, reason: `Capai Level ${req} untuk membuka` };
  }
  if (item.unlockSource === 'badge' && item.unlockRefId) {
    if (earnedBadgeIds.has(item.unlockRefId)) {
      return { unlocked: true, reason: 'Terbuka dari koleksi Badge' };
    }
    return { unlocked: false, reason: 'Raih Badge terkait untuk membuka' };
  }
  if (item.unlockSource === 'quest') {
    return { unlocked: false, reason: 'Selesaikan Quest khusus untuk membuka' };
  }
  return { unlocked: false, reason: 'Hadiah khusus dari Administrator' };
}

export function buildDeterministicXpId(sourceType: XpSourceType, userId: string, refId: string): string {
  const safeRef = refId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60);
  return `xp_${sourceType}_${userId}_${safeRef}`.slice(0, 128);
}
