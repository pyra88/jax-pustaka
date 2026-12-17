import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'member';
export type AccountStatus = 'active' | 'suspended';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status?: AccountStatus;
  phone?: string;
  institution?: string;
  bio?: string;
  lastLoginAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  category: string;
  subcategory?: string;
  isbn: string;
  publisher?: string;
  language?: string;
  collectionType?: string;
  classification?: string;
  callNumber?: string;
  subjects?: string[];
  keywords?: string[];
  year: number;
  pageCount: number;
  synopsis: string;
  coverUrl: string;
  pdfFileId: string;
  pdfFileName: string;
  fileSizeBytes: number;
  totalCopies: number;
  availableCopies: number;
  isSeeded: boolean;
  uploadedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type LoanStatus = 'active' | 'overdue' | 'returned';

export interface Loan {
  id: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  bookCoverUrl: string;
  pdfFileId: string;
  userId: string;
  userName: string;
  userEmail: string;
  status: LoanStatus;
  lastReadPage: number;
  borrowedAt: Timestamp;
  dueAt: Timestamp;
  returnedAt?: Timestamp;
  lastNotifiedAt?: Timestamp;
  updatedAt: Timestamp;
}

export type NotificationType =
  | 'overdue_auto'
  | 'due_soon'
  | 'admin_reminder'
  | 'reservation_update'
  | 'challenge_completed'
  | 'badge_earned'
  | 'quest_completed'
  | 'level_up'
  | 'daily_reward'
  | 'achievement_earned';

