import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BellRing,
  BookOpen,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  Image as ImageIcon,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { auth } from '../firebase';
import { COVER_PRESETS } from '../seedBooks';
import type {
  AccountStatus,
  AchievementDefinition,
  AdminActivityLog,
  AdminTab,
  BadgeDefinition,
  Book,
  BookOfTheWeek,
  BookRecommendation,
  BookReservation,
  BookReview,
  BookshelfBookLink,
  BuildingAssetItem,
  BuildingFacility,
  BuildingFloor,
  BuildingRoom,
  CategoryConfig,
  ChallengeParticipant,
  DailyQuote,
  DailyRewardDefinition,
  DailyRewardSettings,
  FavoriteItem,
  HomeAppearancePayload,
  HomeAppearanceSettings,
  LevelConfig,
  LibraryBookshelf,
  LibraryBuilding,
  LibraryNotification,
  LiteracyQuiz,
  Loan,
  MediaAssetCategory,
  MediaAssetItem,
  MemberAchievement,
  MemberReadingRoom,
  QuestParticipant,
  QuizAnswerEntry,
  QuizAttempt,
  ReadingChallenge,
  ReadingListEntry,
  ReadingLog,
  ReadingQuest,
  RecommendationEvent,
  RecommendationGroupType,
  ReportStatus,
  ReservationStatus,
  ReviewModerationStatus,
  ReviewReport,
  RewardClaimRecord,
  RoomDecorationItem,
  RoomTheme,
  SearchAnalytic,
  SearchSettings,
  ShelfConfig,
  SiteBrandingPayload,
  SiteBrandingSettings,
  UserBadge,
  UserProfile,
  UserRole,
  XpRuleConfig,
  XpTransaction,
} from '../types';
import { isUserAdmin } from '../utils/auth';
import {
  formatTanggalId,
  formatUkuranFile,
  hitungDetailTenggat,
  toMillis,
} from '../utils/formatters';
import {
  AdminFavoritesTab,
  AdminReadingStatsTab,
  AdminReservationsTab,
  AdminReviewsTab,
  AdminSearchMetaTab,
} from './AdminPhaseOnePanels';
import {
  AdminBadgesTab,
  AdminBookOfWeekTab,
  AdminChallengesTab,
  AdminQuotesTab,
  AdminRecommendationsTab,
} from './AdminPhaseTwoPanels';
import {
  AdminLevelXpTab,
  AdminQuestsTab,
  AdminQuizzesTab,
  AdminRoomDecorationsTab,
  AdminShelfAndSystemPanel,
} from './AdminPhaseThreePanels';
import {
  Admin3DExplorerTab,
  AdminAchievementsTab,
  AdminDailyRewardsTab,
} from './AdminPhaseFourPanels';
import {
  AdminHomeAppearanceTab,
  AdminMediaLibraryTab,
  AdminSiteBrandingTab,
} from './AdminVisualMediaPanels';
import { validateImageFile } from '../utils/mediaStorage';