export interface LibraryNotification {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  loanId?: string;
  reservationId?: string;
  challengeId?: string;
  badgeId?: string;
  questId?: string;
  bookId: string;
  bookTitle: string;
  type: NotificationType;
  title: string;
  message: string;
  overdueDays: number;
  isRead: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface FavoriteItem {
  id: string;
  userId: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  bookCategory: string;
  bookCoverUrl: string;
  createdAt: Timestamp;
}

export type ReservationStatus =
  | 'pending'
  | 'approved'
  | 'queued'
  | 'ready'
  | 'rejected'
  | 'expired'
  | 'cancelled';

export interface BookReservation {
  id: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  bookCoverUrl: string;
  userId: string;
  userName: string;
  userEmail: string;
  status: ReservationStatus;
  queuePosition?: number;
  pickupDeadline?: Timestamp;
  notes?: string;
  adminNote?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type ReviewModerationStatus = 'approved' | 'hidden' | 'pending';

export interface BookReview {
  id: string;
  bookId: string;
  bookTitle: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  moderationStatus: ReviewModerationStatus;
  moderationNote?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export interface ReviewReport {
  id: string;
  reviewId: string;
  bookId: string;
  bookTitle: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  details?: string;
  status: ReportStatus;
  adminNote?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CategoryConfig {
  id: string;
  name: string;
  subcategories: string[];
  description?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SearchSettings {
  id: string;
  languages: string[];
  collectionTypes: string[];
  updatedAt?: Timestamp;
}

export interface SearchHistoryEntry {
  id: string;
  userId: string;
  queryText: string;
  filtersSummary?: string;
  resultCount: number;
  createdAt: Timestamp;
}

export interface SearchAnalytic {
  id: string;
  term: string;
  searchCount: number;
  zeroResultCount: number;
  lastResultCount: number;
  lastSearchedAt: Timestamp;
  updatedAt: Timestamp;
}

export type ReadingStatus = 'want_to_read' | 'reading' | 'completed' | 'paused';

export interface ReadingListEntry {
  id: string;
  userId: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  bookCategory: string;
  status: ReadingStatus;
  pagesRead: number;
  totalPages: number;
  minutesSpent: number;
  shelfNote?: string;
  startedAtIso?: string;
  addedAtIso?: string;
  completedAtIso?: string;
  isPinned?: boolean;
  completedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ReadingLog {
  id: string;
  userId: string;
  bookId: string;
  bookTitle: string;
  bookCategory: string;
  pagesRead: number;
  minutesSpent: number;
  activityDate: string; // YYYY-MM-DD
  note?: string;
  createdAt: Timestamp;
}

export interface AdvancedSearchFilters {
  query: string;
  category: string;
  subcategory: string;
  yearFrom: string;
  yearTo: string;
  language: string;
  collectionType: string;
  availability: 'all' | 'available' | 'borrowed';
  classification: string;
  callNumber: string;
  sortBy: 'title_asc' | 'author_asc' | 'year_desc' | 'rating_desc' | 'popular_desc';
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type NavSection =
  | 'katalog'
  | 'pencarian-lanjutan'
  | 'dashboard'
  | 'rekomendasi'
  | 'challenge'
  | 'badge'
  | 'achievement'
  | 'kutipan'
  | 'buku-minggu-ini'
  | 'favorit'
  | 'reservasi'
  | 'rak-buku'
  | 'statistik'
  | 'ulasan-saya'
  | 'kuis'
  | 'quest'
  | 'level-xp'
  | 'reading-room'
  | 'daily-rewards'
  | 'explorer-3d'
  | 'pinjaman'
  | 'notifikasi'
  | 'profil'
  | 'pengaturan'
  | 'admin'
  | 'login'
  | 'register'
  | 'admin-login';

export type AdminTab =
  | 'aktivitas'
  | 'upload'
  | 'katalog'
  | 'pencarian'
  | 'favorit'
  | 'reservasi'
  | 'ulasan'
  | 'keterlambatan'
  | 'statistik'
  | 'rekomendasi'
  | 'challenge'
  | 'kuis'
  | 'badge'
  | 'quest'
  | 'level-xp'
  | 'achievement'
  | 'daily-rewards'
  | 'kutipan'
  | 'buku-minggu-ini'
  | 'reading-room'
  | 'dekorasi'
  | 'explorer-3d'
  | 'beranda-visual'
  | 'identitas-brand'
  | 'media-library'
  | 'anggota'
  | 'notifikasi'
  | 'laporan'
  | 'activity-log'
  | 'pengaturan-sistem'
  | 'profil-admin';

/* =====================================================================
 * PHASE 2 TYPES (FITUR 6–10)
 * ===================================================================== */

// 6. Rekomendasi Buku
export type RecommendationGroupType = 'featured' | 'category' | 'theme';

export interface BookRecommendation {
  id: string;
  bookId: string;
  groupTitle: string;
  groupType: RecommendationGroupType;
  reason: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  sortOrder: number;
  isActive: boolean;
  clickCount: number;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RecommendationPref {
  userId: string;
  preferredCategories: string[];
  dismissedBookIds: string[];
  visitedAreas: string[];
  updatedAt?: Timestamp;
}

export type RecommendationEventSource =
  | 'curated'
  | 'personalized'
  | 'similar'
  | 'popular'
  | 'category';

export type RecommendationEventAction = 'open' | 'favorite' | 'dismiss';

export interface RecommendationEvent {
  id: string;
  bookId: string;
  bookTitle: string;
  source: RecommendationEventSource;
  action: RecommendationEventAction;
  recommendationId?: string;
  activityDate: string; // YYYY-MM-DD
  createdAt?: Timestamp;
}

// 7. Reading Challenge
export type ChallengeType =
  | 'books_completed'
  | 'pages_read'
  | 'distinct_categories'
  | 'reading_days'
  | 'category_books';

export type ChallengeRewardType = 'xp' | 'badge' | 'decor';

export interface ReadingChallenge {
  id: string;
  title: string;
  description: string;
  coverUrl?: string;
  challengeType: ChallengeType;
  targetValue: number;
  targetCategory?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  rewardType: ChallengeRewardType;
  rewardLabel: string;
  rewardXp: number;
  rewardBadgeId?: string;
  requiresClaim: boolean;
  eligibilityNote?: string;
  isActive: boolean;
  isArchived: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ChallengeParticipantStatus = 'joined' | 'completed' | 'claimed';

export interface ChallengeParticipant {
  id: string;
  challengeId: string;
  userId: string;
  userName: string;
  status: ChallengeParticipantStatus;
  progressValue: number;
  targetValue: number;
  rewardXpClaimed: number;
  joinedAt?: Timestamp;
  completedAt?: Timestamp;
  claimedAt?: Timestamp;
  updatedAt?: Timestamp;
}

// 8. Badge
export type BadgeCategory =
  | 'reading'
  | 'challenge'
  | 'exploration'
  | 'activity'
  | 'special';

export type BadgeRuleType =
  | 'books_completed'
  | 'challenges_completed'
  | 'reading_streak'
  | 'distinct_categories'
  | 'reviews_written'
  | 'favorites_saved'
  | 'exploration_visits'
  | 'pages_read';

export type BadgeIconName =
  | 'book'
  | 'award'
  | 'trophy'
  | 'flame'
  | 'compass'
  | 'star'
  | 'sparkles'
  | 'shield'
  | 'crown'
  | 'pen';

export type BadgeColorTone = 'blue' | 'cream' | 'red' | 'emerald' | 'amber';

export interface BadgeDefinition {
  id: string;
  code: string;
  name: string;
  description: string;
  iconName: BadgeIconName;
  iconUrl?: string;
  colorTone: BadgeColorTone;
  category: BadgeCategory;
  ruleType: BadgeRuleType;
  targetValue: number;
  rewardXp: number;
  isActive: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserBadge {
  id: string;
  userId: string;
  userName: string;
  badgeId: string;
  badgeName: string;
  badgeCategory: BadgeCategory;
  rewardXp: number;
  earnedAt?: Timestamp;
}

// 9. Quote of the Day
export interface DailyQuote {
  id: string;
  text: string;
  author: string;
  sourceBookTitle?: string;
  sourceBookId?: string;
  sourceRef?: string;
  imageUrl?: string;
  category: string;
  scheduledDate?: string; // YYYY-MM-DD
  isActive: boolean;
  isFeatured: boolean;
  likeCount: number;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuoteLike {
  id: string;
  userId: string;
  quoteId: string;
  quoteText: string;
  quoteAuthor: string;
  createdAt?: Timestamp;
}

// 10. Book of the Week
export interface BookOfWeekChangeEntry {
  action: string; // e.g., 'created' | 'updated' | 'activated' | 'deactivated'
  summary: string;
  adminName: string;
  timestampIso: string;
}

export interface BookOfTheWeek {
  id: string;
  bookId: string;
  weekStartDate: string; // YYYY-MM-DD
  weekEndDate: string; // YYYY-MM-DD
  headline: string;
  curatorNote: string;
  highlightPoints: string[];
  isActive: boolean;
  viewCount: number;
  changeHistory?: BookOfWeekChangeEntry[];
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/* =====================================================================
 * PHASE 3 TYPES (FITUR 11–15)
 * ===================================================================== */

// 11. Kuis Literasi setelah Baca Buku
export type QuizQuestionType = 'multiple_choice' | 'true_false' | 'short_answer';
export type QuizDifficulty = 'mudah' | 'sedang' | 'sulit';

export interface QuizQuestionPublic {
  id: string;
  type: QuizQuestionType;
  prompt: string;
  options: string[]; // empty for short_answer
  points: number;
}

export interface QuizAnswerEntry {
  questionId: string;
  correctAnswer: string; // option index string, 'Benar'/'Salah', or accepted short text
  explanation: string;
}

export interface LiteracyQuiz {
  id: string;
  bookId: string;
  bookTitle: string;
  bookCoverUrl?: string;
  title: string;
  description: string;
  difficulty: QuizDifficulty;
  durationMinutes: number; // 0 = no timer
  maxAttempts: number; // 0 = unlimited
  passingPercent: number;
  rewardXp: number;
  questions: QuizQuestionPublic[];
  isActive: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuizAnswerKeyDoc {
  quizId: string;
  answers: QuizAnswerEntry[];
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface QuizQuestionResult {
  questionId: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  bookId: string;
  bookTitle: string;
  userId: string;
  userName: string;
  answers: Record<string, string>;
  results: QuizQuestionResult[];
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
  passed: boolean;
  xpAwarded: number;
  gradedBy: 'server' | 'client_preview';
  durationSeconds: number;
  submittedAt?: Timestamp;
}

// 12. Rak Buku Personal (reuses readingList + personal prefs + admin config)
export type ShelfTheme = 'cream_wood' | 'sky_modern' | 'sage_cozy' | 'minimal_card';
export type ShelfViewMode = 'bookshelf' | 'grid' | 'compact';

export interface ShelfConfig {
  id: string;
  defaultCategories: string[];
  maxBooksPerShelf: number;
  allowPersonalNotes: boolean;
  allowCustomSort: boolean;
  updatedAt?: Timestamp;
}

export interface PersonalShelfPrefs {
  userId: string;
  theme: ShelfTheme;
  viewMode: ShelfViewMode;
  sortBy: 'recent' | 'title' | 'progress' | 'category';
  updatedAt?: Timestamp;
}

// 13. Quest
export type QuestType = 'daily' | 'weekly' | 'special';
export type QuestActionType =
  | 'add_to_shelf'
  | 'complete_book'
  | 'write_review'
  | 'join_challenge'
  | 'complete_quiz'
  | 'explore_3d'
  | 'save_favorite'
  | 'save_quote';
export type QuestRewardType = 'xp' | 'badge' | 'decoration';

export interface ReadingQuest {
  id: string;
  title: string;
  description: string;
  questType: QuestType;
  actionType: QuestActionType;
  iconName: BadgeIconName;
  targetValue: number;
  rewardType: QuestRewardType;
  rewardLabel: string;
  rewardXp: number;
  rewardBadgeId?: string;
  rewardDecorationId?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  maxClaims: number; // default 1
  isActive: boolean;
  isArchived: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type QuestParticipantStatus = 'joined' | 'completed' | 'claimed';

export interface QuestParticipant {
  id: string;
  questId: string;
  userId: string;
  userName: string;
  periodKey: string; // YYYY-MM-DD for daily, YYYY-Wxx for weekly, 'special'
  status: QuestParticipantStatus;
  progressValue: number;
  targetValue: number;
  rewardXpClaimed: number;
  joinedAt?: Timestamp;
  completedAt?: Timestamp;
  claimedAt?: Timestamp;
  updatedAt?: Timestamp;
}

// 14. Level & XP
export type XpSourceType =
  | 'book_completed'
  | 'quiz_completed'
  | 'challenge_completed'
  | 'quest_completed'
  | 'review_written'
  | 'badge_earned'
  | 'achievement_completed'
  | 'daily_reward'
  | 'admin_adjustment';

export interface LevelConfig {
  id: string;
  level: number;
  name: string;
  description: string;
  minXp: number;
  rewardLabel?: string;
  unlockDecorationId?: string;
  updatedAt?: Timestamp;
}

export interface XpRuleConfig {
  id: string;
  sourceType: XpSourceType;
  label: string;
  points: number;
  maxPerDay: number; // 0 = unlimited (still deduped per refId)
  isActive: boolean;
  updatedAt?: Timestamp;
}

export interface XpTransaction {
  id: string;
  userId: string;
  userName: string;
  sourceType: XpSourceType;
  refId: string; // unique reference id per activity
  amount: number; // positive or negative (admin adjustment)
  reason: string;
  createdBy: string;
  createdAt?: Timestamp;
}

// 15. My Reading Room
export type RoomDecorationCategory =
  | 'meja'
  | 'kursi'
  | 'rak'
  | 'lampu'
  | 'karpet'
  | 'tanaman'
  | 'lukisan'
  | 'jam'
  | 'jendela'
  | 'tirai'
  | 'ornamen';

export type RoomUnlockSource = 'free' | 'level' | 'quest' | 'badge' | 'admin';

export interface RoomDecorationItem {
  id: string;
  name: string;
  description: string;
  category: RoomDecorationCategory;
  artworkKey: string; // maps to crisp built-in SVG asset
  imageUrl?: string; // optional uploaded custom image
  colorAccent: string;
  unlockSource: RoomUnlockSource;
  unlockLevel?: number;
  unlockRefId?: string;
  isActive: boolean;
  defaultScale: number;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RoomTheme {
  id: string;
  name: string;
  description: string;
  wallColor: string;
  wallAccentColor: string;
  floorColor: string;
  floorTrimColor: string;
  windowGlow: string;
  isDefault: boolean;
  isActive: boolean;
  updatedAt?: Timestamp;
}

export interface PlacedDecoration {
  instanceId: string;
  decorationId: string;
  x: number; // 0..100 %
  y: number; // 0..100 %
  scale: number; // 0.6..1.5
  rotation: number; // -30..30 deg
  zIndex: number;
}

export interface MemberInventoryItem {
  id: string; // `${userId}_${decorationId}`
  userId: string;
  decorationId: string;
  source: RoomUnlockSource;
  sourceLabel: string;
  acquiredAt?: Timestamp;
}

export interface MemberReadingRoom {
  userId: string;
  ownerName: string;
  roomName: string;
  themeId: string;
  isPublic: boolean;
  placements: PlacedDecoration[]; // bounded <= 40 items
  updatedAt?: Timestamp;
}

// System Admin Activity Log
export interface AdminActivityLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  reason?: string;
  createdAt?: Timestamp;
}

/* =====================================================================
 * PHASE 4 TYPES (FITUR 16–18: DAILY REWARDS, ACHIEVEMENT, 3D EXPLORER)
 * ===================================================================== */

// 16. Daily Rewards
export type DailyRewardType = 'xp' | 'badge' | 'decoration' | 'collectible' | 'special';
export type StreakResetPolicy = 'reset_to_1' | 'grace_1_day';

export interface DailyRewardSettings {
  id: string;
  isActive: boolean;
  resetHourWib: number; // 0..23 Asia/Jakarta
  resetTimezone: 'Asia/Jakarta';
  cycleLengthDays: number; // e.g. 7, 14, 30
  streakResetPolicy: StreakResetPolicy;
  updatedAt?: Timestamp;
}

export interface DailyRewardDefinition {
  id: string;
  dayNumber: number; // 1..30
  title: string;
  description: string;
  rewardType: DailyRewardType;
  rewardXp: number;
  rewardBadgeId?: string;
  rewardDecorationId?: string;
  collectibleLabel?: string;
  isSpecial: boolean;
  streakRequired: number;
  scheduledDate?: string;
  isActive: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RewardClaimRecord {
  id: string; // `${userId}_${jakartaDate}`
  userId: string;
  userName: string;
  rewardId: string;
  rewardTitle: string;
  rewardType: DailyRewardType;
  rewardXp: number;
  rewardBadgeId?: string;
  rewardDecorationId?: string;
  collectibleLabel?: string;
  dayNumber: number;
  streakAfterClaim: number;
  jakartaDate: string;
  status: 'claimed' | 'failed';
  errorNote?: string;
  claimedAt?: Timestamp;
}

export interface StreakHistoryEntry {
  date: string;
  dayNumber: number;
  streak: number;
}

export interface MemberRewardStreak {
  userId: string;
  userName: string;
  currentStreak: number;
  longestStreak: number;
  totalClaims: number;
  lastClaimDate: string;
  streakHistory: StreakHistoryEntry[];
  updatedAt?: Timestamp;
}

// 17. Achievement Collection
export type AchievementCategory =
  | 'membaca'
  | 'kuis'
  | 'quest'
  | 'challenge'
  | 'reward'
  | 'eksplorasi'
  | 'komunitas'
  | 'spesial';

export type AchievementRarity = 'umum' | 'langka' | 'epistem' | 'legendaris';

export type AchievementRuleType =
  | 'books_completed'
  | 'pages_read'
  | 'reviews_written'
  | 'favorites_saved'
  | 'quotes_saved'
  | 'challenges_completed'
  | 'quizzes_passed'
  | 'quests_claimed'
  | 'daily_claims'
  | 'daily_streak'
  | 'badges_earned'
  | 'xp_total'
  | 'room_decorated'
  | 'explored_3d'
  | 'distinct_categories';

export interface AchievementDefinition {
  id: string;
  code: string;
  title: string;
  description: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  ruleType: AchievementRuleType;
  targetValue: number;
  rewardXp: number;
  rewardBadgeId?: string;
  rewardDecorationId?: string;
  iconName: BadgeIconName;
  isHidden: boolean;
  isActive: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MemberAchievement {
  id: string; // `${userId}_${achievementId}`
  userId: string;
  userName: string;
  achievementId: string;
  achievementTitle: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  rewardXp: number;
  earnedAt?: Timestamp;
}

// 18. Tatang Lib 3D Explorer (Digital Twin)
export type BuildingRoomCategory =
  | 'ruang_baca'
  | 'referensi'
  | 'diskusi'
  | 'koleksi'
  | 'layanan'
  | 'multimedia'
  | 'opac'
  | 'tangga'
  | 'lift'
  | 'lainnya';

export interface BuildingChangeEntry {
  summary: string;
  actorName: string;
  atIso: string;
}

export interface LibraryBuilding {
  id: string;
  name: string;
  description: string;
  isDemo: boolean;
  status: 'draft' | 'published';
  footprintWidth: number;
  footprintDepth: number;
  floorHeight: number;
  wallColor: string;
  accentColor: string;
  roofStyle: 'flat_skylight' | 'gable_cozy' | 'open_cutaway';
  coverAssetUrl?: string;
  changeHistory?: BuildingChangeEntry[];
  publishedAt?: Timestamp;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface BuildingFloor {
  id: string;
  buildingId: string;
  name: string;
  description: string;
  order: number;
  elevationY: number;
  width: number;
  depth: number;
  floorColor: string;
  isVisible: boolean;
}

export interface BuildingRoom {
  id: string;
  buildingId: string;
  floorId: string;
  name: string;
  description: string;
  category: BuildingRoomCategory;
  x: number;
  z: number;
  width: number;
  depth: number;
  color: string;
  facilities: string[];
  isVisible: boolean;
}

export interface BuildingFacility {
  id: string;
  buildingId: string;
  floorId: string;
  roomId?: string;
  name: string;
  description: string;
  iconKey: string;
  facilityType?: 'meja' | 'kursi' | 'opac' | 'layanan' | 'tangga' | 'lift' | 'komputer' | 'sofa' | 'lainnya';
  x: number;
  z: number;
  rotationY?: number;
  scale?: number;
  color?: string;
  isActive: boolean;
}

export interface LibraryBookshelf {
  id: string;
  buildingId: string;
  floorId: string;
  roomId: string;
  code: string;
  shelfNumber?: string;
  name: string;
  callNumberRange?: string;
  capacity?: number;
  x: number;
  z: number;
  rotationY: number;
  width: number;
  depth: number;
  height: number;
  color: string;
  isVisible: boolean;
}

export interface BookshelfBookLink {
  id: string;
  buildingId: string;
  shelfId: string;
  bookId: string;
  shelfSlot?: string;
  positionIndex?: number;
  addedBy?: string;
  updatedAt?: Timestamp;
}

export interface BuildingAssetItem {
  id: string;
  buildingId: string;
  name: string;
  assetType: 'building' | 'room' | 'shelf' | 'decoration' | 'texture';
  fileUrl: string;
  fileName: string;
  mimeType: string;
  uploadedBy: string;
  createdAt?: Timestamp;
}

export interface Explorer3DUsageLog {
  id: string;
  userId: string;
  eventType: 'visit_3d' | 'select_floor' | 'select_room' | 'select_shelf' | 'find_book';
  targetId?: string;
  activityDate: string;
  createdAt?: Timestamp;
}

/* =====================================================================
 * ADMIN REVISION TYPES: MEDIA, HOME APPEARANCE, & SITE BRANDING
 * ===================================================================== */

export type MediaAssetCategory =
  | 'sampul_buku'
  | 'foto_beranda'
  | 'logo'
  | 'header'
  | 'aset_3d'
  | 'lainnya';

export interface MediaAssetItem {
  id: string;
  name: string;
  category: MediaAssetCategory;
  downloadUrl: string;
  storagePath?: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  altText?: string;
  uploadedBy: string;
  uploadedByName?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface HomeBannerSlide {
  id: string;
  imageUrl: string;
  title: string;
  description: string;
  caption?: string;
  ctaLabel?: string;
  ctaNav?: NavSection;
  order: number;
  isActive: boolean;
}

export interface HomeAppearancePayload {
  heroImageUrl: string;
  heroCaption: string;
  heroEyebrow?: string;
  showCarousel: boolean;
  slides: HomeBannerSlide[];
}

export interface HomeAppearanceSettings {
  id: string; // 'default'
  status: 'draft' | 'published';
  draft: HomeAppearancePayload;
  published: HomeAppearancePayload;
  updatedBy: string;
  updatedAt?: Timestamp;
  publishedAt?: Timestamp;
}

export type LogoPlacementKey = 'sidebar' | 'topbar' | 'login' | 'hero' | 'footer';
export type BrandObjectFit = 'contain' | 'cover';
export type BrandAlign = 'left' | 'center' | 'right';
export type BrandSizePreset = 'sm' | 'md' | 'lg';
export type BrandAspectRatio = 'auto' | 'square' | 'wide';

export interface LogoPlacementConfig {
  enabled: boolean;
  showLogo: boolean;
  showHeaderImage: boolean;
  showBrandText: boolean;
  align: BrandAlign;
  size: BrandSizePreset;
  aspectRatio: BrandAspectRatio;
  objectFit: BrandObjectFit;
}

export interface SiteBrandingPayload {
  logoUrl: string;
  logoAlt: string;
  brandName: string;
  brandTagline: string;
  headerImageUrl: string;
  headerImageAlt: string;
  headerOverlayText?: string;
  placements: Record<LogoPlacementKey, LogoPlacementConfig>;
}

export interface SiteBrandingSettings {
  id: string; // 'default'
  status: 'draft' | 'published';
  draft: SiteBrandingPayload;
  published: SiteBrandingPayload;
  updatedBy: string;
  updatedAt?: Timestamp;
  publishedAt?: Timestamp;
}