interface AdminDashboardProps {
  firebaseUser: User | null;
  profile: UserProfile | null;
  serverVerifiedAdmin: boolean;
  books: Book[];
  loans: Loan[];
  members: UserProfile[];
  notifications: LibraryNotification[];
  favorites: FavoriteItem[];
  reservations: BookReservation[];
  reviews: BookReview[];
  reviewReports: ReviewReport[];
  categories: CategoryConfig[];
  searchSettings: SearchSettings;
  searchAnalytics: SearchAnalytic[];
  readingList: ReadingListEntry[];
  readingLogs: ReadingLog[];
  // Phase 2 data
  recommendations: BookRecommendation[];
  recEvents: RecommendationEvent[];
  challenges: ReadingChallenge[];
  challengeParticipants: ChallengeParticipant[];
  badges: BadgeDefinition[];
  userBadges: UserBadge[];
  quotes: DailyQuote[];
  bookOfWeeks: BookOfTheWeek[];
  // Phase 3 data & controlled sidebar tab
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  quizzes: LiteracyQuiz[];
  quizAttempts: QuizAttempt[];
  quests: ReadingQuest[];
  questParticipants: QuestParticipant[];
  levels: LevelConfig[];
  xpRules: XpRuleConfig[];
  xpTransactions: XpTransaction[];
  roomDecorations: RoomDecorationItem[];
  roomThemes: RoomTheme[];
  memberRooms: MemberReadingRoom[];
  shelfConfig: ShelfConfig;
  activityLogs: AdminActivityLog[];
  onCreateBook: (book: Omit<Book, 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateBook: (book: Book, updates: Partial<Book>) => Promise<void>;
  onUpdateBookCopies: (book: Book, delta: number) => Promise<void>;
  onDeleteBook: (book: Book) => Promise<void>;
  onSimulateOverdue: (loan: Loan) => Promise<void>;
  onSendManualReminder: (loan: Loan) => Promise<void>;
  onAdminReturnLoan: (loan: Loan) => Promise<void>;
  onUpdateMemberStatus: (member: UserProfile, status: AccountStatus) => Promise<void>;
  onUpdateMemberRole: (member: UserProfile, role: UserRole) => Promise<void>;
  onUpdateReservation: (
    reservation: BookReservation,
    updates: {
      status: ReservationStatus;
      queuePosition?: number;
      pickupDeadline?: string;
      adminNote?: string;
    }
  ) => Promise<void>;
  onModerateReview: (
    review: BookReview,
    status: ReviewModerationStatus,
    note?: string
  ) => Promise<void>;
  onDeleteReview: (review: BookReview) => Promise<void>;
  onResolveReport: (report: ReviewReport, status: ReportStatus, note?: string) => Promise<void>;
  onSaveCategory: (cat: {
    id?: string;
    name: string;
    subcategories: string[];
    description: string;
  }) => Promise<void>;
  onDeleteCategory: (catId: string) => Promise<void>;
  onSaveSearchSettings: (settings: {
    languages: string[];
    collectionTypes: string[];
  }) => Promise<void>;
  // Phase 2 handlers
  onSaveRecommendation: (data: {
    id?: string;
    bookId: string;
    groupTitle: string;
    groupType: RecommendationGroupType;
    reason: string;
    startDate: string;
    endDate: string;
    sortOrder: number;
    isActive: boolean;
  }) => Promise<void>;
  onDeleteRecommendation: (id: string) => Promise<void>;
  onToggleRecommendation: (rec: BookRecommendation) => Promise<void>;
  onSaveChallenge: (
    data: Omit<ReadingChallenge, 'createdBy' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onDeleteChallenge: (id: string) => Promise<void>;
  onToggleArchiveChallenge: (c: ReadingChallenge) => Promise<void>;
  onToggleActiveChallenge: (c: ReadingChallenge) => Promise<void>;
  onSeedDefaultChallenges: () => Promise<void>;
  onSaveBadge: (
    data: Omit<BadgeDefinition, 'createdBy' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onDeleteBadge: (id: string) => Promise<void>;
  onToggleBadge: (b: BadgeDefinition) => Promise<void>;
  onSeedDefaultBadges: () => Promise<void>;
  onSaveQuote: (data: {
    id?: string;
    text: string;
    author: string;
    sourceBookTitle?: string;
    sourceBookId?: string;
    sourceRef?: string;
    imageUrl?: string;
    category: string;
    scheduledDate?: string;
    isActive: boolean;
    isFeatured: boolean;
  }) => Promise<void>;
  onDeleteQuote: (id: string) => Promise<void>;
  onToggleQuote: (q: DailyQuote) => Promise<void>;
  onSeedDefaultQuotes: () => Promise<void>;
  onSaveBookOfWeek: (data: {
    id?: string;
    bookId: string;
    weekStartDate: string;
    weekEndDate: string;
    headline: string;
    curatorNote: string;
    highlightPoints: string[];
    isActive: boolean;
  }) => Promise<void>;
  onDeleteBookOfWeek: (id: string) => Promise<void>;
  onToggleBookOfWeek: (item: BookOfTheWeek) => Promise<void>;
  onSeedDefaultBookOfWeek: () => Promise<void>;
  // Phase 3 handlers
  onSaveQuiz: (
    quiz: Omit<LiteracyQuiz, 'createdBy' | 'createdAt' | 'updatedAt'>,
    answers: QuizAnswerEntry[]
  ) => Promise<void>;
  onDeleteQuiz: (id: string) => Promise<void>;
  onToggleQuiz: (quiz: LiteracyQuiz) => Promise<void>;
  onSeedDefaultQuizzes: () => Promise<void>;
  onSaveQuest: (q: Omit<ReadingQuest, 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteQuest: (id: string) => Promise<void>;
  onToggleQuest: (q: ReadingQuest) => Promise<void>;
  onSeedDefaultQuests: () => Promise<void>;
  onSaveLevel: (lvl: Omit<LevelConfig, 'updatedAt'>) => Promise<void>;
  onSaveXpRule: (rule: Omit<XpRuleConfig, 'updatedAt'>) => Promise<void>;
  onAdjustMemberXp: (userId: string, userName: string, amount: number, reason: string) => Promise<void>;
  onSaveDecoration: (item: Omit<RoomDecorationItem, 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteDecoration: (id: string) => Promise<void>;
  onToggleDecoration: (item: RoomDecorationItem) => Promise<void>;
  onSaveTheme: (theme: Omit<RoomTheme, 'updatedAt'>) => Promise<void>;
  onSaveShelfConfig: (cfg: Omit<ShelfConfig, 'updatedAt'>) => Promise<void>;
  // Phase 4 data & handlers
  dailyRewardSettings: DailyRewardSettings;
  dailyRewards: DailyRewardDefinition[];
  rewardClaims: RewardClaimRecord[];
  achievements: AchievementDefinition[];
  memberAchievements: MemberAchievement[];
  building3D: LibraryBuilding;
  buildingFloors: BuildingFloor[];
  buildingRooms: BuildingRoom[];
  buildingFacilities: BuildingFacility[];
  buildingShelves: LibraryBookshelf[];
  buildingShelfLinks: BookshelfBookLink[];
  buildingAssets: BuildingAssetItem[];
  onSaveDailyRewardSettings: (cfg: Omit<DailyRewardSettings, 'updatedAt'>) => Promise<void>;
  onSaveDailyReward: (item: Omit<DailyRewardDefinition, 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteDailyReward: (id: string) => Promise<void>;
  onSeedDailyRewards: () => Promise<void>;
  onSaveAchievement: (item: Omit<AchievementDefinition, 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteAchievement: (id: string) => Promise<void>;
  onSeedAchievements: () => Promise<void>;
  onSaveBuilding: (b: Omit<LibraryBuilding, 'updatedAt' | 'publishedAt'>) => Promise<void>;
  onPublishBuilding: () => Promise<void>;
  onSaveFloor: (f: BuildingFloor) => Promise<void>;
  onDeleteFloor: (id: string) => Promise<void>;
  onSaveRoom: (r: BuildingRoom) => Promise<void>;
  onDeleteRoom: (id: string) => Promise<void>;
  onSaveShelf: (s: LibraryBookshelf) => Promise<void>;
  onDeleteShelf: (id: string) => Promise<void>;
  onLinkShelfBook: (shelfId: string, bookId: string) => Promise<void>;
  onUnlinkShelfBook: (linkId: string) => Promise<void>;
  onMoveShelfBook: (link: BookshelfBookLink, targetShelfId: string) => Promise<void>;
  onSaveFacility: (f: BuildingFacility) => Promise<void>;
  onDeleteFacility: (id: string) => Promise<void>;
  onSaveAsset: (a: Omit<BuildingAssetItem, 'uploadedBy' | 'createdAt'>) => Promise<void>;
  onDeleteAsset: (id: string) => Promise<void>;
  onSeedDemoBuilding: () => Promise<void>;
  // Admin Revision: Visual, Branding, & Media Library
  mediaAssets: MediaAssetItem[];
  homeAppearance: HomeAppearanceSettings;
  siteBranding: SiteBrandingSettings;
  onUploadMedia: (file: File, category: MediaAssetCategory, name?: string) => Promise<MediaAssetItem>;
  onReplaceMediaFile: (asset: MediaAssetItem, file: File) => Promise<void>;
  onDeleteMedia: (asset: MediaAssetItem) => Promise<void>;
  onSaveHomeDraft: (draft: HomeAppearancePayload) => Promise<void>;
  onPublishHome: (payload: HomeAppearancePayload) => Promise<void>;
  onSaveBrandingDraft: (draft: SiteBrandingPayload) => Promise<void>;
  onPublishBranding: (payload: SiteBrandingPayload) => Promise<void>;
  onOpenMemberProfile: () => void;
  onGoToAdminLogin: () => void;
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
  firebaseUser,
  profile,
  serverVerifiedAdmin,
  books,
  loans,
  members,
  notifications,
  favorites,
  reservations,
  reviews,
  reviewReports,
  categories,
  searchSettings,
  searchAnalytics,
  readingList,
  readingLogs,
  recommendations,
  recEvents,
  challenges,
  challengeParticipants,
  badges,
  userBadges,
  quotes,
  bookOfWeeks,
  activeTab,
  onTabChange,
  quizzes,
  quizAttempts,
  quests,
  questParticipants,
  levels,
  xpRules,
  xpTransactions,
  roomDecorations,
  roomThemes,
  memberRooms,
  shelfConfig,
  activityLogs,
  onCreateBook,
  onUpdateBook,
  onUpdateBookCopies,
  onDeleteBook,
  onSimulateOverdue,
  onSendManualReminder,
  onAdminReturnLoan,
  onUpdateMemberStatus,
  onUpdateMemberRole,
  onUpdateReservation,
  onModerateReview,
  onDeleteReview,
  onResolveReport,
  onSaveCategory,
  onDeleteCategory,
  onSaveSearchSettings,
  onSaveRecommendation,
  onDeleteRecommendation,
  onToggleRecommendation,
  onSaveChallenge,
  onDeleteChallenge,
  onToggleArchiveChallenge,
  onToggleActiveChallenge,
  onSeedDefaultChallenges,
  onSaveBadge,
  onDeleteBadge,
  onToggleBadge,
  onSeedDefaultBadges,
  onSaveQuote,
  onDeleteQuote,
  onToggleQuote,
  onSeedDefaultQuotes,
  onSaveBookOfWeek,
  onDeleteBookOfWeek,
  onToggleBookOfWeek,
  onSeedDefaultBookOfWeek,
  onSaveQuiz,
  onDeleteQuiz,
  onToggleQuiz,
  onSeedDefaultQuizzes,
  onSaveQuest,
  onDeleteQuest,
  onToggleQuest,
  onSeedDefaultQuests,
  onSaveLevel,
  onSaveXpRule,
  onAdjustMemberXp,
  onSaveDecoration,
  onDeleteDecoration,
  onToggleDecoration,
  onSaveTheme,
  onSaveShelfConfig,
  dailyRewardSettings,
  dailyRewards,
  rewardClaims,
  achievements,
  memberAchievements,
  building3D,
  buildingFloors,
  buildingRooms,
  buildingFacilities,
  buildingShelves,
  buildingShelfLinks,
  buildingAssets,
  onSaveDailyRewardSettings,
  onSaveDailyReward,
  onDeleteDailyReward,
  onSeedDailyRewards,
  onSaveAchievement,
  onDeleteAchievement,
  onSeedAchievements,
  onSaveBuilding,
  onPublishBuilding,
  onSaveFloor,
  onDeleteFloor,
  onSaveRoom,
  onDeleteRoom,
  onSaveShelf,
  onDeleteShelf,
  onLinkShelfBook,
  onUnlinkShelfBook,
  onMoveShelfBook,
  onSaveFacility,
  onDeleteFacility,
  onSaveAsset,
  onDeleteAsset,
  onSeedDemoBuilding,
  mediaAssets,
  homeAppearance,
  siteBranding,
  onUploadMedia,
  onReplaceMediaFile,
  onDeleteMedia,
  onSaveHomeDraft,
  onPublishHome,
  onSaveBrandingDraft,
  onPublishBranding,
  onOpenMemberProfile,
  onGoToAdminLogin,
}: AdminDashboardProps) {
  const setActiveTab = onTabChange;
  const [serverCheck, setServerCheck] = useState<{
    checked: boolean;
    authorized: boolean;
    adminSdkConfigured: boolean;
  }>({ checked: false, authorized: false, adminSdkConfigured: false });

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

  // Edit Book Modal State
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAuthor, setEditAuthor] = useState('');
  const [editCategory, setEditCategory] = useState(CATEGORIES[0]);
  const [editSubcategory, setEditSubcategory] = useState('');
  const [editIsbn, setEditIsbn] = useState('');
  const [editPublisher, setEditPublisher] = useState('');
  const [editLanguage, setEditLanguage] = useState('');
  const [editCollectionType, setEditCollectionType] = useState('');
  const [editClassification, setEditClassification] = useState('');
  const [editCallNumber, setEditCallNumber] = useState('');
  const [editSubjects, setEditSubjects] = useState('');
  const [editKeywords, setEditKeywords] = useState('');
  const [editYear, setEditYear] = useState(2026);
  const [editTotalCopies, setEditTotalCopies] = useState(1);
  const [editSynopsis, setEditSynopsis] = useState('');
  const [editCoverUrl, setEditCoverUrl] = useState(COVER_PRESETS[0].url);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [coverUploading, setCoverUploading] = useState<'new' | 'edit' | 'quick' | null>(null);
  const [quickCoverBook, setQuickCoverBook] = useState<Book | null>(null);
  const [quickCoverUrl, setQuickCoverUrl] = useState('');
  const [quickCoverError, setQuickCoverError] = useState<string | null>(null);

  const categoryChoices = useMemo(
    () => (categories.length > 0 ? categories.map((c) => c.name) : CATEGORIES),
    [categories]
  );

  const pendingReservationCount = useMemo(
    () => reservations.filter((r) => r.status === 'pending').length,
    [reservations]
  );

  const openReportCount = useMemo(
    () => reviewReports.filter((r) => r.status === 'open').length,
    [reviewReports]
  );

  // Delete confirmation (in-app, no window.confirm)
  const [deleteTarget, setDeleteTarget] = useState<Book | null>(null);

  // Table Filters
  const [bookSearch, setBookSearch] = useState('');
  const [loanFilter, setLoanFilter] = useState<'all' | 'overdue' | 'active'>('all');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberRoleFilter, setMemberRoleFilter] = useState<'all' | 'member' | 'admin'>('all');
  const [memberFeedback, setMemberFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const isAdmin = isUserAdmin(firebaseUser, profile, serverVerifiedAdmin);

  useEffect(() => {
    if (!firebaseUser || !isAdmin) return;
    let cancelled = false;
    async function verifyServerAdmin() {
      try {
        const token = await firebaseUser!.getIdToken();
        const res = await fetch('/api/admin/verify', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          if (!cancelled) {
            setServerCheck({ checked: true, authorized: false, adminSdkConfigured: false });
          }
          return;
        }
        const json = (await res.json()) as {
          authorized?: boolean;
          adminSdkConfigured?: boolean;
        };
        if (!cancelled) {
          setServerCheck({
            checked: true,
            authorized: Boolean(json.authorized),
            adminSdkConfigured: Boolean(json.adminSdkConfigured),
          });
        }
      } catch {
        if (!cancelled) {
          setServerCheck({ checked: true, authorized: false, adminSdkConfigured: false });
        }
      }
    }
    verifyServerAdmin();
    return () => {
      cancelled = true;
    };
  }, [firebaseUser, isAdmin]);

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

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return members.filter((m) => {
      if (memberRoleFilter !== 'all' && m.role !== memberRoleFilter) return false;
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.institution || '').toLowerCase().includes(q)
      );
    });
  }, [members, memberSearch, memberRoleFilter]);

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
        (l) =>
          l.status !== 'returned' &&
          (l.status === 'overdue' || hitungDetailTenggat(l.dueAt).isOverdue)
      ).length,
    [loans]
  );

  const activeLoanCount = useMemo(
    () => loans.filter((l) => l.status !== 'returned').length,
    [loans]
  );

  const returnedLoanCount = useMemo(
    () => loans.filter((l) => l.status === 'returned').length,
    [loans]
  );

  const totalCatalogCopies = useMemo(
    () => books.reduce((sum, b) => sum + b.totalCopies, 0),
    [books]
  );

  const availableCopies = useMemo(
    () => books.reduce((sum, b) => sum + b.availableCopies, 0),
    [books]
  );

  const activeMemberCount = useMemo(
    () => members.filter((m) => m.status !== 'suspended').length,
    [members]
  );

  const suspendedMemberCount = useMemo(
    () => members.filter((m) => m.status === 'suspended').length,
    [members]
  );

  const loanCountByUser = useMemo(() => {
    const map = new Map<string, { active: number; total: number }>();
    loans.forEach((l) => {
      const prev = map.get(l.userId) || { active: 0, total: 0 };
      map.set(l.userId, {
        active: prev.active + (l.status !== 'returned' ? 1 : 0),
        total: prev.total + 1,
      });
    });
    return map;
  }, [loans]);

  const activityFeed = useMemo(() => {
    const items: { id: string; timeMs: number; kind: string; text: string; meta: string }[] = [];

    loans.forEach((l) => {
      items.push({
        id: `loan_${l.id}`,
        timeMs: toMillis(l.borrowedAt),
        kind: l.status === 'returned' ? 'Pengembalian' : l.status === 'overdue' ? 'Terlambat' : 'Peminjaman',
        text: `${l.userName} meminjam "${l.bookTitle}"`,
        meta: l.userEmail,
      });
      if (l.returnedAt) {
        items.push({
          id: `ret_${l.id}`,
          timeMs: toMillis(l.returnedAt),
          kind: 'Pengembalian',
          text: `${l.userName} mengembalikan "${l.bookTitle}"`,
          meta: l.userEmail,
        });
      }
    });

    notifications.forEach((n) => {
      items.push({
        id: `notif_${n.id}`,
        timeMs: toMillis(n.createdAt),
        kind: 'Notifikasi',
        text: n.title,
        meta: n.userEmail,
      });
    });

    members.forEach((m) => {
      items.push({
        id: `member_${m.uid}`,
        timeMs: toMillis(m.createdAt),
        kind: 'Anggota Baru',
        text: `${m.displayName} bergabung sebagai ${m.role === 'admin' ? 'Admin' : 'Anggota'}`,
        meta: m.email,
      });
    });

    return items
      .filter((item) => item.timeMs > 0)
      .sort((a, b) => b.timeMs - a.timeMs)
      .slice(0, 15);
  }, [loans, notifications, members]);

  if (!isAdmin) {
    return (
      <section className="max-w-2xl mx-auto bg-white border border-[#DCE7EE] rounded-xl p-10 text-center space-y-5">
        <Lock className="w-8 h-8 text-[#0284C7] mx-auto" />
        <div className="space-y-2">
          <h2 className="text-2xl font-semibold text-[#0F2740]">Akses Khusus Administrator</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Halaman manajemen koleksi, unggah PDF, akun anggota, dan statistik aktivitas Tatang Lib hanya dapat diakses oleh administrator yang telah terverifikasi.
          </p>
        </div>
        {!firebaseUser && (
          <button
            type="button"
            onClick={onGoToAdminLogin}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F2740] rounded-lg hover:bg-[#193A5C] transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            Masuk Portal Admin
          </button>
        )}
      </section>
    );
  }

  const openEditBook = (book: Book) => {
    setEditingBook(book);
    setEditTitle(book.title);
    setEditAuthor(book.author);
    setEditCategory(book.category);
    setEditSubcategory(book.subcategory || '');
    setEditIsbn(book.isbn);
    setEditPublisher(book.publisher || '');
    setEditLanguage(book.language || '');
    setEditCollectionType(book.collectionType || '');
    setEditClassification(book.classification || '');
    setEditCallNumber(book.callNumber || '');
    setEditSubjects((book.subjects || []).join(', '));
    setEditKeywords((book.keywords || []).join(', '));
    setEditYear(book.year);
    setEditTotalCopies(book.totalCopies);
    setEditSynopsis(book.synopsis);
    setEditCoverUrl(book.coverUrl);
    setEditError(null);
  };

  const handleSaveEditBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBook) return;
    if (!editTitle.trim() || !editAuthor.trim() || !editSynopsis.trim()) {
      setEditError('Judul, penulis, dan sinopsis wajib diisi.');
      return;
    }

    const borrowedOut = Math.max(0, editingBook.totalCopies - editingBook.availableCopies);
    const nextTotal = Math.max(1, Number(editTotalCopies) || 1);
    const nextAvailable = Math.max(0, Math.min(nextTotal, nextTotal - borrowedOut));

    const parsedSubjects = editSubjects
      .split(',')
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 10);
    const parsedKeywords = editKeywords
      .split(',')
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 12);

    setSavingEdit(true);
    setEditError(null);
    try {
      await onUpdateBook(editingBook, {
        title: editTitle.trim().slice(0, 200),
        author: editAuthor.trim().slice(0, 120),
        category: editCategory,
        subcategory: editSubcategory.trim().slice(0, 80),
        isbn: editIsbn.trim().slice(0, 40) || editingBook.isbn,
        publisher: editPublisher.trim().slice(0, 140),
        language: editLanguage.trim().slice(0, 60),
        collectionType: editCollectionType.trim().slice(0, 60),
        classification: editClassification.trim().slice(0, 60),
        callNumber: editCallNumber.trim().slice(0, 60),
        subjects: parsedSubjects,
        keywords: parsedKeywords,
        year: Math.min(2100, Math.max(1400, Number(editYear) || editingBook.year)),
        totalCopies: nextTotal,
        availableCopies: nextAvailable,
        synopsis: editSynopsis.trim().slice(0, 1500),
        coverUrl: editCoverUrl,
      });
      setEditingBook(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal memperbarui data buku.');
    } finally {
      setSavingEdit(false);
    }
  };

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
        uploadedBy: profile?.uid || firebaseUser!.uid,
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
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#CBE0EE] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Konsol Kurator &amp; Sirkulasi · Tatang Lib
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
            Dashboard Admin Perpustakaan
          </h2>
          <p className="text-sm text-slate-600">
            Kelola koleksi digital PDF, akun anggota, pemantauan keterlambatan, dan aktivitas perpustakaan.
          </p>
          {serverCheck.checked && (
            <p className="text-xs text-slate-500 flex items-center gap-1.5 pt-1">
              <ShieldCheck
                className={`w-3.5 h-3.5 ${
                  serverCheck.authorized ? 'text-emerald-700' : 'text-[#0284C7]'
                }`}
              />
              {serverCheck.authorized
                ? 'Sesi admin terverifikasi di server'
                : 'Verifikasi server menggunakan aturan keamanan Firestore'}
            </p>
          )}
        </div>

        {/* Tabular Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 bg-white border border-[#DCE7EE] rounded-xl px-5 py-3.5 shrink-0">
          <div>
            <p className="text-xs text-slate-500">Koleksi</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-[#0F2740]">
              {books.length}
            </p>
          </div>
          <div className="sm:border-l border-[#DCE7EE] sm:pl-4">
            <p className="text-xs text-slate-500">Anggota</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-[#0F2740]">
              {members.length}
            </p>
          </div>
          <div className="sm:border-l border-[#DCE7EE] sm:pl-4">
            <p className="text-xs text-slate-500">Dipinjam</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-[#0369A1]">
              {activeLoanCount}
            </p>
          </div>
          <div className="sm:border-l border-[#DCE7EE] sm:pl-4">
            <p className="text-xs text-slate-500">Terlambat</p>
            <p
              className={`text-xl font-semibold font-mono tabular-nums ${
                overdueCount > 0 ? 'text-[#B91C1C]' : 'text-[#0F2740]'
              }`}
            >
              {overdueCount}
            </p>
          </div>
        </div>
      </div>

      {/* Active Section Indicator (Controlled by shared left Admin Sidebar) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#EFF7FC] border border-[#CBE0EE] rounded-xl text-xs text-slate-600">
        <span>
          Modul aktif: <strong className="text-[#0F2740] uppercase font-mono">{activeTab}</strong>
        </span>
        <span className="hidden sm:inline">Gunakan sidebar kiri untuk berpindah modul pengelolaan admin.</span>
      </div>

      {/* TAB 0: RINGKASAN & AKTIVITAS */}
      {activeTab === 'aktivitas' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Total Salinan Digital</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
                {availableCopies} / {totalCatalogCopies}
              </p>
              <p className="text-[11px] text-slate-500">Tersedia untuk dipinjam</p>
            </div>
            <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Anggota Aktif</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
                {activeMemberCount}
              </p>
              <p className="text-[11px] text-slate-500">
                {suspendedMemberCount} ditangguhkan
              </p>
            </div>
            <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Total Pengembalian</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
                {returnedLoanCount}
              </p>
              <p className="text-[11px] text-slate-500">Sirkulasi selesai</p>
            </div>
            <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Notifikasi Terkirim</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740]">
                {notifications.length}
              </p>
              <p className="text-[11px] text-slate-500">Otomatis &amp; pengingat admin</p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-[#EFF7FC]/70 border border-[#CBE0EE] rounded-xl p-3.5">
              <p className="text-[11px] text-slate-600">Reservasi</p>
              <p className="text-lg font-bold font-mono text-[#0F2740]">{reservations.length}</p>
            </div>
            <div className="bg-[#FAF6EE]/80 border border-[#E6DEC8] rounded-xl p-3.5">
              <p className="text-[11px] text-slate-600">Ulasan Buku</p>
              <p className="text-lg font-bold font-mono text-[#0F2740]">{reviews.length}</p>
            </div>
            <div className="bg-[#EFF7FC]/70 border border-[#CBE0EE] rounded-xl p-3.5">
              <p className="text-[11px] text-slate-600">Challenge Aktif</p>
              <p className="text-lg font-bold font-mono text-[#0369A1]">
                {challenges.filter((c) => c.isActive && !c.isArchived).length}
              </p>
            </div>
            <div className="bg-[#FAF6EE]/80 border border-[#E6DEC8] rounded-xl p-3.5">
              <p className="text-[11px] text-slate-600">Quest Aktif</p>
              <p className="text-lg font-bold font-mono text-[#0369A1]">
                {quests.filter((q) => q.isActive && !q.isArchived).length}
              </p>
            </div>
            <div className="bg-[#EFF7FC]/70 border border-[#CBE0EE] rounded-xl p-3.5">
              <p className="text-[11px] text-slate-600">Klaim Daily Reward</p>
              <p className="text-lg font-bold font-mono text-emerald-700">
                {rewardClaims.filter((c) => c.status === 'claimed').length}
              </p>
            </div>
            <div className="bg-[#FAF6EE]/80 border border-[#E6DEC8] rounded-xl p-3.5">
              <p className="text-[11px] text-slate-600">Achievement / 3D</p>
              <p className="text-lg font-bold font-mono text-[#B91C1C]">
                {memberAchievements.length} / {buildingShelfLinks.length}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#DCE7EE] bg-[#EFF7FC]/60 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#0284C7]" />
                <h3 className="text-base font-semibold text-[#0F2740]">
                  Aktivitas Perpustakaan Terbaru
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {activityFeed.length} peristiwa
              </span>
            </div>

            {activityFeed.length === 0 ? (
              <div className="p-10 text-center space-y-1.5">
                <BookOpen className="w-6 h-6 text-[#7DD3FC] mx-auto" />
                <p className="text-sm font-medium text-[#0F2740]">Belum ada aktivitas tercatat</p>
                <p className="text-xs text-slate-500">
                  Aktivitas peminjaman, pengembalian, registrasi anggota, dan notifikasi akan tampil di sini.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#EBF2F7]">
                {activityFeed.map((item) => (
                  <li
                    key={item.id}
                    className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm hover:bg-[#EFF7FC]/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-[#0F2740] font-medium truncate">{item.text}</p>
                      <p className="text-xs text-slate-500">
                        {item.kind} · {item.meta}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                      {formatTanggalId(item.timeMs, true)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: UPLOAD PDF */}
      {activeTab === 'upload' && (
        <form
          onSubmit={handleUploadSubmit}
          className="bg-white border border-[#DCE7EE] rounded-xl p-6 lg:p-8 space-y-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-[#0F2740]">
                  Berkas Dokumen PDF
                </label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#93C5E8] hover:border-[#0284C7] rounded-xl p-6 text-center cursor-pointer bg-[#EFF7FC]/70 transition-colors">
                  <Upload className="w-7 h-7 text-[#0284C7] mb-2" />
                  {pdfFile ? (
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-[#0F2740] break-all">
                        {pdfFile.name}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-slate-500">
                        {formatUkuranFile(pdfFile.size)} · Klik untuk mengganti file
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-[#0F2740]">
                        Pilih file PDF dari komputer Anda
                      </p>
                      <p className="text-xs text-slate-500">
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
                <label className="block text-sm font-semibold text-[#0F2740]">
                  Sampul Buku (Unggah Sendiri atau Pilih Preset)
                </label>
                <div className="flex items-start gap-3 p-3 rounded-xl border border-[#DCE7EE] bg-[#FAF6EE]/60">
                  <div className="w-16 h-22 rounded-lg overflow-hidden border border-[#CBE0EE] bg-white shrink-0 flex items-center justify-center">
                    {coverUrl ? (
                      <img src={coverUrl} alt="Preview sampul" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-slate-300" />
                    )}
                  </div>
                  <div className="space-y-1.5 text-xs flex-1">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0284C7] text-white font-semibold cursor-pointer hover:bg-[#0369A1]">
                      <Upload className="w-3.5 h-3.5" />
                      {coverUploading === 'new' ? 'Mengunggah...' : 'Unggah Sampul Sendiri'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const err = validateImageFile(file);
                          if (err) {
                            setUploadStatus({ type: 'err', text: err });
                            return;
                          }
                          setCoverUploading('new');
                          try {
                            const item = await onUploadMedia(file, 'sampul_buku', title || file.name);
                            setCoverUrl(item.downloadUrl);
                            setUploadStatus({ type: 'ok', text: 'Sampul buku berhasil diunggah ke Firebase Storage.' });
                          } catch (err2) {
                            setUploadStatus({ type: 'err', text: err2 instanceof Error ? err2.message : 'Gagal mengunggah sampul.' });
                          } finally {
                            setCoverUploading(null);
                          }
                        }}
                      />
                    </label>
                    <p className="text-[11px] text-slate-500">PNG/JPG/WebP/GIF · Maks 5 MB</p>
                    {coverUrl && (
                      <button
                        type="button"
                        onClick={() => setCoverUrl('')}
                        className="text-[#B91C1C] font-semibold hover:underline"
                      >
                        Hapus sampul terpilih
                      </button>
                    )}
                  </div>
                </div>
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
                            ? 'border-[#0284C7] bg-[#EFF7FC] ring-1 ring-[#0284C7]'
                            : 'border-[#DCE7EE] hover:border-[#93C5E8]'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-10 h-14 object-cover rounded border border-[#DCE7EE] shrink-0"
                        />
                        <span className="text-xs font-medium text-[#0F2740] leading-snug">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="book-title" className="block text-xs font-medium text-[#0F2740]">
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
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="book-author" className="block text-xs font-medium text-[#0F2740]">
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
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="book-cat" className="block text-xs font-medium text-[#0F2740]">
                    Kategori Koleksi
                  </label>
                  <select
                    id="book-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
                  >
                    {categoryChoices.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="book-isbn" className="block text-xs font-medium text-[#0F2740]">
                    ISBN
                  </label>
                  <input
                    id="book-isbn"
                    type="text"
                    maxLength={40}
                    value={isbn}
                    onChange={(e) => setIsbn(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="book-year" className="block text-xs font-medium text-[#0F2740]">
                      Tahun
                    </label>
                    <input
                      id="book-year"
                      type="number"
                      min={1900}
                      max={2100}
                      value={year}
                      onChange={(e) => setYear(Number(e.target.value))}
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="book-copies" className="block text-xs font-medium text-[#0F2740]">
                      Salinan
                    </label>
                    <input
                      id="book-copies"
                      type="number"
                      min={1}
                      max={500}
                      value={totalCopies}
                      onChange={(e) => setTotalCopies(Number(e.target.value))}
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="book-synopsis" className="block text-xs font-medium text-[#0F2740]">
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
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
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
                    <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" />
                  )}
                  <span>{uploadStatus.text}</span>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#0369A1] text-white rounded-lg hover:bg-[#075985] disabled:opacity-50 transition-colors whitespace-nowrap"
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
        <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#DCE7EE] bg-[#EFF7FC]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative max-w-sm w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                placeholder="Cari judul, penulis, atau kategori..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
              />
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              Menampilkan {filteredBooks.length} buku
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE7EE] bg-[#F5FAFD] text-xs font-medium text-[#0F2740]">
                  <th className="py-3 px-4">Judul &amp; Penulis</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Berkas PDF</th>
                  <th className="py-3 px-4 text-right">Halaman</th>
                  <th className="py-3 px-4 text-right">Tersedia / Total</th>
                  <th className="py-3 px-4 text-right">Kelola</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF2F7] text-sm">
                {filteredBooks.map((book) => (
                  <tr key={book.id} className="hover:bg-[#EFF7FC]/50 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#0F2740]">{book.title}</p>
                      <p className="text-xs text-slate-500">{book.author}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{book.category}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 text-xs font-mono text-slate-600">
                        <FileText className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                        <span className="truncate max-w-[160px]">{book.pdfFileName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {book.pageCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F2740]">
                      {book.availableCopies} / {book.totalCopies}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setQuickCoverBook(book);
                            setQuickCoverUrl(book.coverUrl || '');
                            setQuickCoverError(null);
                          }}
                          aria-label={`Ganti sampul ${book.title}`}
                          title="Atur / ganti sampul buku"
                          className="p-1.5 text-[#0284C7] hover:bg-[#E0F2FE] rounded transition-colors"
                        >
                          <ImageIcon className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditBook(book)}
                          aria-label={`Edit ${book.title}`}
                          title="Edit metadata buku"
                          className="p-1.5 text-[#0369A1] hover:bg-[#E0F2FE] rounded transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateBookCopies(book, 1)}
                          className="px-2 py-1 text-xs font-mono border border-[#CBE0EE] rounded hover:bg-[#EFF7FC]"
                          title="Tambah 1 salinan"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateBookCopies(book, -1)}
                          disabled={book.totalCopies <= 1 || book.availableCopies <= 0}
                          className="px-2 py-1 text-xs font-mono border border-[#CBE0EE] rounded hover:bg-[#EFF7FC] disabled:opacity-40"
                          title="Kurangi 1 salinan"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(book)}
                          aria-label={`Hapus ${book.title}`}
                          title="Hapus buku dari katalog"
                          className="p-1.5 text-[#B91C1C] hover:bg-red-50 rounded transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: KELOLA ANGGOTA */}
      {activeTab === 'anggota' && (
        <div className="space-y-4">
          {memberFeedback && (
            <div
              className={`flex items-center justify-between gap-2 text-sm px-4 py-3 rounded-lg border ${
                memberFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span>{memberFeedback.text}</span>
              <button
                type="button"
                onClick={() => setMemberFeedback(null)}
                className="p-1 rounded hover:bg-black/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#DCE7EE] bg-[#EFF7FC]/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative max-w-sm w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Cari nama, email, atau instansi..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-[#E0F2FE]/80 border border-[#CBE0EE] rounded-lg w-fit">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'member', label: 'Anggota' },
                    { id: 'admin', label: 'Admin' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMemberRoleFilter(opt.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      memberRoleFilter === opt.id
                        ? 'bg-white text-[#0F2740] shadow-xs'
                        : 'text-slate-600 hover:text-[#0F2740]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="p-12 text-center space-y-1.5">
                <Users className="w-7 h-7 text-[#7DD3FC] mx-auto" />
                <p className="text-sm font-medium text-[#0F2740]">Tidak ada akun yang cocok</p>
                <p className="text-xs text-slate-500">
                  Pengguna yang mendaftar akan otomatis muncul di daftar ini dengan peran Anggota.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#DCE7EE] bg-[#F5FAFD] text-xs font-medium text-[#0F2740]">
                      <th className="py-3 px-4">Nama &amp; Email</th>
                      <th className="py-3 px-4">Instansi</th>
                      <th className="py-3 px-4">Peran</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Pinjaman</th>
                      <th className="py-3 px-4">Terdaftar</th>
                      <th className="py-3 px-4 text-right">Aksi Admin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBF2F7] text-sm">
                    {filteredMembers.map((member) => {
                      const isSelf = member.uid === firebaseUser?.uid;
                      const isSuspended = member.status === 'suspended';
                      const stats = loanCountByUser.get(member.uid) || { active: 0, total: 0 };

                      return (
                        <tr key={member.uid} className="hover:bg-[#EFF7FC]/50 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#0F2740]">
                              {member.displayName}
                              {isSelf && (
                                <span className="ml-2 text-xs font-normal text-slate-500">(Anda)</span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500">{member.email}</p>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            {member.institution || '—'}
                          </td>
                          <td className="py-3 px-4 text-xs font-medium text-[#0F2740] whitespace-nowrap">
                            {member.role === 'admin' ? 'Admin' : 'Anggota'}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-xs">
                            {isSuspended ? (
                              <span className="font-semibold text-[#B91C1C]">Ditangguhkan</span>
                            ) : (
                              <span className="font-medium text-emerald-800">Aktif</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                            {stats.active} aktif / {stats.total}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                            {formatTanggalId(member.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {isSelf ? (
                              <span className="text-xs text-slate-400">Akun aktif</span>
                            ) : (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === member.uid}
                                  onClick={async () => {
                                    setBusyId(member.uid);
                                    setMemberFeedback(null);
                                    try {
                                      const nextRole: UserRole =
                                        member.role === 'admin' ? 'member' : 'admin';
                                      await onUpdateMemberRole(member, nextRole);
                                      setMemberFeedback({
                                        type: 'ok',
                                        text: `Peran ${member.displayName} diperbarui menjadi ${
                                          nextRole === 'admin' ? 'Admin' : 'Anggota'
                                        }.`,
                                      });
                                    } catch (err) {
                                      setMemberFeedback({
                                        type: 'err',
                                        text:
                                          err instanceof Error
                                            ? err.message
                                            : 'Gagal mengubah peran pengguna.',
                                      });
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0F2740] border border-[#CBE0EE] bg-white hover:bg-[#EFF7FC] rounded-md transition-colors"
                                >
                                  <Shield className="w-3 h-3 text-[#0284C7]" />
                                  {member.role === 'admin' ? 'Turunkan ke Anggota' : 'Jadikan Admin'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === member.uid}
                                  onClick={async () => {
                                    setBusyId(member.uid);
                                    setMemberFeedback(null);
                                    try {
                                      const nextStatus: AccountStatus = isSuspended
                                        ? 'active'
                                        : 'suspended';
                                      await onUpdateMemberStatus(member, nextStatus);
                                      setMemberFeedback({
                                        type: 'ok',
                                        text: `Akun ${member.displayName} kini berstatus ${
                                          nextStatus === 'active' ? 'Aktif' : 'Ditangguhkan'
                                        }.`,
                                      });
                                    } catch (err) {
                                      setMemberFeedback({
                                        type: 'err',
                                        text:
                                          err instanceof Error
                                            ? err.message
                                            : 'Gagal mengubah status akun.',
                                      });
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                                    isSuspended
                                      ? 'text-emerald-800 border-emerald-300 bg-emerald-50 hover:bg-emerald-100'
                                      : 'text-[#B91C1C] border-red-300 bg-red-50 hover:bg-red-100'
                                  }`}
                                >
                                  {isSuspended ? (
                                    <>
                                      <UserCheck className="w-3 h-3" />
                                      Aktifkan
                                    </>
                                  ) : (
                                    <>
                                      <UserX className="w-3 h-3" />
                                      Tangguhkan
                                    </>
                                  )}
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
          <p className="text-xs text-slate-500 leading-relaxed">
            Catatan keamanan: Pengguna yang dipromosikan menjadi Admin melalui panel ini perlu memverifikasi alamat email mereka agar aturan keamanan Firestore mengaktifkan hak administratif secara penuh.
          </p>
        </div>
      )}

      {/* TAB 4: OVERDUE MONITOR */}
      {activeTab === 'keterlambatan' && (
        <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#DCE7EE] bg-[#EFF7FC]/50 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-[#E0F2FE]/80 border border-[#CBE0EE] rounded-lg">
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
                      ? 'bg-white text-[#0F2740] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F2740]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500">
              Notifikasi keterlambatan dikirim otomatis saat tenggat terlewati
            </p>
          </div>

          {monitoredLoans.length === 0 ? (
            <div className="p-12 text-center space-y-1.5">
              <p className="text-sm font-medium text-[#0F2740]">Belum ada data peminjaman</p>
              <p className="text-xs text-slate-500">
                Pinjam salah satu buku dari katalog untuk melihat log sirkulasi dan simulasi keterlambatan.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE7EE] bg-[#F5FAFD] text-xs font-medium text-[#0F2740]">
                    <th className="py-3 px-4">Peminjam</th>
                    <th className="py-3 px-4">Judul Buku</th>
                    <th className="py-3 px-4">Tenggat Pengembalian</th>
                    <th className="py-3 px-4">Status Sirkulasi</th>
                    <th className="py-3 px-4">Notifikasi Terakhir</th>
                    <th className="py-3 px-4 text-right">Aksi Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBF2F7] text-sm">
                  {monitoredLoans.map((loan) => {
                    const detail = hitungDetailTenggat(loan.dueAt);
                    const isReturned = loan.status === 'returned';
                    const isOverdue = !isReturned && (loan.status === 'overdue' || detail.isOverdue);
                    const relatedNotifs = notifications.filter((n) => n.loanId === loan.id);

                    return (
                      <tr key={loan.id} className="hover:bg-[#EFF7FC]/50 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#0F2740]">{loan.userName}</p>
                          <p className="text-xs text-slate-500">{loan.userEmail}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#0F2740]">{loan.bookTitle}</p>
                          <p className="text-xs font-mono tabular-nums text-slate-500">
                            Hal. {loan.lastReadPage}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                          {formatTanggalId(loan.dueAt, true)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isReturned ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                              Dikembalikan
                            </span>
                          ) : isOverdue ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C]">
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
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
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
                                  className="px-2.5 py-1 text-xs font-medium text-[#B91C1C] border border-red-200 bg-red-50 hover:bg-red-100 rounded-md transition-colors"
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
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0F2740] border border-[#CBE0EE] bg-white hover:bg-[#EFF7FC] rounded-md transition-colors"
                              >
                                <BellRing className="w-3 h-3 text-[#0284C7]" />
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
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#0369A1] hover:bg-[#075985] rounded-md transition-colors"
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

      {/* PHASE 1 ADMIN TABS */}
      {activeTab === 'favorit' && (
        <AdminFavoritesTab books={books} favorites={favorites} />
      )}
      {activeTab === 'reservasi' && (
        <AdminReservationsTab
          reservations={reservations}
          onUpdateReservation={onUpdateReservation}
        />
      )}
      {activeTab === 'ulasan' && (
        <AdminReviewsTab
          reviews={reviews}
          reports={reviewReports}
          onModerateReview={onModerateReview}
          onDeleteReview={onDeleteReview}
          onResolveReport={onResolveReport}
        />
      )}
      {activeTab === 'pencarian' && (
        <AdminSearchMetaTab
          books={books}
          categories={categories}
          searchSettings={searchSettings}
          searchAnalytics={searchAnalytics}
          onSaveCategory={onSaveCategory}
          onDeleteCategory={onDeleteCategory}
          onSaveSearchSettings={onSaveSearchSettings}
          onEditBook={(book) => openEditBook(book)}
        />
      )}
      {activeTab === 'statistik' && (
        <AdminReadingStatsTab
          books={books}
          readingList={readingList}
          readingLogs={readingLogs}
        />
      )}

      {/* PHASE 2 ADMIN TABS */}
      {activeTab === 'rekomendasi' && (
        <AdminRecommendationsTab
          books={books}
          recommendations={recommendations}
          recEvents={recEvents}
          onSaveRecommendation={onSaveRecommendation}
          onDeleteRecommendation={onDeleteRecommendation}
          onToggleRecommendation={onToggleRecommendation}
        />
      )}
      {activeTab === 'challenge' && (
        <AdminChallengesTab
          challenges={challenges}
          participants={challengeParticipants}
          badges={badges}
          categories={categories}
          onSaveChallenge={onSaveChallenge}
          onDeleteChallenge={onDeleteChallenge}
          onToggleArchiveChallenge={onToggleArchiveChallenge}
          onToggleActiveChallenge={onToggleActiveChallenge}
          onSeedDefaultChallenges={onSeedDefaultChallenges}
        />
      )}
      {activeTab === 'badge' && (
        <AdminBadgesTab
          badges={badges}
          userBadges={userBadges}
          onSaveBadge={onSaveBadge}
          onDeleteBadge={onDeleteBadge}
          onToggleBadge={onToggleBadge}
          onSeedDefaultBadges={onSeedDefaultBadges}
        />
      )}
      {activeTab === 'kutipan' && (
        <AdminQuotesTab
          quotes={quotes}
          books={books}
          onSaveQuote={onSaveQuote}
          onDeleteQuote={onDeleteQuote}
          onToggleQuote={onToggleQuote}
          onSeedDefaultQuotes={onSeedDefaultQuotes}
        />
      )}
      {activeTab === 'buku-minggu-ini' && (
        <AdminBookOfWeekTab
          books={books}
          items={bookOfWeeks}
          favorites={favorites}
          loans={loans}
          reservations={reservations}
          onSaveBookOfWeek={onSaveBookOfWeek}
          onDeleteBookOfWeek={onDeleteBookOfWeek}
          onToggleBookOfWeek={onToggleBookOfWeek}
          onSeedDefaultBookOfWeek={onSeedDefaultBookOfWeek}
        />
      )}

      {/* PHASE 3 ADMIN TABS */}
      {activeTab === 'kuis' && (
        <AdminQuizzesTab
          books={books}
          quizzes={quizzes}
          attempts={quizAttempts}
          onSaveQuiz={onSaveQuiz}
          onDeleteQuiz={onDeleteQuiz}
          onToggleQuiz={onToggleQuiz}
          onSeedDefaults={onSeedDefaultQuizzes}
        />
      )}
      {activeTab === 'quest' && (
        <AdminQuestsTab
          quests={quests}
          participants={questParticipants}
          onSaveQuest={onSaveQuest}
          onDeleteQuest={onDeleteQuest}
          onToggleQuest={onToggleQuest}
          onSeedDefaults={onSeedDefaultQuests}
        />
      )}
      {activeTab === 'level-xp' && (
        <AdminLevelXpTab
          members={members}
          levels={levels}
          xpRules={xpRules}
          transactions={xpTransactions}
          onSaveLevel={onSaveLevel}
          onSaveXpRule={onSaveXpRule}
          onAdjustMemberXp={onAdjustMemberXp}
        />
      )}
      {activeTab === 'achievement' && (
        <AdminAchievementsTab
          achievements={achievements}
          memberAchievements={memberAchievements}
          onSaveAchievement={onSaveAchievement}
          onDeleteAchievement={onDeleteAchievement}
          onSeedDefaults={onSeedAchievements}
        />
      )}
      {activeTab === 'daily-rewards' && (
        <AdminDailyRewardsTab
          settings={dailyRewardSettings}
          rewards={dailyRewards}
          claims={rewardClaims}
          badges={badges}
          decorations={roomDecorations}
          onSaveSettings={onSaveDailyRewardSettings}
          onSaveReward={onSaveDailyReward}
          onDeleteReward={onDeleteDailyReward}
          onSeedDefaults={onSeedDailyRewards}
        />
      )}
      {activeTab === 'explorer-3d' && (
        <Admin3DExplorerTab
          building={building3D}
          floors={buildingFloors}
          rooms={buildingRooms}
          facilities={buildingFacilities}
          shelves={buildingShelves}
          shelfLinks={buildingShelfLinks}
          assets={buildingAssets}
          books={books}
          onSaveBuilding={onSaveBuilding}
          onPublishBuilding={onPublishBuilding}
          onSaveFloor={onSaveFloor}
          onDeleteFloor={onDeleteFloor}
          onSaveRoom={onSaveRoom}
          onDeleteRoom={onDeleteRoom}
          onSaveShelf={onSaveShelf}
          onDeleteShelf={onDeleteShelf}
          onLinkBook={onLinkShelfBook}
          onUnlinkBook={onUnlinkShelfBook}
          onMoveBook={onMoveShelfBook}
          onSaveFacility={onSaveFacility}
          onDeleteFacility={onDeleteFacility}
          onSaveAsset={onSaveAsset}
          onDeleteAsset={onDeleteAsset}
          onSeedDemo={onSeedDemoBuilding}
        />
      )}
      {activeTab === 'beranda-visual' && (
        <AdminHomeAppearanceTab
          settings={homeAppearance}
          mediaAssets={mediaAssets}
          onUploadMedia={onUploadMedia}
          onSaveDraft={onSaveHomeDraft}
          onPublish={onPublishHome}
        />
      )}
      {activeTab === 'identitas-brand' && (
        <AdminSiteBrandingTab
          settings={siteBranding}
          mediaAssets={mediaAssets}
          onUploadMedia={onUploadMedia}
          onSaveDraft={onSaveBrandingDraft}
          onPublish={onPublishBranding}
        />
      )}
      {activeTab === 'media-library' && (
        <AdminMediaLibraryTab
          mediaAssets={mediaAssets}
          books={books}
          homeAppearance={homeAppearance}
          siteBranding={siteBranding}
          buildingAssets={buildingAssets}
          onUploadMedia={onUploadMedia}
          onReplaceMediaFile={onReplaceMediaFile}
          onDeleteMedia={onDeleteMedia}
        />
      )}
      {(activeTab === 'reading-room' || activeTab === 'dekorasi') && (
        <AdminRoomDecorationsTab
          decorations={roomDecorations}
          themes={roomThemes}
          rooms={memberRooms}
          onSaveDecoration={onSaveDecoration}
          onDeleteDecoration={onDeleteDecoration}
          onToggleDecoration={onToggleDecoration}
          onSaveTheme={onSaveTheme}
        />
      )}
      {(activeTab === 'laporan' ||
        activeTab === 'activity-log' ||
        activeTab === 'notifikasi' ||
        activeTab === 'pengaturan-sistem') && (
        <AdminShelfAndSystemPanel
          mode={activeTab}
          readingList={readingList}
          shelfConfig={shelfConfig}
          notifications={notifications}
          activityLogs={activityLogs}
          booksCount={books.length}
          membersCount={members.length}
          quizzesCount={quizzes.length}
          questsCount={quests.length}
          onSaveShelfConfig={onSaveShelfConfig}
        />
      )}
      {activeTab === 'profil-admin' && (
        <div className="bg-white border border-[#CBE0EE] rounded-2xl p-6 space-y-4 max-w-lg">
          <h3 className="text-lg font-semibold text-[#0F2740]">Profil Administrator</h3>
          <div className="text-sm space-y-1 text-slate-600">
            <p>
              <strong className="text-[#0F2740]">Nama:</strong> {profile?.displayName || firebaseUser?.displayName}
            </p>
            <p>
              <strong className="text-[#0F2740]">Email:</strong> {firebaseUser?.email}
            </p>
            <p>
              <strong className="text-[#0F2740]">Peran:</strong> Administrator
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenMemberProfile}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
          >
            Buka Pengaturan Profil &amp; Kata Sandi
          </button>
        </div>
      )}

      {/* Edit Book Modal */}
      {editingBook && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2740]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-book-title"
        >
          <div className="bg-[#FAF6EE] border border-[#CBE0EE] rounded-xl max-w-2xl w-full overflow-hidden shadow-xl max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 bg-[#EFF7FC] border-b border-[#CBE0EE] flex items-center justify-between shrink-0">
              <h3 id="edit-book-title" className="text-lg font-semibold text-[#0F2740]">
                Edit Data Koleksi
              </h3>
              <button
                type="button"
                onClick={() => setEditingBook(null)}
                aria-label="Tutup dialog"
                className="p-2 text-slate-600 hover:text-[#0F2740] hover:bg-white/70 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditBook} className="p-6 overflow-y-auto space-y-4">
              {/* Book Cover Editor inside Edit Modal */}
              <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-xl border border-[#DCE7EE] bg-[#FAF6EE]/60">
                <div className="w-16 h-24 rounded-lg overflow-hidden border border-[#CBE0EE] bg-white shrink-0 flex items-center justify-center">
                  {editCoverUrl ? (
                    <img src={editCoverUrl} alt="Preview sampul buku" className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon className="w-5 h-5 text-slate-300" />
                  )}
                </div>
                <div className="space-y-1.5 text-xs flex-1 min-w-[200px]">
                  <p className="font-semibold text-[#0F2740]">Sampul Buku Saat Ini</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0284C7] text-white font-semibold cursor-pointer hover:bg-[#0369A1]">
                      <Upload className="w-3.5 h-3.5" />
                      {coverUploading === 'edit' ? 'Mengunggah...' : 'Unggah / Ganti Sampul'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const err = validateImageFile(file);
                          if (err) {
                            setEditError(err);
                            return;
                          }
                          setCoverUploading('edit');
                          setEditError(null);
                          try {
                            const item = await onUploadMedia(file, 'sampul_buku', editTitle || file.name);
                            setEditCoverUrl(item.downloadUrl);
                          } catch (err2) {
                            setEditError(err2 instanceof Error ? err2.message : 'Gagal mengunggah sampul.');
                          } finally {
                            setCoverUploading(null);
                          }
                        }}
                      />
                    </label>
                    {editingBook && editCoverUrl !== editingBook.coverUrl && (
                      <button
                        type="button"
                        onClick={() => setEditCoverUrl(editingBook.coverUrl)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#CBE0EE] bg-white text-[#0369A1] font-medium"
                      >
                        Reset Sampul Awal
                      </button>
                    )}
                    {editCoverUrl && (
                      <button
                        type="button"
                        onClick={() => setEditCoverUrl('')}
                        className="text-[#B91C1C] font-semibold hover:underline"
                      >
                        Hapus Sampul
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">Format PNG/JPG/WebP/GIF · Maks 5 MB · Tersimpan di Firebase Storage</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="edit-title" className="block text-xs font-medium text-[#0F2740]">
                    Judul Buku
                  </label>
                  <input
                    id="edit-title"
                    type="text"
                    required
                    maxLength={200}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-author" className="block text-xs font-medium text-[#0F2740]">
                    Penulis
                  </label>
                  <input
                    id="edit-author"
                    type="text"
                    required
                    maxLength={120}
                    value={editAuthor}
                    onChange={(e) => setEditAuthor(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-category" className="block text-xs font-medium text-[#0F2740]">
                    Kategori
                  </label>
                  <select
                    id="edit-category"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  >
                    {categoryChoices.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-isbn" className="block text-xs font-medium text-[#0F2740]">
                    ISBN
                  </label>
                  <input
                    id="edit-isbn"
                    type="text"
                    maxLength={40}
                    value={editIsbn}
                    onChange={(e) => setEditIsbn(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="edit-year" className="block text-xs font-medium text-[#0F2740]">
                      Tahun
                    </label>
                    <input
                      id="edit-year"
                      type="number"
                      min={1400}
                      max={2100}
                      value={editYear}
                      onChange={(e) => setEditYear(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="edit-copies" className="block text-xs font-medium text-[#0F2740]">
                      Total Salinan
                    </label>
                    <input
                      id="edit-copies"
                      type="number"
                      min={1}
                      max={500}
                      value={editTotalCopies}
                      onChange={(e) => setEditTotalCopies(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <label className="block text-xs font-medium text-[#0F2740]">Sampul</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {COVER_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setEditCoverUrl(preset.url)}
                        className={`p-1.5 rounded-lg border text-left transition-colors ${
                          editCoverUrl === preset.url
                            ? 'border-[#0284C7] bg-[#EFF7FC] ring-1 ring-[#0284C7]'
                            : 'border-[#DCE7EE] hover:border-[#93C5E8]'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-full aspect-[3/4] object-cover rounded"
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-subcategory" className="block text-xs font-medium text-[#0F2740]">
                    Subkategori
                  </label>
                  <input
                    id="edit-subcategory"
                    type="text"
                    maxLength={80}
                    value={editSubcategory}
                    onChange={(e) => setEditSubcategory(e.target.value)}
                    placeholder="Contoh: Arsitektur Tropis"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-publisher" className="block text-xs font-medium text-[#0F2740]">
                    Penerbit
                  </label>
                  <input
                    id="edit-publisher"
                    type="text"
                    maxLength={140}
                    value={editPublisher}
                    onChange={(e) => setEditPublisher(e.target.value)}
                    placeholder="Nama penerbit"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-language" className="block text-xs font-medium text-[#0F2740]">
                    Bahasa
                  </label>
                  <input
                    id="edit-language"
                    type="text"
                    maxLength={60}
                    value={editLanguage}
                    onChange={(e) => setEditLanguage(e.target.value)}
                    placeholder="Bahasa Indonesia / English"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-collection-type" className="block text-xs font-medium text-[#0F2740]">
                    Jenis Koleksi
                  </label>
                  <input
                    id="edit-collection-type"
                    type="text"
                    maxLength={60}
                    value={editCollectionType}
                    onChange={(e) => setEditCollectionType(e.target.value)}
                    placeholder="Monograf / Buku Ajar / Referensi"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-classification" className="block text-xs font-medium text-[#0F2740]">
                    Klasifikasi (DDC)
                  </label>
                  <input
                    id="edit-classification"
                    type="text"
                    maxLength={60}
                    value={editClassification}
                    onChange={(e) => setEditClassification(e.target.value)}
                    placeholder="Contoh: 005.73"
                    className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-callnumber" className="block text-xs font-medium text-[#0F2740]">
                    Nomor Panggil
                  </label>
                  <input
                    id="edit-callnumber"
                    type="text"
                    maxLength={60}
                    value={editCallNumber}
                    onChange={(e) => setEditCallNumber(e.target.value)}
                    placeholder="Contoh: 005.73 WIJ s"
                    className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="edit-subjects" className="block text-xs font-medium text-[#0F2740]">
                    Subjek (pisahkan koma, maks 10)
                  </label>
                  <input
                    id="edit-subjects"
                    type="text"
                    value={editSubjects}
                    onChange={(e) => setEditSubjects(e.target.value)}
                    placeholder="Teori Graf, Struktur Data"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="edit-keywords" className="block text-xs font-medium text-[#0F2740]">
                    Kata Kunci (pisahkan koma, maks 12)
                  </label>
                  <input
                    id="edit-keywords"
                    type="text"
                    value={editKeywords}
                    onChange={(e) => setEditKeywords(e.target.value)}
                    placeholder="algoritma, graf, komputer"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="edit-synopsis" className="block text-xs font-medium text-[#0F2740]">
                    Sinopsis
                  </label>
                  <textarea
                    id="edit-synopsis"
                    required
                    rows={4}
                    maxLength={1500}
                    value={editSynopsis}
                    onChange={(e) => setEditSynopsis(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
              </div>

              {editError && (
                <p className="text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                  {editError}
                </p>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBook(null)}
                  className="px-4 py-2 text-sm font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#0369A1] rounded-lg hover:bg-[#075985] disabled:opacity-50"
                >
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2740]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#CBE0EE] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-[#0F2740]">Hapus Koleksi?</h3>
                <p className="text-sm text-slate-600">
                  Buku <strong>{deleteTarget.title}</strong> akan dihapus dari katalog Tatang Lib.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = deleteTarget;
                  setDeleteTarget(null);
                  await onDeleteBook(target);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B]"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Quick Cover Replacement Modal (tanpa edit metadata atau upload ulang PDF) */}
      {quickCoverBook && (
        <div className="fixed inset-0 z-50 bg-[#0F2740]/50 backdrop-blur-[2px] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#CBE0EE] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[#0F2740]">Atur Sampul Buku</h3>
                <p className="text-xs text-slate-500 truncate max-w-xs">{quickCoverBook.title}</p>
              </div>
              <button type="button" onClick={() => setQuickCoverBook(null)} className="text-slate-400 hover:text-[#0F2740]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-24 h-34 rounded-lg overflow-hidden border border-[#CBE0EE] bg-[#EFF7FC] flex items-center justify-center shrink-0">
                {quickCoverUrl ? (
                  <img src={quickCoverUrl} alt="Preview sampul" className="w-full h-full object-cover" />
                ) : (
                  <ImageIcon className="w-6 h-6 text-slate-300" />
                )}
              </div>
              <div className="space-y-2 text-xs flex-1">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0284C7] text-white font-semibold cursor-pointer hover:bg-[#0369A1]">
                  <Upload className="w-3.5 h-3.5" />
                  {coverUploading === 'quick' ? 'Mengunggah...' : 'Pilih Gambar Baru'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      const err = validateImageFile(file);
                      if (err) {
                        setQuickCoverError(err);
                        return;
                      }
                      setCoverUploading('quick');
                      setQuickCoverError(null);
                      try {
                        const item = await onUploadMedia(file, 'sampul_buku', quickCoverBook.title);
                        setQuickCoverUrl(item.downloadUrl);
                      } catch (err2) {
                        setQuickCoverError(err2 instanceof Error ? err2.message : 'Gagal mengunggah.');
                      } finally {
                        setCoverUploading(null);
                      }
                    }}
                  />
                </label>
                {quickCoverUrl && (
                  <button type="button" onClick={() => setQuickCoverUrl('')} className="block text-[#B91C1C] font-semibold hover:underline">
                    Kosongkan Sampul
                  </button>
                )}
                {quickCoverBook.coverUrl && quickCoverUrl !== quickCoverBook.coverUrl && (
                  <button type="button" onClick={() => setQuickCoverUrl(quickCoverBook.coverUrl)} className="block text-[#0369A1] font-medium hover:underline">
                    Kembalikan Sampul Lama
                  </button>
                )}
              </div>
            </div>
            {mediaAssets.filter((m) => m.category === 'sampul_buku').length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-slate-600">Pilih dari Media Library:</p>
                <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                  {mediaAssets.filter((m) => m.category === 'sampul_buku').slice(0, 12).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setQuickCoverUrl(m.downloadUrl)}
                      className={`w-10 h-14 rounded overflow-hidden border-2 ${quickCoverUrl === m.downloadUrl ? 'border-[#0284C7]' : 'border-[#DCE7EE]'}`}
                    >
                      <img src={m.downloadUrl} alt={m.name} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {quickCoverError && <p className="text-xs text-[#B91C1C]">{quickCoverError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setQuickCoverBook(null)} className="px-4 py-2 text-xs border border-[#CBE0EE] rounded-lg">
                Batal
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={async () => {
                  setSavingEdit(true);
                  try {
                    await onUpdateBook(quickCoverBook, { coverUrl: quickCoverUrl });
                    setQuickCoverBook(null);
                  } finally {
                    setSavingEdit(false);
                  }
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] rounded-lg"
              >
                Simpan Sampul
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
