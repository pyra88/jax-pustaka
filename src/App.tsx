import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  LogIn,
  Menu,
  MessageSquare,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  UserCircle,
  X,
  Zap,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AdvancedSearchPanel } from './components/AdvancedSearchPanel';
import {
  AppSidebar,
  buildAdminMenuGroups,
  buildMemberMenuGroups,
  TatangLibLogo,
} from './components/AppSidebar';
import { AchievementCollectionView } from './components/AchievementCollectionView';
import { AuthView, type AuthMode } from './components/AuthView';
import { BadgesView } from './components/BadgesView';
import { BookCoverImage } from './components/BookCoverImage';
import { BookDetailModal } from './components/BookDetailModal';
import { BookOfTheWeekBanner, BookOfTheWeekView } from './components/BookOfTheWeekView';
import { BorrowModal } from './components/BorrowModal';
import { ChallengesView } from './components/ChallengesView';
import { DailyRewardsView } from './components/DailyRewardsView';
import { FavoritesView } from './components/FavoritesView';
import { LevelXpView } from './components/LevelXpView';
import { LibraryExplorer3DView } from './components/LibraryExplorer3DView';
import { MemberDashboard } from './components/MemberDashboard';
import { MyReadingRoomView } from './components/MyReadingRoomView';
import { NotificationCenter } from './components/NotificationCenter';
import { PdfReaderModal } from './components/PdfReaderModal';
import { PersonalBookshelfView } from './components/PersonalBookshelfView';
import { ProfileView } from './components/ProfileView';
import { QuestView } from './components/QuestView';
import { QuoteOfTheDayCard, QuotesView } from './components/QuotesView';
import { QuizView } from './components/QuizView';
import { ReadingStatsView } from './components/ReadingStatsView';
import { RecommendationsView } from './components/RecommendationsView';
import { ReservationsView } from './components/ReservationsView';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from './firebase';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_SEARCH_SETTINGS,
  HERO_LIBRARY_IMAGE,
  SEED_BOOKS,
} from './seedBooks';
import {
  buildDefaultBookOfWeek,
  buildDefaultChallenges,
  DEFAULT_BADGES,
  DEFAULT_QUOTES,
} from './seedPhaseTwo';
import {
  buildDefaultQuests,
  DEFAULT_LEVEL_CONFIGS,
  DEFAULT_QUIZ_ANSWER_KEYS,
  DEFAULT_QUIZZES,
  DEFAULT_ROOM_DECORATIONS,
  DEFAULT_ROOM_THEMES,
  DEFAULT_SHELF_CONFIG,
  DEFAULT_XP_RULES,
} from './seedPhaseThree';
import {
  DEFAULT_ACHIEVEMENTS,
  DEFAULT_DAILY_REWARD_SETTINGS,
  DEFAULT_DAILY_REWARDS,
  DEMO_BUILDING,
  DEMO_FACILITIES,
  DEMO_FLOORS,
  DEMO_ROOMS,
  DEMO_SHELF_LINKS,
  DEMO_SHELVES,
} from './seedPhaseFour';
import { OperationType } from './types';
import type {
  AccountStatus,
  AchievementDefinition,
  AdminActivityLog,
  AdminTab,
  AdvancedSearchFilters,
  BadgeDefinition,
  Book,
  BookOfTheWeek,
  BookOfWeekChangeEntry,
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
  MemberInventoryItem,
  MemberReadingRoom,
  MemberRewardStreak,
  NavSection,
  PersonalShelfPrefs,
  PlacedDecoration,
  QuestParticipant,
  QuizAnswerEntry,
  QuizAnswerKeyDoc,
  QuizAttempt,
  QuoteLike,
  ReadingChallenge,
  ReadingListEntry,
  ReadingLog,
  ReadingQuest,
  ReadingStatus,
  RecommendationEvent,
  RecommendationEventSource,
  RecommendationGroupType,
  RecommendationPref,
  ReportStatus,
  ReservationStatus,
  ReviewModerationStatus,
  ReviewReport,
  RewardClaimRecord,
  RoomDecorationItem,
  RoomTheme,
  SearchAnalytic,
  SearchHistoryEntry,
  SearchSettings,
  ShelfConfig,
  ShelfTheme,
  ShelfViewMode,
  SiteBrandingPayload,
  SiteBrandingSettings,
  UserBadge,
  UserProfile,
  UserRole,
  XpRuleConfig,
  XpSourceType,
  XpTransaction,
} from './types';
import {
  getNavFromPath,
  getPathForNav,
  isProfileSuspended,
  isUserAdmin,
  mapAuthError,
} from './utils/auth';
import {
  DEFAULT_SEARCH_FILTERS,
  filterAndSortBooks,
  getSearchSuggestions,
  normalizeTermId,
  summarizeFilters,
} from './utils/catalogSearch';
import {
  formatTanggalId,
  hitungDetailTenggat,
  toMillis,
} from './utils/formatters';
import {
  computeBadgeProgress,
  computeChallengeProgress,
  computeSimilarBooks,
  normalizeSlug,
  pickCurrentBookOfWeek,
  pickDailyQuoteWithMeta,
  type BadgeProgressContext,
} from './utils/phaseTwo';
import {
  buildDeterministicXpId,
  computeLevelInfo,
  computeQuestProgress,
  getQuestPeriodKey,
  getQuestStatus,
  gradeQuizLocally,
  type QuestProgressContext,
} from './utils/phaseThree';
import {
  computeNextStreak,
  getJakartaDateParts,
  hasClaimedOnDate,
  type AchievementProgressCtx,
} from './utils/phaseFour';
import {
  DEFAULT_HOME_APPEARANCE,
  DEFAULT_SITE_BRANDING,
  deleteStoragePathIfExists,
  uploadImageToStorage,
} from './utils/mediaStorage';
import { RESERVATION_STATUS_META, todayIsoDate } from './utils/readingStats';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) out[k] = v;
  });
  return out;
}

const EXPLORABLE_AREAS = new Set<NavSection>([
  'katalog',
  'dashboard',
  'favorit',
  'reservasi',
  'statistik',
  'rekomendasi',
  'challenge',
  'badge',
  'kutipan',
  'buku-minggu-ini',
  'pinjaman',
  'notifikasi',
  'profil',
  'daily-rewards',
  'achievement',
  'explorer-3d',
]);

interface ServerAuthMe {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  role: UserRole;
  status: AccountStatus;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [serverVerifiedAdmin, setServerVerifiedAdmin] = useState(false);

  const [books, setBooks] = useState<Book[]>(SEED_BOOKS);
  const [booksLoaded, setBooksLoaded] = useState(false);
  const [catalogEmpty, setCatalogEmpty] = useState(false);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [notifications, setNotifications] = useState<LibraryNotification[]>([]);
  const [members, setMembers] = useState<UserProfile[]>([]);

  // Phase 1 State
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [favoritesLoaded, setFavoritesLoaded] = useState(false);
  const [reservations, setReservations] = useState<BookReservation[]>([]);
  const [reservationsLoaded, setReservationsLoaded] = useState(false);
  const [publicReviews, setPublicReviews] = useState<BookReview[]>([]);
  const [myReviews, setMyReviews] = useState<BookReview[]>([]);
  const [adminReviews, setAdminReviews] = useState<BookReview[]>([]);
  const [reviewReports, setReviewReports] = useState<ReviewReport[]>([]);
  const [categories, setCategories] = useState<CategoryConfig[]>(DEFAULT_CATEGORIES);
  const [searchSettings, setSearchSettings] = useState<SearchSettings>(DEFAULT_SEARCH_SETTINGS);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>([]);
  const [searchAnalytics, setSearchAnalytics] = useState<SearchAnalytic[]>([]);
  const [readingList, setReadingList] = useState<ReadingListEntry[]>([]);
  const [readingLogs, setReadingLogs] = useState<ReadingLog[]>([]);
  const [statsLoaded, setStatsLoaded] = useState(false);

  // Phase 2 State (raw Firestore docs + loaded flags)
  const [recommendations, setRecommendations] = useState<BookRecommendation[]>([]);
  const [recommendationPref, setRecommendationPref] = useState<RecommendationPref | null>(null);
  const [recEvents, setRecEvents] = useState<RecommendationEvent[]>([]);
  const [rawChallenges, setRawChallenges] = useState<ReadingChallenge[]>([]);
  const [challengesLoaded, setChallengesLoaded] = useState(false);
  const [challengeParticipants, setChallengeParticipants] = useState<ChallengeParticipant[]>([]);
  const [rawBadges, setRawBadges] = useState<BadgeDefinition[]>([]);
  const [badgesLoaded, setBadgesLoaded] = useState(false);
  const [userBadges, setUserBadges] = useState<UserBadge[]>([]);
  const [rawQuotes, setRawQuotes] = useState<DailyQuote[]>([]);
  const [quotesLoaded, setQuotesLoaded] = useState(false);
  const [quoteLikes, setQuoteLikes] = useState<QuoteLike[]>([]);
  const [rawBookOfWeeks, setRawBookOfWeeks] = useState<BookOfTheWeek[]>([]);
  const [bookOfWeeksLoaded, setBookOfWeeksLoaded] = useState(false);

  // Phase 3 State + Shared Sidebar State
  const [rawQuizzes, setRawQuizzes] = useState<LiteracyQuiz[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [rawQuests, setRawQuests] = useState<ReadingQuest[]>([]);
  const [questParticipants, setQuestParticipants] = useState<QuestParticipant[]>([]);
  const [rawLevels, setRawLevels] = useState<LevelConfig[]>([]);
  const [rawXpRules, setRawXpRules] = useState<XpRuleConfig[]>([]);
  const [xpTransactions, setXpTransactions] = useState<XpTransaction[]>([]);
  const [rawDecorations, setRawDecorations] = useState<RoomDecorationItem[]>([]);
  const [rawRoomThemes, setRawRoomThemes] = useState<RoomTheme[]>([]);
  const [memberInventory, setMemberInventory] = useState<MemberInventoryItem[]>([]);
  const [memberRooms, setMemberRooms] = useState<MemberReadingRoom[]>([]);
  const [shelfConfig, setShelfConfig] = useState<ShelfConfig>({ ...DEFAULT_SHELF_CONFIG });
  const [shelfPrefs, setShelfPrefs] = useState<PersonalShelfPrefs | null>(null);
  const [activityLogs, setActivityLogs] = useState<AdminActivityLog[]>([]);
  const [explored3d, setExplored3d] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tatanglib_explored_3d') === '1';
    } catch {
      return false;
    }
  });
  const [levelUpNotice, setLevelUpNotice] = useState<{
    fromLevel: number;
    toLevel: number;
    levelName: string;
    rewardLabel?: string;
  } | null>(null);

  // Phase 4 State (Daily Rewards, Achievement Collection, 3D Explorer)
  const [rawDailyRewardSettings, setRawDailyRewardSettings] =
    useState<DailyRewardSettings | null>(null);
  const [rawDailyRewards, setRawDailyRewards] = useState<DailyRewardDefinition[]>([]);
  const [rewardClaims, setRewardClaims] = useState<RewardClaimRecord[]>([]);
  const [myRewardStreak, setMyRewardStreak] = useState<MemberRewardStreak | null>(null);
  const [rawAchievements, setRawAchievements] = useState<AchievementDefinition[]>([]);
  const [memberAchievements, setMemberAchievements] = useState<MemberAchievement[]>([]);
  const [rawBuildings, setRawBuildings] = useState<LibraryBuilding[]>([]);
  const [rawBuildingFloors, setRawBuildingFloors] = useState<BuildingFloor[]>([]);
  const [rawBuildingRooms, setRawBuildingRooms] = useState<BuildingRoom[]>([]);
  const [rawBuildingFacilities, setRawBuildingFacilities] = useState<BuildingFacility[]>([]);
  const [rawBookshelves, setRawBookshelves] = useState<LibraryBookshelf[]>([]);
  const [rawBookshelfLinks, setRawBookshelfLinks] = useState<BookshelfBookLink[]>([]);
  const [buildingAssets, setBuildingAssets] = useState<BuildingAssetItem[]>([]);

  // Admin Revision State (Media Library, Home Appearance, Site Branding)
  const [mediaAssets, setMediaAssets] = useState<MediaAssetItem[]>([]);
  const [rawHomeAppearance, setRawHomeAppearance] = useState<HomeAppearanceSettings | null>(null);
  const [rawSiteBranding, setRawSiteBranding] = useState<SiteBrandingSettings | null>(null);
  const [homeCarouselIdx, setHomeCarouselIdx] = useState(0);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarLabelHint, setSidebarLabelHint] = useState<string | undefined>(undefined);
  const [adminTab, setAdminTab] = useState<AdminTab>('aktivitas');

  const [activeNav, setActiveNav] = useState<NavSection>(() =>
    typeof window !== 'undefined' ? getNavFromPath(window.location.pathname) : 'katalog'
  );
  const [searchFilters, setSearchFilters] = useState<AdvancedSearchFilters>({
    ...DEFAULT_SEARCH_FILTERS,
  });

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);

  const [detailBookId, setDetailBookId] = useState<string | null>(null);
  const [borrowTarget, setBorrowTarget] = useState<Book | null>(null);
  const [borrowing, setBorrowing] = useState(false);
  const [readerLoan, setReaderLoan] = useState<Loan | null>(null);

  const [bannerMessage, setBannerMessage] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const processingNotifsRef = useRef<Set<string>>(new Set());
  const pendingAdminLoginRef = useRef(false);
  const seededOnceRef = useRef(false);
  const seededPhaseTwoRef = useRef(false);
  const viewedBowSessionRef = useRef<Set<string>>(new Set());
  const awardedBadgeKeysRef = useRef<Set<string>>(new Set());
  const syncedChallengeKeysRef = useRef<Set<string>>(new Set());
  const visitedAreaWriteRef = useRef<Set<string>>(new Set());

  const navigate = useCallback((section: NavSection, options?: { replace?: boolean }) => {
    setActiveNav(section);
    if (section !== 'login' && section !== 'register' && section !== 'admin-login') {
      setAuthError(null);
      setAuthInfo(null);
    }
    if (typeof window !== 'undefined') {
      const targetPath = getPathForNav(section);
      if (window.location.pathname !== targetPath) {
        if (options?.replace) {
          window.history.replaceState({ nav: section }, '', targetPath);
        } else {
          window.history.pushState({ nav: section }, '', targetPath);
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  // Sync activeNav with browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      setActiveNav(getNavFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const fetchServerAuthMe = useCallback(async (user: User): Promise<ServerAuthMe | null> => {
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return null;
      return (await res.json()) as ServerAuthMe;
    } catch {
      return null;
    }
  }, []);

  const syncUserProfile = useCallback(
    async (
      user: User,
      options?: {
        displayNameOverride?: string;
        forceMemberOnCreate?: boolean;
        touchLastLogin?: boolean;
      }
    ): Promise<UserProfile | null> => {
      const userRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userRef);

      const isVerifiedBootstrapAdmin =
        !options?.forceMemberOnCreate &&
        user.emailVerified &&
        user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

      if (!snap.exists()) {
        const resolvedName =
          options?.displayNameOverride?.trim() ||
          user.displayName?.trim() ||
          user.email?.split('@')[0] ||
          'Anggota Tatang Lib';
        const newProfilePayload = {
          uid: user.uid,
          email: user.email || 'anggota@pustaka.local',
          displayName: resolvedName.slice(0, 120),
          role: (isVerifiedBootstrapAdmin ? 'admin' : 'member') as UserRole,
          status: 'active' as AccountStatus,
          lastLoginAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, newProfilePayload);
        const createdSnap = await getDoc(userRef);
        return createdSnap.exists() ? (createdSnap.data() as UserProfile) : null;
      }

      const existing = snap.data() as UserProfile;
      if (isVerifiedBootstrapAdmin && existing.role !== 'admin') {
        await updateDoc(userRef, {
          role: 'admin',
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return { ...existing, role: 'admin' };
      }

      if (options?.touchLastLogin) {
        try {
          await updateDoc(userRef, {
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignore non-critical lastLoginAt timestamp failure
        }
      }

      return existing;
    },
    []
  );

  // 1. Test Firestore connectivity & subscribe to persistent auth state
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (pendingAdminLoginRef.current) {
        return;
      }

      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setServerVerifiedAdmin(false);
        setLoans([]);
        setNotifications([]);
        setMembers([]);
        setFavorites([]);
        setFavoritesLoaded(false);
        setReservations([]);
        setReservationsLoaded(false);
        setMyReviews([]);
        setAdminReviews([]);
        setReviewReports([]);
        setSearchHistory([]);
        setSearchAnalytics([]);
        setReadingList([]);
        setReadingLogs([]);
        setStatsLoaded(false);
        setRecommendationPref(null);
        setRecEvents([]);
        setChallengeParticipants([]);
        setUserBadges([]);
        setQuoteLikes([]);
        setAuthReady(true);
        return;
      }

      try {
        const [loadedProfile, serverMe] = await Promise.all([
          syncUserProfile(user),
          fetchServerAuthMe(user),
        ]);
        setProfile(loadedProfile);
        setServerVerifiedAdmin(
          Boolean(serverMe && serverMe.role === 'admin' && serverMe.status !== 'suspended')
        );
      } catch (error) {
        console.error('Gagal menyinkronkan profil pengguna:', error);
        setServerVerifiedAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [fetchServerAuthMe, syncUserProfile]);

  const isAdmin = useMemo(
    () => isUserAdmin(firebaseUser, profile, serverVerifiedAdmin),
    [firebaseUser, profile, serverVerifiedAdmin]
  );

  const isSuspended = useMemo(() => isProfileSuspended(profile), [profile]);

  // 2. Subscribe to public catalog books
  useEffect(() => {
    const booksPath = 'books';
    const q = query(collection(db, booksPath), orderBy('title', 'asc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          setBooks(SEED_BOOKS);
          setCatalogEmpty(true);
        } else {
          const loaded = snapshot.docs.map((d) => d.data() as Book);
          setBooks(loaded);
          setCatalogEmpty(false);
        }
        setBooksLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, booksPath);
      }
    );
    return () => unsub();
  }, []);

  // 3. Seed default curated books into Firestore once when catalog is empty
  useEffect(() => {
    if (!authReady || !firebaseUser || !booksLoaded || !catalogEmpty || seededOnceRef.current) {
      return;
    }
    seededOnceRef.current = true;

    async function ensureSeedCatalog() {
      for (const seed of SEED_BOOKS) {
        const bookPath = `books/${seed.id}`;
        try {
          const ref = doc(db, 'books', seed.id);
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              ...seed,
              uploadedBy: firebaseUser!.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, bookPath);
        }
      }
    }

    ensureSeedCatalog();
  }, [authReady, firebaseUser, booksLoaded, catalogEmpty]);

  // 4. Subscribe to loans, notifications, and (for admins only) member directory
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const loansPath = 'loans';
    const loansQuery = isAdmin
      ? query(collection(db, loansPath), orderBy('borrowedAt', 'desc'))
      : query(
          collection(db, loansPath),
          where('userId', '==', firebaseUser.uid),
          orderBy('borrowedAt', 'desc')
        );

    const unsubLoans = onSnapshot(
      loansQuery,
      (snapshot) => {
        const nextLoans = snapshot.docs.map((d) => d.data() as Loan);
        setLoans(nextLoans);
        setReaderLoan((prev) =>
          prev ? nextLoans.find((l) => l.id === prev.id) || prev : null
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, loansPath);
      }
    );

    const notifsPath = 'notifications';
    const notifsQuery = isAdmin
      ? query(collection(db, notifsPath), orderBy('createdAt', 'desc'))
      : query(
          collection(db, notifsPath),
          where('userId', '==', firebaseUser.uid),
          orderBy('createdAt', 'desc')
        );

    const unsubNotifs = onSnapshot(
      notifsQuery,
      (snapshot) => {
        const nextNotifs = snapshot.docs.map((d) => d.data() as LibraryNotification);
        setNotifications(nextNotifs);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, notifsPath);
      }
    );

    let unsubMembers: (() => void) | undefined;
    let unsubSearchAnalytics: (() => void) | undefined;
    let unsubAdminReviews: (() => void) | undefined;
    let unsubMediaAssets: (() => void) | undefined;

    if (isAdmin) {
      const usersPath = 'users';
      const usersQuery = query(collection(db, usersPath), orderBy('createdAt', 'desc'));
      unsubMembers = onSnapshot(
        usersQuery,
        (snapshot) => {
          setMembers(snapshot.docs.map((d) => d.data() as UserProfile));
        },
        (error) => {
          console.warn('Daftar anggota tidak dapat dimuat:', error);
        }
      );
      unsubSearchAnalytics = onSnapshot(
        query(collection(db, 'searchAnalytics'), limit(150)),
        (snapshot) => {
          setSearchAnalytics(snapshot.docs.map((d) => d.data() as SearchAnalytic));
        },
        () => {}
      );
      unsubAdminReviews = onSnapshot(
        query(collection(db, 'reviews'), limit(300)),
        (snapshot) => {
          setAdminReviews(snapshot.docs.map((d) => d.data() as BookReview));
        },
        () => {}
      );
      unsubMediaAssets = onSnapshot(
        query(collection(db, 'mediaAssets'), limit(250)),
        (snapshot) => {
          const items = snapshot.docs.map((d) => d.data() as MediaAssetItem);
          items.sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));
          setMediaAssets(items);
        },
        () => {}
      );
    } else {
      setMembers([]);
      setSearchAnalytics([]);
      setAdminReviews([]);
      setMediaAssets([]);
    }

    // Phase 1 Subscriptions
    const favQuery = isAdmin
      ? query(collection(db, 'favorites'), limit(500))
      : query(collection(db, 'favorites'), where('userId', '==', firebaseUser.uid), limit(200));
    const unsubFavs = onSnapshot(
      favQuery,
      (snapshot) => {
        setFavorites(snapshot.docs.map((d) => d.data() as FavoriteItem));
        setFavoritesLoaded(true);
      },
      (err) => {
        console.warn('Favorit tidak dapat dimuat:', err);
        setFavoritesLoaded(true);
      }
    );

    const resQuery = isAdmin
      ? query(collection(db, 'reservations'), limit(300))
      : query(collection(db, 'reservations'), where('userId', '==', firebaseUser.uid), limit(100));
    const unsubRes = onSnapshot(
      resQuery,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as BookReservation);
        items.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setReservations(items);
        setReservationsLoaded(true);
      },
      (err) => {
        console.warn('Reservasi tidak dapat dimuat:', err);
        setReservationsLoaded(true);
      }
    );

    const unsubMyReviews = onSnapshot(
      query(collection(db, 'reviews'), where('userId', '==', firebaseUser.uid), limit(150)),
      (snapshot) => {
        setMyReviews(snapshot.docs.map((d) => d.data() as BookReview));
      },
      () => {}
    );

    const reportQuery = isAdmin
      ? query(collection(db, 'reviewReports'), limit(200))
      : query(
          collection(db, 'reviewReports'),
          where('reporterId', '==', firebaseUser.uid),
          limit(100)
        );
    const unsubReports = onSnapshot(
      reportQuery,
      (snapshot) => {
        setReviewReports(snapshot.docs.map((d) => d.data() as ReviewReport));
      },
      () => {}
    );

    const unsubSearchHistory = onSnapshot(
      query(
        collection(db, 'searchHistory'),
        where('userId', '==', firebaseUser.uid),
        limit(50)
      ),
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as SearchHistoryEntry);
        items.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setSearchHistory(items);
      },
      () => {}
    );

    const readingListQuery = isAdmin
      ? query(collection(db, 'readingList'), limit(500))
      : query(collection(db, 'readingList'), where('userId', '==', firebaseUser.uid), limit(200));
    const unsubReadingList = onSnapshot(
      readingListQuery,
      (snapshot) => {
        setReadingList(snapshot.docs.map((d) => d.data() as ReadingListEntry));
        setStatsLoaded(true);
      },
      () => setStatsLoaded(true)
    );

    const readingLogsQuery = isAdmin
      ? query(collection(db, 'readingLogs'), limit(500))
      : query(collection(db, 'readingLogs'), where('userId', '==', firebaseUser.uid), limit(300));
    const unsubReadingLogs = onSnapshot(
      readingLogsQuery,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as ReadingLog);
        items.sort((a, b) => b.activityDate.localeCompare(a.activityDate));
        setReadingLogs(items);
      },
      () => {}
    );

    // Phase 2 Authenticated Subscriptions
    const unsubRecPref = onSnapshot(
      doc(db, 'recommendationPrefs', firebaseUser.uid),
      (snapshot) => {
        setRecommendationPref(snapshot.exists() ? (snapshot.data() as RecommendationPref) : null);
      },
      () => {}
    );

    const chalPartQuery = isAdmin
      ? query(collection(db, 'challengeParticipants'), limit(400))
      : query(
          collection(db, 'challengeParticipants'),
          where('userId', '==', firebaseUser.uid),
          limit(100)
        );
    const unsubChalParts = onSnapshot(
      chalPartQuery,
      (snapshot) => {
        setChallengeParticipants(snapshot.docs.map((d) => d.data() as ChallengeParticipant));
      },
      () => {}
    );

    const userBadgeQuery = isAdmin
      ? query(collection(db, 'userBadges'), limit(400))
      : query(collection(db, 'userBadges'), where('userId', '==', firebaseUser.uid), limit(150));
    const unsubUserBadges = onSnapshot(
      userBadgeQuery,
      (snapshot) => {
        setUserBadges(snapshot.docs.map((d) => d.data() as UserBadge));
      },
      () => {}
    );

    const quoteLikesQuery = isAdmin
      ? query(collection(db, 'quoteLikes'), limit(400))
      : query(collection(db, 'quoteLikes'), where('userId', '==', firebaseUser.uid), limit(200));
    const unsubQuoteLikes = onSnapshot(
      quoteLikesQuery,
      (snapshot) => {
        setQuoteLikes(snapshot.docs.map((d) => d.data() as QuoteLike));
      },
      () => {}
    );

    let unsubRecEvents: (() => void) | undefined;
    if (isAdmin) {
      unsubRecEvents = onSnapshot(
        query(collection(db, 'recommendationEvents'), limit(300)),
        (snapshot) => {
          setRecEvents(snapshot.docs.map((d) => d.data() as RecommendationEvent));
        },
        () => {}
      );
    } else {
      setRecEvents([]);
    }

    return () => {
      unsubLoans();
      unsubNotifs();
      unsubFavs();
      unsubRes();
      unsubMyReviews();
      unsubReports();
      unsubSearchHistory();
      unsubReadingList();
      unsubReadingLogs();
      unsubRecPref();
      unsubChalParts();
      unsubUserBadges();
      unsubQuoteLikes();
      if (unsubMembers) unsubMembers();
      if (unsubSearchAnalytics) unsubSearchAnalytics();
      if (unsubAdminReviews) unsubAdminReviews();
      if (unsubMediaAssets) unsubMediaAssets();
      if (unsubRecEvents) unsubRecEvents();
    };
  }, [authReady, firebaseUser, isAdmin]);

  // 4c. Phase 3 User & Admin Subscriptions
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setQuizAttempts([]);
      setQuestParticipants([]);
      setXpTransactions([]);
      setMemberInventory([]);
      setMemberRooms([]);
      setShelfPrefs(null);
      setActivityLogs([]);
      return;
    }

    const qAttempts = isAdmin
      ? query(collection(db, 'quizAttempts'), limit(400))
      : query(collection(db, 'quizAttempts'), where('userId', '==', firebaseUser.uid), limit(150));
    const unsubAttempts = onSnapshot(
      qAttempts,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as QuizAttempt);
        items.sort((a, b) => toMillis(b.submittedAt) - toMillis(a.submittedAt));
        setQuizAttempts(items);
      },
      () => {}
    );

    const qQuestParts = isAdmin
      ? query(collection(db, 'questParticipants'), limit(400))
      : query(collection(db, 'questParticipants'), where('userId', '==', firebaseUser.uid), limit(150));
    const unsubQuestParts = onSnapshot(
      qQuestParts,
      (snap) => setQuestParticipants(snap.docs.map((d) => d.data() as QuestParticipant)),
      () => {}
    );

    const qXp = isAdmin
      ? query(collection(db, 'xpTransactions'), limit(500))
      : query(collection(db, 'xpTransactions'), where('userId', '==', firebaseUser.uid), limit(200));
    const unsubXp = onSnapshot(
      qXp,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as XpTransaction);
        items.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setXpTransactions(items);
      },
      () => {}
    );

    const unsubInv = onSnapshot(
      query(collection(db, 'memberInventories'), where('userId', '==', firebaseUser.uid), limit(100)),
      (snap) => setMemberInventory(snap.docs.map((d) => d.data() as MemberInventoryItem)),
      () => {}
    );

    const qRooms = isAdmin
      ? query(collection(db, 'memberReadingRooms'), limit(200))
      : query(collection(db, 'memberReadingRooms'), where('userId', '==', firebaseUser.uid), limit(5));
    const unsubRooms = onSnapshot(
      qRooms,
      (snap) => setMemberRooms(snap.docs.map((d) => d.data() as MemberReadingRoom)),
      () => {}
    );

    const unsubShelfPrefs = onSnapshot(
      doc(db, 'personalShelfPrefs', firebaseUser.uid),
      (snap) => {
        if (snap.exists()) setShelfPrefs(snap.data() as PersonalShelfPrefs);
        else setShelfPrefs(null);
      },
      () => {}
    );

    const unsubLogs = isAdmin
      ? onSnapshot(
          query(collection(db, 'adminActivityLogs'), limit(150)),
          (snap) => {
            const items = snap.docs.map((d) => d.data() as AdminActivityLog);
            items.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
            setActivityLogs(items);
          },
          () => {}
        )
      : undefined;

    return () => {
      unsubAttempts();
      unsubQuestParts();
      unsubXp();
      unsubInv();
      unsubRooms();
      unsubShelfPrefs();
      if (unsubLogs) unsubLogs();
    };
  }, [authReady, firebaseUser, isAdmin]);

  // 4d. Phase 4 User & Admin Subscriptions
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setRewardClaims([]);
      setMyRewardStreak(null);
      setMemberAchievements([]);
      return;
    }

    const qClaims = isAdmin
      ? query(collection(db, 'rewardClaims'), limit(500))
      : query(collection(db, 'rewardClaims'), where('userId', '==', firebaseUser.uid), limit(150));
    const unsubClaims = onSnapshot(
      qClaims,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as RewardClaimRecord);
        items.sort((a, b) => toMillis(b.claimedAt) - toMillis(a.claimedAt));
        setRewardClaims(items);
      },
      () => {}
    );

    const unsubStreak = onSnapshot(
      doc(db, 'memberRewardStreaks', firebaseUser.uid),
      (snap) => {
        setMyRewardStreak(snap.exists() ? (snap.data() as MemberRewardStreak) : null);
      },
      () => {}
    );

    const qAchEarned = isAdmin
      ? query(collection(db, 'memberAchievements'), limit(500))
      : query(
          collection(db, 'memberAchievements'),
          where('userId', '==', firebaseUser.uid),
          limit(150)
        );
    const unsubAchEarned = onSnapshot(
      qAchEarned,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as MemberAchievement);
        items.sort((a, b) => toMillis(b.earnedAt) - toMillis(a.earnedAt));
        setMemberAchievements(items);
      },
      () => {}
    );

    return () => {
      unsubClaims();
      unsubStreak();
      unsubAchEarned();
    };
  }, [authReady, firebaseUser, isAdmin]);

  // 4b. Public subscriptions for approved reviews, categories, search settings, and Phase 2 public data
  useEffect(() => {
    const unsubPubReviews = onSnapshot(
      query(
        collection(db, 'reviews'),
        where('moderationStatus', '==', 'approved'),
        limit(300)
      ),
      (snapshot) => {
        setPublicReviews(snapshot.docs.map((d) => d.data() as BookReview));
      },
      () => {}
    );

    const unsubCategories = onSnapshot(
      query(collection(db, 'categories'), limit(50)),
      (snapshot) => {
        if (snapshot.empty) {
          setCategories(DEFAULT_CATEGORIES);
        } else {
          const items = snapshot.docs.map((d) => d.data() as CategoryConfig);
          items.sort((a, b) => a.name.localeCompare(b.name, 'id'));
          setCategories(items);
        }
      },
      () => {}
    );

    const unsubSettings = onSnapshot(
      doc(db, 'searchSettings', 'config'),
      (snapshot) => {
        if (snapshot.exists()) {
          setSearchSettings(snapshot.data() as SearchSettings);
        }
      },
      () => {}
    );

    const unsubRecs = onSnapshot(
      query(collection(db, 'recommendations'), limit(100)),
      (snapshot) => {
        setRecommendations(snapshot.docs.map((d) => d.data() as BookRecommendation));
      },
      () => {}
    );

    const unsubChals = onSnapshot(
      query(collection(db, 'challenges'), limit(100)),
      (snapshot) => {
        setRawChallenges(snapshot.docs.map((d) => d.data() as ReadingChallenge));
        setChallengesLoaded(true);
      },
      () => setChallengesLoaded(true)
    );

    const unsubBadges = onSnapshot(
      query(collection(db, 'badges'), limit(100)),
      (snapshot) => {
        setRawBadges(snapshot.docs.map((d) => d.data() as BadgeDefinition));
        setBadgesLoaded(true);
      },
      () => setBadgesLoaded(true)
    );

    const unsubQuotes = onSnapshot(
      query(collection(db, 'quotes'), limit(100)),
      (snapshot) => {
        setRawQuotes(snapshot.docs.map((d) => d.data() as DailyQuote));
        setQuotesLoaded(true);
      },
      () => setQuotesLoaded(true)
    );

    const unsubBow = onSnapshot(
      query(collection(db, 'bookOfWeeks'), limit(50)),
      (snapshot) => {
        setRawBookOfWeeks(snapshot.docs.map((d) => d.data() as BookOfTheWeek));
        setBookOfWeeksLoaded(true);
      },
      () => setBookOfWeeksLoaded(true)
    );

    // Phase 3 Public Collections
    const unsubQuizzes = onSnapshot(
      query(collection(db, 'quizzes'), limit(100)),
      (s) => setRawQuizzes(s.docs.map((d) => d.data() as LiteracyQuiz)),
      () => {}
    );
    const unsubQuests = onSnapshot(
      query(collection(db, 'quests'), limit(100)),
      (s) => setRawQuests(s.docs.map((d) => d.data() as ReadingQuest)),
      () => {}
    );
    const unsubLevels = onSnapshot(
      query(collection(db, 'levelConfigs'), limit(40)),
      (s) => setRawLevels(s.docs.map((d) => d.data() as LevelConfig)),
      () => {}
    );
    const unsubXpRules = onSnapshot(
      query(collection(db, 'xpRules'), limit(30)),
      (s) => setRawXpRules(s.docs.map((d) => d.data() as XpRuleConfig)),
      () => {}
    );
    const unsubDecos = onSnapshot(
      query(collection(db, 'roomDecorations'), limit(100)),
      (s) => setRawDecorations(s.docs.map((d) => d.data() as RoomDecorationItem)),
      () => {}
    );
    const unsubThemes = onSnapshot(
      query(collection(db, 'roomThemes'), limit(30)),
      (s) => setRawRoomThemes(s.docs.map((d) => d.data() as RoomTheme)),
      () => {}
    );
    const unsubShelfCfg = onSnapshot(
      doc(db, 'shelfConfigs', 'default'),
      (s) => {
        if (s.exists()) setShelfConfig(s.data() as ShelfConfig);
      },
      () => {}
    );

    // Phase 4 Public Collections (Daily Rewards, Achievements, 3D Digital Twin)
    const unsubDrSettings = onSnapshot(
      doc(db, 'dailyRewardSettings', 'default'),
      (s) => {
        if (s.exists()) setRawDailyRewardSettings(s.data() as DailyRewardSettings);
      },
      () => {}
    );
    const unsubDrRewards = onSnapshot(
      query(collection(db, 'dailyRewards'), limit(60)),
      (s) => setRawDailyRewards(s.docs.map((d) => d.data() as DailyRewardDefinition)),
      () => {}
    );
    const unsubAchievements = onSnapshot(
      query(collection(db, 'achievements'), limit(120)),
      (s) => setRawAchievements(s.docs.map((d) => d.data() as AchievementDefinition)),
      () => {}
    );
    const unsubBuildings = onSnapshot(
      query(collection(db, 'buildings'), limit(20)),
      (s) => setRawBuildings(s.docs.map((d) => d.data() as LibraryBuilding)),
      () => {}
    );
    const unsubFloors = onSnapshot(
      query(collection(db, 'buildingFloors'), limit(40)),
      (s) => setRawBuildingFloors(s.docs.map((d) => d.data() as BuildingFloor)),
      () => {}
    );
    const unsubRooms = onSnapshot(
      query(collection(db, 'buildingRooms'), limit(120)),
      (s) => setRawBuildingRooms(s.docs.map((d) => d.data() as BuildingRoom)),
      () => {}
    );
    const unsubFacilities = onSnapshot(
      query(collection(db, 'buildingFacilities'), limit(120)),
      (s) => setRawBuildingFacilities(s.docs.map((d) => d.data() as BuildingFacility)),
      () => {}
    );
    const unsubShelves = onSnapshot(
      query(collection(db, 'bookshelves'), limit(200)),
      (s) => setRawBookshelves(s.docs.map((d) => d.data() as LibraryBookshelf)),
      () => {}
    );
    const unsubShelfLinks = onSnapshot(
      query(collection(db, 'bookshelfBooks'), limit(500)),
      (s) => setRawBookshelfLinks(s.docs.map((d) => d.data() as BookshelfBookLink)),
      () => {}
    );
    const unsubBuildingAssets = onSnapshot(
      query(collection(db, 'buildingAssets'), limit(100)),
      (s) => setBuildingAssets(s.docs.map((d) => d.data() as BuildingAssetItem)),
      () => {}
    );
    const unsubHomeAppearance = onSnapshot(
      doc(db, 'homeAppearance', 'default'),
      (s) => {
        if (s.exists()) setRawHomeAppearance(s.data() as HomeAppearanceSettings);
      },
      () => {}
    );
    const unsubSiteBranding = onSnapshot(
      doc(db, 'siteBranding', 'default'),
      (s) => {
        if (s.exists()) setRawSiteBranding(s.data() as SiteBrandingSettings);
      },
      () => {}
    );

    return () => {
      unsubPubReviews();
      unsubCategories();
      unsubSettings();
      unsubRecs();
      unsubChals();
      unsubBadges();
      unsubQuotes();
      unsubBow();
      unsubQuizzes();
      unsubQuests();
      unsubLevels();
      unsubXpRules();
      unsubDecos();
      unsubThemes();
      unsubShelfCfg();
      unsubDrSettings();
      unsubDrRewards();
      unsubAchievements();
      unsubBuildings();
      unsubFloors();
      unsubRooms();
      unsubFacilities();
      unsubShelves();
      unsubShelfLinks();
      unsubBuildingAssets();
      unsubHomeAppearance();
      unsubSiteBranding();
    };
  }, []);

  // 5. Clock tick for live due countdowns & overdue detection
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 10000);
    return () => window.clearInterval(timer);
  }, []);

  // 6. Automatic Overdue Notification Engine
  useEffect(() => {
    if (!authReady || !firebaseUser || isSuspended) return;

    const todayKey = new Date(nowMs).toISOString().slice(0, 10);

    async function runOverdueAutomation() {
      for (const loan of loans) {
        if (loan.status === 'returned') continue;

        const detail = hitungDetailTenggat(loan.dueAt, nowMs);

        // A. Overdue detection -> auto mark loan overdue + send automatic notification
        if (detail.isOverdue) {
          const autoNotifId = `auto_overdue_${loan.id}_${todayKey.replace(/-/g, '')}`;
          const alreadyExists = notifications.some((n) => n.id === autoNotifId);

          if (loan.status === 'active' && !processingNotifsRef.current.has(`status_${loan.id}`)) {
            processingNotifsRef.current.add(`status_${loan.id}`);
            const loanPath = `loans/${loan.id}`;
            try {
              await updateDoc(doc(db, 'loans', loan.id), {
                status: 'overdue',
                lastNotifiedAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } catch (error) {
              handleFirestoreError(error, OperationType.UPDATE, loanPath);
            } finally {
              processingNotifsRef.current.delete(`status_${loan.id}`);
            }
          }

          if (!alreadyExists && !processingNotifsRef.current.has(autoNotifId)) {
            processingNotifsRef.current.add(autoNotifId);
            const notifPath = `notifications/${autoNotifId}`;
            try {
              const notifSnap = await getDoc(doc(db, 'notifications', autoNotifId));
              if (!notifSnap.exists()) {
                await setDoc(doc(db, 'notifications', autoNotifId), {
                  id: autoNotifId,
                  userId: loan.userId,
                  userEmail: loan.userEmail,
                  userName: loan.userName,
                  loanId: loan.id,
                  bookId: loan.bookId,
                  bookTitle: loan.bookTitle,
                  type: 'overdue_auto',
                  title: `Pengembalian Terlambat: ${loan.bookTitle}`,
                  message: `Pinjaman buku "${loan.bookTitle}" telah melewati tenggat pengembalian (${detail.overdueLabel}). Mohon segera kembalikan melalui Rak Pinjaman agar salinan tersedia untuk anggota lain.`,
                  overdueDays: detail.overdueDays,
                  isRead: false,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });

                if (loan.userId === firebaseUser!.uid) {
                  setBannerMessage({
                    type: 'error',
                    text: `Notifikasi otomatis: Pinjaman "${loan.bookTitle}" telah melewati tenggat (${detail.overdueLabel}).`,
                  });
                }
              }
            } catch (error) {
              handleFirestoreError(error, OperationType.WRITE, notifPath);
            } finally {
              processingNotifsRef.current.delete(autoNotifId);
            }
          }
        } else if (detail.isDueSoon) {
          // B. Approaching deadline (< 24h) -> send gentle automatic reminder once per loan
          const dueSoonId = `auto_duesoon_${loan.id}`;
          const alreadyExists = notifications.some((n) => n.id === dueSoonId);
          if (!alreadyExists && !processingNotifsRef.current.has(dueSoonId)) {
            processingNotifsRef.current.add(dueSoonId);
            const notifPath = `notifications/${dueSoonId}`;
            try {
              const notifSnap = await getDoc(doc(db, 'notifications', dueSoonId));
              if (!notifSnap.exists()) {
                await setDoc(doc(db, 'notifications', dueSoonId), {
                  id: dueSoonId,
                  userId: loan.userId,
                  userEmail: loan.userEmail,
                  userName: loan.userName,
                  loanId: loan.id,
                  bookId: loan.bookId,
                  bookTitle: loan.bookTitle,
                  type: 'due_soon',
                  title: `Pengingat Tenggat: ${loan.bookTitle}`,
                  message: `Masa pinjam buku "${loan.bookTitle}" akan berakhir (${detail.overdueLabel}). Silakan selesaikan bacaan Anda atau kembalikan tepat waktu.`,
                  overdueDays: 0,
                  isRead: false,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
            } catch (error) {
              handleFirestoreError(error, OperationType.WRITE, notifPath);
            } finally {
              processingNotifsRef.current.delete(dueSoonId);
            }
          }
        }
      }
    }

    runOverdueAutomation();
  }, [authReady, firebaseUser, isSuspended, loans, notifications, nowMs]);

  // Dual-Role Authentication Handlers
  const finalizeAdminCheck = useCallback(
    async (user: User): Promise<boolean> => {
      await user.getIdToken(true);
      const [loadedProfile, serverMe] = await Promise.all([
        syncUserProfile(user, { touchLastLogin: true }),
        fetchServerAuthMe(user),
      ]);

      const verifiedAdmin =
        Boolean(serverMe && serverMe.role === 'admin' && serverMe.status !== 'suspended') ||
        isUserAdmin(user, loadedProfile, false);

      if (loadedProfile?.status === 'suspended' || serverMe?.status === 'suspended') {
        await signOut(auth);
        setFirebaseUser(null);
        setProfile(null);
        setServerVerifiedAdmin(false);
        setAuthError('Akun administrator ini sedang ditangguhkan.');
        return false;
      }

      if (!verifiedAdmin) {
        await signOut(auth);
        setFirebaseUser(null);
        setProfile(null);
        setServerVerifiedAdmin(false);

        if (
          !user.emailVerified &&
          (loadedProfile?.role === 'admin' ||
            user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase())
        ) {
          setAuthError(
            'Email administrator belum terverifikasi. Periksa kotak masuk email Anda untuk memverifikasi akun sebelum masuk ke Portal Admin.'
          );
        } else {
          setAuthError(
            'Akses ditolak. Akun ini terdaftar sebagai Anggota (Member), bukan Administrator. Silakan masuk melalui halaman Login Anggota.'
          );
        }
        return false;
      }

      setFirebaseUser(user);
      setProfile(loadedProfile);
      setServerVerifiedAdmin(true);
      setBannerMessage({
        type: 'success',
        text: 'Berhasil masuk ke Dashboard Administrator.',
      });
      navigate('admin');
      return true;
    },
    [fetchServerAuthMe, navigate, syncUserProfile]
  );

  const handleMemberLogin = async (email: string, password: string) => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthInfo(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const [loadedProfile, serverMe] = await Promise.all([
        syncUserProfile(cred.user, { touchLastLogin: true }),
        fetchServerAuthMe(cred.user),
      ]);
      setFirebaseUser(cred.user);
      setProfile(loadedProfile);
      setServerVerifiedAdmin(
        Boolean(serverMe && serverMe.role === 'admin' && serverMe.status !== 'suspended')
      );
      setBannerMessage({
        type: 'success',
        text: `Selamat datang kembali, ${loadedProfile?.displayName || cred.user.email}.`,
      });
      navigate('dashboard');
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleMemberRegister = async (
    displayName: string,
    email: string,
    password: string
  ) => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthInfo(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName });
      const createdProfile = await syncUserProfile(cred.user, {
        displayNameOverride: displayName,
        forceMemberOnCreate: true,
      });

      let verificationSent = false;
      try {
        await sendEmailVerification(cred.user);
        verificationSent = true;
      } catch {
        // Non-blocking if email rate limit is hit
      }

      setFirebaseUser(cred.user);
      setProfile(createdProfile);
      setServerVerifiedAdmin(false);
      setBannerMessage({
        type: 'success',
        text: verificationSent
          ? 'Pendaftaran berhasil sebagai Anggota. Tautan verifikasi email telah dikirim ke kotak masuk Anda.'
          : 'Pendaftaran berhasil sebagai Anggota. Anda dapat mengirim ulang verifikasi email dari halaman Profil.',
      });
      navigate('dashboard');
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogin = async (email: string, password: string) => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthInfo(null);
    pendingAdminLoginRef.current = true;
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      await finalizeAdminCheck(cred.user);
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      pendingAdminLoginRef.current = false;
      setAuthBusy(false);
      setAuthReady(true);
    }
  };

  const handleGoogleLogin = async (intent: 'member' | 'admin') => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthInfo(null);
    if (intent === 'admin') {
      pendingAdminLoginRef.current = true;
    }
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (intent === 'admin') {
        await finalizeAdminCheck(cred.user);
      } else {
        const [loadedProfile, serverMe] = await Promise.all([
          syncUserProfile(cred.user, { touchLastLogin: true }),
          fetchServerAuthMe(cred.user),
        ]);
        const adminActive = Boolean(
          serverMe && serverMe.role === 'admin' && serverMe.status !== 'suspended'
        );
        setFirebaseUser(cred.user);
        setProfile(loadedProfile);
        setServerVerifiedAdmin(adminActive);
        setBannerMessage({
          type: 'success',
          text: 'Berhasil masuk ke Tatang Lib.',
        });
        navigate(
          isUserAdmin(cred.user, loadedProfile, adminActive) ? 'admin' : 'dashboard'
        );
      }
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      pendingAdminLoginRef.current = false;
      setAuthBusy(false);
      setAuthReady(true);
    }
  };

  const handleResetPassword = async (email: string) => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthInfo(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthInfo(
        'Tautan atur ulang kata sandi telah dikirim apabila alamat email tersebut terdaftar.'
      );
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      setBannerMessage({
        type: 'success',
        text: `Tautan verifikasi baru telah dikirim ke ${auth.currentUser.email}.`,
      });
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: mapAuthError(err),
      });
    }
  };

  const handleUpdateProfile = async (data: {
    displayName: string;
    phone: string;
    institution: string;
    bio: string;
  }) => {
    if (!firebaseUser) return;
    const userPath = `users/${firebaseUser.uid}`;
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        displayName: data.displayName,
        phone: data.phone,
        institution: data.institution,
        bio: data.bio,
        updatedAt: serverTimestamp(),
      });
      await updateProfile(firebaseUser, { displayName: data.displayName }).catch(() => {});
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: data.displayName,
              phone: data.phone,
              institution: data.institution,
              bio: data.bio,
            }
          : prev
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  };

  const handleChangePassword = async (currentPassword: string, newPassword: string) => {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('Sesi pengguna tidak valid.');
    }
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setServerVerifiedAdmin(false);
    setProfile(null);
    setLoans([]);
    setNotifications([]);
    setMembers([]);
    setFavorites([]);
    setReservations([]);
    setMyReviews([]);
    setAdminReviews([]);
    setReviewReports([]);
    setSearchHistory([]);
    setSearchAnalytics([]);
    setReadingList([]);
    setReadingLogs([]);
    setRecommendationPref(null);
    setRecEvents([]);
    setChallengeParticipants([]);
    setUserBadges([]);
    setQuoteLikes([]);
    setDetailBookId(null);
    setReaderLoan(null);
    setBorrowTarget(null);
    setBannerMessage({ type: 'info', text: 'Anda telah keluar dari akun Tatang Lib.' });
    navigate('katalog');
  };

  // Circulation Handlers
  const handleBorrowBook = async (book: Book, durationMinutes: number) => {
    if (!firebaseUser) {
      setBorrowTarget(null);
      setBannerMessage({
        type: 'info',
        text: 'Silakan masuk atau daftar sebagai anggota terlebih dahulu untuk meminjam buku.',
      });
      navigate('login');
      return;
    }

    if (isSuspended) {
      setBorrowTarget(null);
      setBannerMessage({
        type: 'error',
        text: 'Akun Anda sedang ditangguhkan oleh administrator sehingga tidak dapat meminjam buku baru.',
      });
      return;
    }

    setBorrowing(true);
    const loanId = `loan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      // Ensure seeded book exists in Firestore before creating batch
      const bookRef = doc(db, 'books', book.id);
      const bookSnap = await getDoc(bookRef);
      if (!bookSnap.exists()) {
        await setDoc(bookRef, {
          ...book,
          uploadedBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const freshBookSnap = await getDoc(bookRef);
      const freshBook = (freshBookSnap.data() as Book) || book;
      if (freshBook.availableCopies < 1) {
        throw new Error('Maaf, seluruh salinan buku ini sedang dipinjam.');
      }

      const dueDate = new Date(Date.now() + durationMinutes * 60 * 1000);
      const batch = writeBatch(db);
      const loanRef = doc(db, 'loans', loanId);
      const loanPayload = {
        id: loanId,
        bookId: freshBook.id,
        bookTitle: freshBook.title,
        bookAuthor: freshBook.author,
        bookCoverUrl: freshBook.coverUrl,
        pdfFileId: freshBook.pdfFileId,
        userId: firebaseUser.uid,
        userName: profile?.displayName || firebaseUser.displayName || 'Anggota',
        userEmail: firebaseUser.email || 'anggota@pustaka.local',
        status: 'active' as const,
        lastReadPage: 1,
        borrowedAt: serverTimestamp(),
        dueAt: Timestamp.fromDate(dueDate),
        updatedAt: serverTimestamp(),
      };

      batch.set(loanRef, loanPayload);
      batch.update(bookRef, {
        availableCopies: freshBook.availableCopies - 1,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      setBorrowTarget(null);
      setBannerMessage({
        type: 'success',
        text: `Buku "${freshBook.title}" berhasil dipinjam. Pembaca PDF dibuka untuk Anda.`,
      });

      const optimisticLoan: Loan = {
        ...loanPayload,
        borrowedAt: Timestamp.now(),
        dueAt: Timestamp.fromDate(dueDate),
        updatedAt: Timestamp.now(),
      };
      setReaderLoan(optimisticLoan);
    } catch (error) {
      if (error instanceof Error && error.message.includes('salinan')) {
        setBannerMessage({ type: 'error', text: error.message });
      } else {
        handleFirestoreError(error, OperationType.WRITE, `loans/${loanId}`);
      }
    } finally {
      setBorrowing(false);
    }
  };

  const handleReturnBook = async (loan: Loan) => {
    if (isSuspended && !isAdmin) {
      setBannerMessage({
        type: 'error',
        text: 'Akun Anda sedang ditangguhkan. Hubungi administrator untuk menyelesaikan pengembalian.',
      });
      return;
    }

    const loanPath = `loans/${loan.id}`;
    try {
      const bookRef = doc(db, 'books', loan.bookId);
      const bookSnap = await getDoc(bookRef);

      const batch = writeBatch(db);
      batch.update(doc(db, 'loans', loan.id), {
        status: 'returned',
        returnedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (bookSnap.exists()) {
        const currentBook = bookSnap.data() as Book;
        if (currentBook.availableCopies < currentBook.totalCopies) {
          batch.update(bookRef, {
            availableCopies: currentBook.availableCopies + 1,
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
      setBannerMessage({
        type: 'success',
        text: `Terima kasih, buku "${loan.bookTitle}" telah dikembalikan ke perpustakaan.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, loanPath);
    }
  };

  const handleSaveReadProgress = useCallback(async (loanId: string, page: number) => {
    const loanPath = `loans/${loanId}`;
    try {
      await updateDoc(doc(db, 'loans', loanId), {
        lastReadPage: page,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, loanPath);
    }
  }, []);

  const handleMarkNotifRead = async (notifId: string) => {
    const notifPath = `notifications/${notifId}`;
    try {
      await updateDoc(doc(db, 'notifications', notifId), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, notifPath);
    }
  };

  const handleMarkAllNotifsRead = async () => {
    const unread = myNotifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, 'notifications', n.id), {
          isRead: true,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'notifications');
    }
  };

  // Admin Handlers
  const handleCreateBook = async (newBook: Omit<Book, 'createdAt' | 'updatedAt'>) => {
    const bookPath = `books/${newBook.id}`;
    try {
      await setDoc(doc(db, 'books', newBook.id), {
        ...newBook,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, bookPath);
    }
  };

  const handleUpdateBook = async (book: Book, updates: Partial<Book>) => {
    const bookPath = `books/${book.id}`;
    const bookRef = doc(db, 'books', book.id);
    try {
      const snap = await getDoc(bookRef);
      if (!snap.exists()) {
        await setDoc(bookRef, {
          ...book,
          ...updates,
          uploadedBy: book.uploadedBy || firebaseUser?.uid || 'admin',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(bookRef, {
          ...updates,
          updatedAt: serverTimestamp(),
        });
      }
      await logAdminActivity(
        'update_book',
        'books',
        book.id,
        `Memperbarui data/sampul buku "${updates.title || book.title}"`
      );
      setBannerMessage({
        type: 'success',
        text: `Data koleksi "${updates.title || book.title}" berhasil diperbarui.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, bookPath);
    }
  };

  const handleUpdateBookCopies = async (book: Book, delta: number) => {
    const nextTotal = Math.max(1, book.totalCopies + delta);
    const nextAvail = Math.min(nextTotal, Math.max(0, book.availableCopies + delta));
    const bookPath = `books/${book.id}`;
    const bookRef = doc(db, 'books', book.id);
    try {
      const snap = await getDoc(bookRef);
      if (!snap.exists()) {
        await setDoc(bookRef, {
          ...book,
          totalCopies: nextTotal,
          availableCopies: nextAvail,
          uploadedBy: book.uploadedBy || firebaseUser?.uid || 'admin',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(bookRef, {
          totalCopies: nextTotal,
          availableCopies: nextAvail,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, bookPath);
    }
  };

  const handleDeleteBook = async (book: Book) => {
    const bookPath = `books/${book.id}`;
    try {
      await deleteDoc(doc(db, 'books', book.id));
      const token = await auth.currentUser?.getIdToken();
      if (token && !book.isSeeded) {
        await fetch(`/api/pdfs/${encodeURIComponent(book.pdfFileId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      }
      setBannerMessage({ type: 'info', text: `Koleksi "${book.title}" telah dihapus.` });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, bookPath);
    }
  };

  const handleUpdateMemberStatus = async (member: UserProfile, nextStatus: AccountStatus) => {
    const userPath = `users/${member.uid}`;
    try {
      await updateDoc(doc(db, 'users', member.uid), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  };

  const handleUpdateMemberRole = async (member: UserProfile, nextRole: UserRole) => {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      throw new Error('Sesi administrator tidak valid.');
    }

    const res = await fetch(`/api/admin/members/${encodeURIComponent(member.uid)}/role`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: nextRole }),
    });

    const payload = (await res.json().catch(() => ({}))) as {
      updated?: boolean;
      mode?: string;
      error?: string;
    };

    if (!res.ok) {
      throw new Error(payload.error || 'Gagal memperbarui peran pengguna di server.');
    }

    // When Admin SDK service account credentials are not set (e.g. preview Starter tier),
    // update the Firestore profile role directly as a verified admin.
    if (payload.mode === 'firestore_rules_only') {
      const userPath = `users/${member.uid}`;
      try {
        await updateDoc(doc(db, 'users', member.uid), {
          role: nextRole,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    }
  };

  const handleSimulateOverdue = async (loan: Loan) => {
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const loanPath = `loans/${loan.id}`;
    const notifId = `sim_overdue_${loan.id}_${Date.now()}`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'loans', loan.id), {
        dueAt: Timestamp.fromDate(twoDaysAgo),
        status: 'overdue',
        lastNotifiedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: loan.userId,
        userEmail: loan.userEmail,
        userName: loan.userName,
        loanId: loan.id,
        bookId: loan.bookId,
        bookTitle: loan.bookTitle,
        type: 'overdue_auto',
        title: `Pengembalian Terlambat: ${loan.bookTitle}`,
        message: `Pinjaman buku "${loan.bookTitle}" telah melewati batas pengembalian selama 2 hari. Mohon segera kembalikan melalui Rak Pinjaman.`,
        overdueDays: 2,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setBannerMessage({
        type: 'info',
        text: `Simulasi keterlambatan dijalankan dan notifikasi otomatis dikirim ke ${loan.userName}.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, loanPath);
    }
  };

  const handleSendManualReminder = async (loan: Loan) => {
    const detail = hitungDetailTenggat(loan.dueAt, nowMs);
    const notifId = `admin_rem_${loan.id}_${Date.now()}`;
    const notifPath = `notifications/${notifId}`;
    try {
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: loan.userId,
        userEmail: loan.userEmail,
        userName: loan.userName,
        loanId: loan.id,
        bookId: loan.bookId,
        bookTitle: loan.bookTitle,
        type: 'admin_reminder',
        title: `Pengingat Admin: ${loan.bookTitle}`,
        message: detail.isOverdue
          ? `Pustakawan mengingatkan bahwa buku "${loan.bookTitle}" sudah ${detail.overdueLabel}. Silakan segera lakukan pengembalian.`
          : `Pustakawan mengingatkan bahwa buku "${loan.bookTitle}" memiliki jadwal pengembalian pada ${formatTanggalId(loan.dueAt, true)}.`,
        overdueDays: detail.overdueDays,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setBannerMessage({
        type: 'success',
        text: `Pengingat manual terkirim ke ${loan.userName}.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, notifPath);
    }
  };

  /* =====================================================================
   * PHASE 1 HANDLERS (FITUR 1–5)
   * ===================================================================== */
  const ensureBookInFirestore = useCallback(
    async (book: Book) => {
      if (!firebaseUser) return;
      const ref = doc(db, 'books', book.id);
      const snap = await getDoc(ref);
      if (!snap.exists() && book.isSeeded) {
        await setDoc(ref, {
          ...book,
          uploadedBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    },
    [firebaseUser]
  );

  // 1. Favorites
  const handleToggleFavorite = async (book: Book | FavoriteItem) => {
    if (!firebaseUser) {
      navigate('login');
      return;
    }
    if (isSuspended) {
      setBannerMessage({
        type: 'error',
        text: 'Akun Anda sedang ditangguhkan sehingga tidak dapat mengubah favorit.',
      });
      return;
    }
    const bookId = 'bookId' in book ? book.bookId : book.id;
    const favId = `${firebaseUser.uid}_${bookId}`;
    const favRef = doc(db, 'favorites', favId);
    const exists = favorites.some((f) => f.id === favId);

    try {
      if (exists) {
        await deleteDoc(favRef);
        setBannerMessage({ type: 'info', text: 'Buku dihapus dari Koleksi Favorit.' });
      } else {
        const fullBook = books.find((b) => b.id === bookId);
        if (!fullBook) return;
        await ensureBookInFirestore(fullBook);
        await setDoc(favRef, {
          id: favId,
          userId: firebaseUser.uid,
          bookId: fullBook.id,
          bookTitle: fullBook.title.slice(0, 200),
          bookAuthor: fullBook.author.slice(0, 120),
          bookCategory: fullBook.category.slice(0, 80),
          bookCoverUrl: fullBook.coverUrl.slice(0, 500),
          createdAt: serverTimestamp(),
        });
        setBannerMessage({ type: 'success', text: `"${fullBook.title}" ditambahkan ke Favorit.` });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `favorites/${favId}`);
    }
  };

  // 2. Reservations
  const handleCreateReservation = async (book: Book, notes: string) => {
    if (!firebaseUser) {
      navigate('login');
      return;
    }
    if (isSuspended) {
      throw new Error('Akun Anda sedang ditangguhkan sehingga tidak dapat mengajukan reservasi.');
    }
    const activeCheck = await getDocs(
      query(
        collection(db, 'reservations'),
        where('userId', '==', firebaseUser.uid),
        where('bookId', '==', book.id),
        limit(10)
      )
    );
    const hasActive = activeCheck.docs.some((d) =>
      ['pending', 'approved', 'queued', 'ready'].includes((d.data() as BookReservation).status)
    );
    if (hasActive) {
      throw new Error('Anda sudah memiliki reservasi aktif untuk buku ini.');
    }

    await ensureBookInFirestore(book);
    const resId = `res_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const payload: Record<string, unknown> = {
      id: resId,
      bookId: book.id,
      bookTitle: book.title.slice(0, 200),
      bookAuthor: book.author.slice(0, 120),
      bookCoverUrl: book.coverUrl.slice(0, 500),
      userId: firebaseUser.uid,
      userName: (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120),
      userEmail: firebaseUser.email || 'anggota@pustaka.local',
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (notes) payload.notes = notes.slice(0, 400);

    await setDoc(doc(db, 'reservations', resId), payload);
    setBannerMessage({
      type: 'success',
      text: `Permintaan reservasi "${book.title}" berhasil dikirim.`,
    });
  };

  const handleCancelReservation = async (reservation: BookReservation) => {
    if (!firebaseUser) return;
    await updateDoc(doc(db, 'reservations', reservation.id), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    setBannerMessage({ type: 'info', text: `Reservasi "${reservation.bookTitle}" dibatalkan.` });
  };

  const handleAdminUpdateReservation = async (
    reservation: BookReservation,
    updates: {
      status: ReservationStatus;
      queuePosition?: number;
      pickupDeadline?: string;
      adminNote?: string;
    }
  ) => {
    const payload: Record<string, unknown> = {
      status: updates.status,
      updatedAt: serverTimestamp(),
    };
    if (updates.status === 'queued' && updates.queuePosition) {
      payload.queuePosition = updates.queuePosition;
    }
    if (updates.pickupDeadline) {
      payload.pickupDeadline = Timestamp.fromDate(new Date(updates.pickupDeadline));
    }
    if (updates.adminNote) {
      payload.adminNote = updates.adminNote.slice(0, 400);
    }

    const notifId = `res_notif_${reservation.id}_${Date.now()}`;
    const label = RESERVATION_STATUS_META[updates.status].label;
    const messageParts = [
      `Status reservasi buku "${reservation.bookTitle}" diperbarui menjadi: ${label}.`,
    ];
    if (updates.status === 'queued' && updates.queuePosition) {
      messageParts.push(`Posisi antrean Anda: #${updates.queuePosition}.`);
    }
    if (updates.pickupDeadline) {
      messageParts.push(`Batas pengambilan: ${formatTanggalId(new Date(updates.pickupDeadline), true)}.`);
    }
    if (updates.adminNote) {
      messageParts.push(`Catatan: ${updates.adminNote}`);
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'reservations', reservation.id), payload);
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: reservation.userId,
      userEmail: reservation.userEmail,
      userName: reservation.userName,
      reservationId: reservation.id,
      bookId: reservation.bookId,
      bookTitle: reservation.bookTitle,
      type: 'reservation_update',
      title: `Reservasi ${label}: ${reservation.bookTitle}`.slice(0, 160),
      message: messageParts.join(' ').slice(0, 600),
      overdueDays: 0,
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    setBannerMessage({
      type: 'success',
      text: `Status reservasi "${reservation.bookTitle}" diperbarui ke ${label} dan anggota diberi notifikasi.`,
    });
  };

  // 3. Reviews & Reports
  const handleSaveReview = async (
    book: Book,
    rating: number,
    comment: string,
    isEdit: boolean
  ) => {
    if (!firebaseUser) return;
    await ensureBookInFirestore(book);
    const reviewId = `${firebaseUser.uid}_${book.id}`;
    const ref = doc(db, 'reviews', reviewId);
    const userName = (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120);
    if (isEdit) {
      await updateDoc(ref, {
        rating: Math.min(5, Math.max(1, Math.round(rating))),
        comment: comment.slice(0, 1200),
        userName,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: reviewId,
        bookId: book.id,
        bookTitle: book.title.slice(0, 200),
        userId: firebaseUser.uid,
        userName,
        rating: Math.min(5, Math.max(1, Math.round(rating))),
        comment: comment.slice(0, 1200),
        moderationStatus: 'approved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  };

  const handleDeleteReview = async (review: BookReview) => {
    await deleteDoc(doc(db, 'reviews', review.id));
    setBannerMessage({ type: 'info', text: 'Ulasan berhasil dihapus.' });
  };

  const handleReportReview = async (
    review: BookReview,
    reason: string,
    details: string
  ) => {
    if (!firebaseUser) return;
    const reportId = `${firebaseUser.uid}_${review.id}`;
    const payload: Record<string, unknown> = {
      id: reportId,
      reviewId: review.id,
      bookId: review.bookId,
      bookTitle: review.bookTitle.slice(0, 200),
      reporterId: firebaseUser.uid,
      reporterName: (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120),
      reason: reason.slice(0, 80),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (details) payload.details = details.slice(0, 400);
    await setDoc(doc(db, 'reviewReports', reportId), payload);
  };

  const handleAdminModerateReview = async (
    review: BookReview,
    status: ReviewModerationStatus,
    note?: string
  ) => {
    const payload: Record<string, unknown> = {
      moderationStatus: status,
      updatedAt: serverTimestamp(),
    };
    if (note) payload.moderationNote = note.slice(0, 300);
    await updateDoc(doc(db, 'reviews', review.id), payload);
    setBannerMessage({ type: 'success', text: 'Status moderasi ulasan diperbarui.' });
  };

  const handleAdminResolveReport = async (
    report: ReviewReport,
    status: ReportStatus,
    note?: string
  ) => {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (note) payload.adminNote = note.slice(0, 300);
    await updateDoc(doc(db, 'reviewReports', report.id), payload);
    setBannerMessage({ type: 'success', text: 'Laporan ulasan telah diproses.' });
  };

  // 4. Advanced Search History, Analytics & Categories
  const handleSubmitSearch = async (overrideQuery?: string) => {
    const term = (overrideQuery ?? searchFilters.query).trim();
    if (!term || !firebaseUser) return;
    const computedResults = filterAndSortBooks(
      books,
      { ...searchFilters, query: term },
      ratingSummaryByBookId,
      popularityByBookId
    ).length;

    const historyId = `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const summary = summarizeFilters(searchFilters);
    const histPayload: Record<string, unknown> = {
      id: historyId,
      userId: firebaseUser.uid,
      queryText: term.slice(0, 160),
      resultCount: computedResults,
      createdAt: serverTimestamp(),
    };
    if (summary) histPayload.filtersSummary = summary;
    setDoc(doc(db, 'searchHistory', historyId), histPayload).catch(() => {});

    // Anonymous aggregate keyword analytics
    const termId = normalizeTermId(term);
    const analyticRef = doc(db, 'searchAnalytics', termId);
    try {
      const snap = await getDoc(analyticRef);
      if (!snap.exists()) {
        await setDoc(analyticRef, {
          id: termId,
          term: term.toLowerCase().slice(0, 120),
          searchCount: 1,
          zeroResultCount: computedResults === 0 ? 1 : 0,
          lastResultCount: computedResults,
          lastSearchedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(analyticRef, {
          searchCount: increment(1),
          zeroResultCount: computedResults === 0 ? increment(1) : snap.data().zeroResultCount || 0,
          lastResultCount: computedResults,
          lastSearchedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking analytics
    }
  };

  const handleDeleteSearchHistoryItem = async (id: string) => {
    await deleteDoc(doc(db, 'searchHistory', id));
  };

  const handleClearSearchHistory = async () => {
    if (searchHistory.length === 0) return;
    const batch = writeBatch(db);
    searchHistory.forEach((h) => batch.delete(doc(db, 'searchHistory', h.id)));
    await batch.commit();
  };

  const handleSaveCategory = async (cat: {
    id?: string;
    name: string;
    subcategories: string[];
    description: string;
  }) => {
    const id = cat.id || `cat_${normalizeTermId(cat.name).slice(5, 60)}`;
    const ref = doc(db, 'categories', id);
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      id,
      name: cat.name.slice(0, 80),
      subcategories: cat.subcategories.slice(0, 20),
      updatedAt: serverTimestamp(),
    };
    if (cat.description) payload.description = cat.description.slice(0, 300);
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    await deleteDoc(doc(db, 'categories', catId));
  };

  const handleSaveSearchSettings = async (settings: {
    languages: string[];
    collectionTypes: string[];
  }) => {
    await setDoc(doc(db, 'searchSettings', 'config'), {
      id: 'config',
      languages: settings.languages.slice(0, 20),
      collectionTypes: settings.collectionTypes.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  };

  // 5. Reading List & Logs
  const handleUpdateReadingStatus = async (book: Book, status: ReadingStatus) => {
    if (!firebaseUser) {
      navigate('login');
      return;
    }
    await ensureBookInFirestore(book);
    const entryId = `${firebaseUser.uid}_${book.id}`;
    const ref = doc(db, 'readingList', entryId);
    const existingEntry = myReadingList.find((e) => e.id === entryId);
    const nextPages =
      status === 'completed'
        ? Math.max(existingEntry?.pagesRead || 0, book.pageCount)
        : existingEntry?.pagesRead || 0;

    if (existingEntry) {
      const updates: Record<string, unknown> = {
        status,
        pagesRead: nextPages,
        totalPages: Math.max(1, book.pageCount),
        bookTitle: book.title.slice(0, 200),
        bookAuthor: book.author.slice(0, 120),
        bookCategory: book.category.slice(0, 80),
        updatedAt: serverTimestamp(),
      };
      if (status === 'completed') updates.completedAt = serverTimestamp();
      await updateDoc(ref, updates);
    } else {
      const payload: Record<string, unknown> = {
        id: entryId,
        userId: firebaseUser.uid,
        bookId: book.id,
        bookTitle: book.title.slice(0, 200),
        bookAuthor: book.author.slice(0, 120),
        bookCategory: book.category.slice(0, 80),
        status,
        pagesRead: nextPages,
        totalPages: Math.max(1, book.pageCount),
        minutesSpent: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (status === 'completed') payload.completedAt = serverTimestamp();
      await setDoc(ref, payload);
    }
    setBannerMessage({
      type: 'success',
      text: `Status baca "${book.title}" diperbarui.`,
    });
  };

  /* =====================================================================
   * PHASE 3 HANDLERS (Quiz, Bookshelf, Quest, Level & XP, Room, Logs)
   * ===================================================================== */
  const quizzes = useMemo(
    () => (rawQuizzes.length > 0 ? rawQuizzes : (DEFAULT_QUIZZES as LiteracyQuiz[])),
    [rawQuizzes]
  );
  const quests = useMemo(
    () => (rawQuests.length > 0 ? rawQuests : (buildDefaultQuests() as ReadingQuest[])),
    [rawQuests]
  );
  const levels = useMemo(
    () => (rawLevels.length > 0 ? rawLevels : (DEFAULT_LEVEL_CONFIGS as LevelConfig[])),
    [rawLevels]
  );
  const xpRules = useMemo(
    () => (rawXpRules.length > 0 ? rawXpRules : (DEFAULT_XP_RULES as XpRuleConfig[])),
    [rawXpRules]
  );
  const roomDecorations = useMemo(
    () =>
      rawDecorations.length > 0 ? rawDecorations : (DEFAULT_ROOM_DECORATIONS as RoomDecorationItem[]),
    [rawDecorations]
  );
  const roomThemes = useMemo(
    () => (rawRoomThemes.length > 0 ? rawRoomThemes : (DEFAULT_ROOM_THEMES as RoomTheme[])),
    [rawRoomThemes]
  );

  const myQuizAttempts = useMemo(
    () => (firebaseUser ? quizAttempts.filter((a) => a.userId === firebaseUser.uid) : []),
    [quizAttempts, firebaseUser]
  );
  const myQuestParticipants = useMemo(
    () => (firebaseUser ? questParticipants.filter((p) => p.userId === firebaseUser.uid) : []),
    [questParticipants, firebaseUser]
  );
  const myXpTransactions = useMemo(
    () => (firebaseUser ? xpTransactions.filter((t) => t.userId === firebaseUser.uid) : []),
    [xpTransactions, firebaseUser]
  );
  const myTotalXp = useMemo(
    () => Math.max(0, myXpTransactions.reduce((sum, tx) => sum + (tx.amount || 0), 0)),
    [myXpTransactions]
  );
  const myLevelInfo = useMemo(() => computeLevelInfo(myTotalXp, levels), [myTotalXp, levels]);
  const myRoom = useMemo(
    () => (firebaseUser ? memberRooms.find((r) => r.userId === firebaseUser.uid) || null : null),
    [memberRooms, firebaseUser]
  );

  const logAdminActivity = async (
    action: string,
    targetType: string,
    targetId: string,
    summary: string,
    reason?: string
  ) => {
    if (!firebaseUser) return;
    const id = `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    await setDoc(
      doc(db, 'adminActivityLogs', id),
      stripUndefined({
        id,
        actorId: firebaseUser.uid,
        actorName: (profile?.displayName || firebaseUser.displayName || firebaseUser.email || 'Admin').slice(0, 120),
        action,
        targetType,
        targetId,
        summary: summary.slice(0, 300),
        reason: reason?.slice(0, 300),
        createdAt: serverTimestamp(),
      })
    ).catch(() => {});
  };

  const awardXpOnce = async (
    sourceType: XpSourceType,
    refId: string,
    customAmount?: number,
    customReason?: string
  ): Promise<number> => {
    if (!firebaseUser || isSuspended) return 0;
    const rule = xpRules.find((r) => r.sourceType === sourceType);
    if (rule && !rule.isActive) return 0;
    const amount = Math.max(0, Math.round(customAmount ?? rule?.points ?? 0));
    if (amount <= 0) return 0;

    const txId = buildDeterministicXpId(sourceType, firebaseUser.uid, refId);
    const txRef = doc(db, 'xpTransactions', txId);
    const snap = await getDoc(txRef);
    if (snap.exists()) return 0;

    const prevLvl = myLevelInfo.currentLevel.level;
    await setDoc(txRef, {
      id: txId,
      userId: firebaseUser.uid,
      userName: (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120),
      sourceType,
      refId: refId.slice(0, 120),
      amount,
      reason: (customReason || rule?.label || sourceType).slice(0, 200),
      createdBy: firebaseUser.uid,
      createdAt: serverTimestamp(),
    });

    const nextInfo = computeLevelInfo(myTotalXp + amount, levels);
    if (nextInfo.currentLevel.level > prevLvl) {
      setLevelUpNotice({
        fromLevel: prevLvl,
        toLevel: nextInfo.currentLevel.level,
        levelName: nextInfo.currentLevel.name,
        rewardLabel: nextInfo.currentLevel.rewardLabel,
      });
    }
    return amount;
  };

  // 11. Quiz Handlers
  const handleSubmitQuiz = async (
    quiz: LiteracyQuiz,
    answers: Record<string, string>,
    durationSeconds: number
  ): Promise<QuizAttempt> => {
    if (!firebaseUser) throw new Error('Silakan masuk terlebih dahulu.');

    // Attempt server-side grading via /api/quizzes/submit first
    try {
      const token = await firebaseUser.getIdToken();
      const resp = await fetch('/api/quizzes/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ quizId: quiz.id, answers, durationSeconds }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { serverGraded?: boolean; attempt?: QuizAttempt };
        if (json.serverGraded && json.attempt) {
          return json.attempt;
        }
      }
    } catch {
      // Fallback to client preview grading below
    }

    // Preview fallback when backend has no FIREBASE_SERVICE_ACCOUNT_KEY
    let answerEntries: QuizAnswerEntry[] = [];
    const defaultKey = DEFAULT_QUIZ_ANSWER_KEYS[quiz.id];
    try {
      const keySnap = await getDoc(doc(db, 'quizAnswerKeys', quiz.id));
      if (keySnap.exists()) {
        answerEntries = (keySnap.data() as QuizAnswerKeyDoc).answers || [];
      } else if (defaultKey) {
        answerEntries = defaultKey.answers;
      }
    } catch {
      if (defaultKey) answerEntries = defaultKey.answers;
    }

    const graded = gradeQuizLocally(quiz.questions, answerEntries, answers);
    const passed = graded.scorePercent >= (quiz.passingPercent || 60);
    const xpAwarded = passed
      ? await awardXpOnce('quiz_completed', quiz.id, quiz.rewardXp, `Lulus Kuis: ${quiz.title}`)
      : 0;

    const attemptId = `qa_${firebaseUser.uid}_${quiz.id}_${Date.now().toString(36)}`.slice(0, 128);
    const attempt: QuizAttempt = {
      id: attemptId,
      quizId: quiz.id,
      quizTitle: quiz.title,
      bookId: quiz.bookId,
      bookTitle: quiz.bookTitle,
      userId: firebaseUser.uid,
      userName: (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120),
      answers,
      results: graded.results,
      correctCount: graded.correctCount,
      totalQuestions: graded.totalQuestions,
      scorePercent: graded.scorePercent,
      passed,
      xpAwarded,
      gradedBy: 'client_preview',
      durationSeconds,
    };

    await setDoc(doc(db, 'quizAttempts', attemptId), {
      ...attempt,
      submittedAt: serverTimestamp(),
    });
    return attempt;
  };

  const handleSaveQuiz = async (
    quiz: Omit<LiteracyQuiz, 'createdBy' | 'createdAt' | 'updatedAt'>,
    answers: QuizAnswerEntry[]
  ) => {
    if (!firebaseUser) return;
    const ref = doc(db, 'quizzes', quiz.id);
    const snap = await getDoc(ref);
    const batch = writeBatch(db);
    if (snap.exists()) {
      batch.update(ref, { ...stripUndefined(quiz as unknown as Record<string, unknown>), updatedAt: serverTimestamp() });
    } else {
      batch.set(ref, {
        ...stripUndefined(quiz as unknown as Record<string, unknown>),
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'quizAnswerKeys', quiz.id), {
      quizId: quiz.id,
      answers,
      updatedBy: firebaseUser.uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await logAdminActivity('save_quiz', 'quiz', quiz.id, `Menyimpan kuis "${quiz.title}"`);
  };

  const handleDeleteQuiz = async (id: string) => {
    await deleteDoc(doc(db, 'quizzes', id));
    await deleteDoc(doc(db, 'quizAnswerKeys', id)).catch(() => {});
  };

  const handleToggleQuiz = async (quiz: LiteracyQuiz) => {
    await updateDoc(doc(db, 'quizzes', quiz.id), {
      isActive: !quiz.isActive,
      updatedAt: serverTimestamp(),
    });
  };

  const handleSeedDefaultQuizzes = async () => {
    if (!firebaseUser) return;
    for (const q of DEFAULT_QUIZZES) {
      const k = DEFAULT_QUIZ_ANSWER_KEYS[q.id];
      await handleSaveQuiz(q, k ? k.answers : []);
    }
    setBannerMessage({ type: 'success', text: '3 kuis literasi awal berhasil dimuat.' });
  };

  // 12. Personal Bookshelf Handlers
  const handleUpdateShelfEntry = async (
    book: Book,
    patch: { status: ReadingStatus; pagesRead?: number; shelfNote?: string }
  ) => {
    if (!firebaseUser) return;
    await ensureBookInFirestore(book);
    const entryId = `${firebaseUser.uid}_${book.id}`;
    const ref = doc(db, 'readingList', entryId);
    const existingEntry = myReadingList.find((e) => e.id === entryId);
    const maxPages = Math.max(1, book.pageCount || 100);
    const pages =
      patch.status === 'completed'
        ? maxPages
        : Math.min(maxPages, Math.max(0, Math.round(patch.pagesRead ?? existingEntry?.pagesRead ?? 0)));
    const today = todayIsoDate();

    const base = stripUndefined({
      status: patch.status,
      pagesRead: pages,
      totalPages: maxPages,
      bookTitle: book.title.slice(0, 200),
      bookAuthor: book.author.slice(0, 120),
      bookCategory: book.category.slice(0, 80),
      shelfNote: patch.shelfNote !== undefined ? patch.shelfNote.slice(0, 400) : existingEntry?.shelfNote,
      startedAtIso: existingEntry?.startedAtIso || (patch.status === 'reading' ? today : undefined),
      completedAtIso: patch.status === 'completed' ? existingEntry?.completedAtIso || today : existingEntry?.completedAtIso,
      updatedAt: serverTimestamp(),
    });

    if (existingEntry) {
      await updateDoc(ref, {
        ...base,
        ...(patch.status === 'completed' ? { completedAt: serverTimestamp() } : {}),
      });
    } else {
      await setDoc(ref, {
        ...base,
        id: entryId,
        userId: firebaseUser.uid,
        bookId: book.id,
        minutesSpent: 0,
        addedAtIso: today,
        createdAt: serverTimestamp(),
        ...(patch.status === 'completed' ? { completedAt: serverTimestamp() } : {}),
      });
    }

    if (patch.status === 'completed' && existingEntry?.status !== 'completed') {
      await awardXpOnce('book_completed', book.id, undefined, `Menyelesaikan buku: ${book.title}`);
    }
  };

  const handleRemoveShelfEntry = async (entryId: string) => {
    await deleteDoc(doc(db, 'readingList', entryId));
  };

  const handleSaveShelfPrefs = async (next: {
    theme: ShelfTheme;
    viewMode: ShelfViewMode;
    sortBy: 'recent' | 'title' | 'progress' | 'category';
  }) => {
    if (!firebaseUser) return;
    await setDoc(doc(db, 'personalShelfPrefs', firebaseUser.uid), {
      userId: firebaseUser.uid,
      ...next,
      updatedAt: serverTimestamp(),
    });
  };

  const handleSaveShelfConfig = async (cfg: Omit<ShelfConfig, 'updatedAt'>) => {
    await setDoc(doc(db, 'shelfConfigs', 'default'), {
      ...cfg,
      id: 'default',
      updatedAt: serverTimestamp(),
    });
  };

  // 13. Quest Handlers
  const handleJoinQuest = async (quest: ReadingQuest) => {
    if (!firebaseUser || isSuspended) return;
    const periodKey = getQuestPeriodKey(quest, todayIsoDate());
    const id = `qp_${firebaseUser.uid}_${quest.id}_${periodKey}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const prog = computeQuestProgress(quest, questProgressCtx);
    await setDoc(doc(db, 'questParticipants', id), {
      id,
      questId: quest.id,
      userId: firebaseUser.uid,
      userName: (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120),
      periodKey,
      status: prog >= quest.targetValue ? 'completed' : 'joined',
      progressValue: prog,
      targetValue: quest.targetValue,
      rewardXpClaimed: 0,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setBannerMessage({ type: 'success', text: `Anda bergabung dalam quest "${quest.title}".` });
  };

  const handleClaimQuest = async (quest: ReadingQuest, participant: QuestParticipant) => {
    if (!firebaseUser || isSuspended || participant.status === 'claimed') return;
    const batch = writeBatch(db);
    batch.update(doc(db, 'questParticipants', participant.id), {
      status: 'claimed',
      progressValue: Math.max(participant.progressValue, quest.targetValue),
      rewardXpClaimed: quest.rewardXp,
      claimedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (quest.rewardDecorationId) {
      const invId = `${firebaseUser.uid}_${quest.rewardDecorationId}`;
      batch.set(doc(db, 'memberInventories', invId), {
        id: invId,
        userId: firebaseUser.uid,
        decorationId: quest.rewardDecorationId,
        source: 'quest',
        sourceLabel: `Hadiah Quest: ${quest.title}`.slice(0, 120),
        acquiredAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await awardXpOnce('quest_completed', `${quest.id}_${participant.periodKey}`, quest.rewardXp, `Klaim Quest: ${quest.title}`);
    setBannerMessage({ type: 'success', text: `Hadiah quest "${quest.title}" berhasil diklaim!` });
  };

  const handleSaveQuest = async (q: Omit<ReadingQuest, 'createdBy' | 'createdAt' | 'updatedAt'>) => {
    if (!firebaseUser) return;
    const ref = doc(db, 'quests', q.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, { ...stripUndefined(q as unknown as Record<string, unknown>), updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ...stripUndefined(q as unknown as Record<string, unknown>),
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  };

  const handleDeleteQuest = async (id: string) => {
    await deleteDoc(doc(db, 'quests', id));
  };

  const handleToggleQuest = async (q: ReadingQuest) => {
    await updateDoc(doc(db, 'quests', q.id), { isActive: !q.isActive, updatedAt: serverTimestamp() });
  };

  const handleSeedDefaultQuests = async () => {
    for (const q of buildDefaultQuests()) {
      await handleSaveQuest(q);
    }
    setBannerMessage({ type: 'success', text: '5 quest awal berhasil dimuat.' });
  };

  // 14. Level & XP Admin Handlers
  const handleSaveLevel = async (lvl: Omit<LevelConfig, 'updatedAt'>) => {
    await setDoc(doc(db, 'levelConfigs', lvl.id), {
      ...stripUndefined(lvl as unknown as Record<string, unknown>),
      updatedAt: serverTimestamp(),
    });
  };

  const handleSaveXpRule = async (rule: Omit<XpRuleConfig, 'updatedAt'>) => {
    await setDoc(doc(db, 'xpRules', rule.id), {
      ...rule,
      updatedAt: serverTimestamp(),
    });
  };

  const handleAdjustMemberXp = async (
    userId: string,
    userName: string,
    amount: number,
    reason: string
  ) => {
    if (!firebaseUser) return;
    const id = `xp_adj_${userId}_${Date.now().toString(36)}`.slice(0, 128);
    await setDoc(doc(db, 'xpTransactions', id), {
      id,
      userId,
      userName: userName.slice(0, 120),
      sourceType: 'admin_adjustment',
      refId: id,
      amount: Math.round(amount),
      reason: reason.slice(0, 200),
      createdBy: firebaseUser.uid,
      createdAt: serverTimestamp(),
    });
    await logAdminActivity(
      'adjust_xp',
      'user',
      userId,
      `Koreksi XP ${amount >= 0 ? `+${amount}` : amount} untuk ${userName}`,
      reason
    );
  };

  // 15. My Reading Room Handlers
  const handleSaveRoom = async (room: {
    roomName: string;
    themeId: string;
    isPublic: boolean;
    placements: PlacedDecoration[];
  }) => {
    if (!firebaseUser) return;
    await setDoc(doc(db, 'memberReadingRooms', firebaseUser.uid), {
      userId: firebaseUser.uid,
      ownerName: (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120),
      roomName: room.roomName.slice(0, 80),
      themeId: room.themeId,
      isPublic: room.isPublic,
      placements: room.placements.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  };

  const handleSaveDecoration = async (
    item: Omit<RoomDecorationItem, 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!firebaseUser) return;
    await setDoc(doc(db, 'roomDecorations', item.id), {
      ...stripUndefined(item as unknown as Record<string, unknown>),
      createdBy: firebaseUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  };

  const handleDeleteDecoration = async (id: string) => {
    await deleteDoc(doc(db, 'roomDecorations', id));
  };

  const handleToggleDecoration = async (item: RoomDecorationItem) => {
    await updateDoc(doc(db, 'roomDecorations', item.id), {
      isActive: !item.isActive,
      updatedAt: serverTimestamp(),
    });
  };

  const handleSaveTheme = async (theme: Omit<RoomTheme, 'updatedAt'>) => {
    await setDoc(doc(db, 'roomThemes', theme.id), {
      ...theme,
      updatedAt: serverTimestamp(),
    });
  };

  /* =====================================================================
   * PHASE 4 HANDLERS (Daily Rewards, Achievement Collection, 3D Explorer)
   * ===================================================================== */
  const dailyRewardSettings = useMemo<DailyRewardSettings>(
    () => rawDailyRewardSettings || (DEFAULT_DAILY_REWARD_SETTINGS as DailyRewardSettings),
    [rawDailyRewardSettings]
  );
  const dailyRewards = useMemo<DailyRewardDefinition[]>(
    () =>
      rawDailyRewards.length > 0
        ? rawDailyRewards
        : (DEFAULT_DAILY_REWARDS as DailyRewardDefinition[]),
    [rawDailyRewards]
  );
  const achievements = useMemo<AchievementDefinition[]>(
    () =>
      rawAchievements.length > 0
        ? rawAchievements
        : (DEFAULT_ACHIEVEMENTS as AchievementDefinition[]),
    [rawAchievements]
  );
  const activeBuilding3D = useMemo<LibraryBuilding>(
    () => rawBuildings[0] || (DEMO_BUILDING as LibraryBuilding),
    [rawBuildings]
  );
  const hasRealBuilding = rawBuildings.length > 0;
  const effectiveBuildingFloors = useMemo<BuildingFloor[]>(
    () =>
      hasRealBuilding
        ? rawBuildingFloors.filter((f) => f.buildingId === activeBuilding3D.id)
        : DEMO_FLOORS,
    [hasRealBuilding, rawBuildingFloors, activeBuilding3D.id]
  );
  const effectiveBuildingRooms = useMemo<BuildingRoom[]>(
    () =>
      hasRealBuilding
        ? rawBuildingRooms.filter((r) => r.buildingId === activeBuilding3D.id)
        : DEMO_ROOMS,
    [hasRealBuilding, rawBuildingRooms, activeBuilding3D.id]
  );
  const effectiveBuildingFacilities = useMemo<BuildingFacility[]>(
    () =>
      hasRealBuilding
        ? rawBuildingFacilities.filter((f) => f.buildingId === activeBuilding3D.id)
        : DEMO_FACILITIES,
    [hasRealBuilding, rawBuildingFacilities, activeBuilding3D.id]
  );
  const effectiveBuildingShelves = useMemo<LibraryBookshelf[]>(
    () =>
      hasRealBuilding
        ? rawBookshelves.filter((s) => s.buildingId === activeBuilding3D.id)
        : DEMO_SHELVES,
    [hasRealBuilding, rawBookshelves, activeBuilding3D.id]
  );
  const effectiveBuildingShelfLinks = useMemo<BookshelfBookLink[]>(
    () =>
      hasRealBuilding
        ? rawBookshelfLinks.filter((l) => l.buildingId === activeBuilding3D.id)
        : (DEMO_SHELF_LINKS as BookshelfBookLink[]),
    [hasRealBuilding, rawBookshelfLinks, activeBuilding3D.id]
  );

  const isMember3DPublishedFallback =
    !isAdmin && hasRealBuilding && activeBuilding3D.status !== 'published';
  const memberBuilding3D = useMemo<LibraryBuilding>(
    () => (isMember3DPublishedFallback ? (DEMO_BUILDING as LibraryBuilding) : activeBuilding3D),
    [isMember3DPublishedFallback, activeBuilding3D]
  );
  const memberBuildingFloors = useMemo<BuildingFloor[]>(
    () => (isMember3DPublishedFallback ? DEMO_FLOORS : effectiveBuildingFloors),
    [isMember3DPublishedFallback, effectiveBuildingFloors]
  );
  const memberBuildingRooms = useMemo<BuildingRoom[]>(
    () => (isMember3DPublishedFallback ? DEMO_ROOMS : effectiveBuildingRooms),
    [isMember3DPublishedFallback, effectiveBuildingRooms]
  );
  const memberBuildingFacilities = useMemo<BuildingFacility[]>(
    () => (isMember3DPublishedFallback ? DEMO_FACILITIES : effectiveBuildingFacilities),
    [isMember3DPublishedFallback, effectiveBuildingFacilities]
  );
  const memberBuildingShelves = useMemo<LibraryBookshelf[]>(
    () => (isMember3DPublishedFallback ? DEMO_SHELVES : effectiveBuildingShelves),
    [isMember3DPublishedFallback, effectiveBuildingShelves]
  );
  const memberBuildingShelfLinks = useMemo<BookshelfBookLink[]>(
    () =>
      isMember3DPublishedFallback
        ? (DEMO_SHELF_LINKS as BookshelfBookLink[])
        : effectiveBuildingShelfLinks,
    [isMember3DPublishedFallback, effectiveBuildingShelfLinks]
  );

  const homeAppearance = useMemo<HomeAppearanceSettings>(
    () => ({
      ...DEFAULT_HOME_APPEARANCE,
      ...(rawHomeAppearance || {}),
      draft: {
        ...DEFAULT_HOME_APPEARANCE.draft,
        ...(rawHomeAppearance?.draft || {}),
      },
      published: {
        ...DEFAULT_HOME_APPEARANCE.published,
        ...(rawHomeAppearance?.published || {}),
      },
      updatedAt: rawHomeAppearance?.updatedAt,
      publishedAt: rawHomeAppearance?.publishedAt,
    }),
    [rawHomeAppearance]
  );
  const siteBranding = useMemo<SiteBrandingSettings>(
    () => ({
      ...DEFAULT_SITE_BRANDING,
      ...(rawSiteBranding || {}),
      draft: {
        ...DEFAULT_SITE_BRANDING.draft,
        ...(rawSiteBranding?.draft || {}),
        placements: {
          ...DEFAULT_SITE_BRANDING.draft.placements,
          ...(rawSiteBranding?.draft?.placements || {}),
        },
      },
      published: {
        ...DEFAULT_SITE_BRANDING.published,
        ...(rawSiteBranding?.published || {}),
        placements: {
          ...DEFAULT_SITE_BRANDING.published.placements,
          ...(rawSiteBranding?.published?.placements || {}),
        },
      },
      updatedAt: rawSiteBranding?.updatedAt,
      publishedAt: rawSiteBranding?.publishedAt,
    }),
    [rawSiteBranding]
  );
  const publishedHome = homeAppearance.published;
  const publishedBranding = siteBranding.published;
  const activeHomeSlides = useMemo(
    () =>
      publishedHome.showCarousel
        ? publishedHome.slides
            .filter((s) => s.isActive && s.imageUrl)
            .sort((a, b) => a.order - b.order)
        : [],
    [publishedHome]
  );

  useEffect(() => {
    if (activeHomeSlides.length <= 1) return;
    const t = window.setInterval(() => {
      setHomeCarouselIdx((prev) => (prev + 1) % activeHomeSlides.length);
    }, 6500);
    return () => window.clearInterval(t);
  }, [activeHomeSlides.length]);

  const myRewardClaims = useMemo(
    () => (firebaseUser ? rewardClaims.filter((c) => c.userId === firebaseUser.uid) : []),
    [rewardClaims, firebaseUser]
  );
  const myMemberAchievements = useMemo(
    () => (firebaseUser ? memberAchievements.filter((m) => m.userId === firebaseUser.uid) : []),
    [memberAchievements, firebaseUser]
  );
  const jakartaTodayKey = useMemo(
    () => getJakartaDateParts(new Date(nowMs), dailyRewardSettings.resetHourWib).dateKey,
    [nowMs, dailyRewardSettings.resetHourWib]
  );
  const dailyRewardAvailable = useMemo(
    () =>
      Boolean(
        firebaseUser &&
          !isSuspended &&
          dailyRewardSettings.isActive &&
          !hasClaimedOnDate(myRewardClaims, jakartaTodayKey)
      ),
    [firebaseUser, isSuspended, dailyRewardSettings.isActive, myRewardClaims, jakartaTodayKey]
  );

  // 16. Daily Rewards Handlers
  const handleClaimDailyReward = async (
    reward: DailyRewardDefinition,
    dayNumber: number,
    jakartaDate: string
  ) => {
    if (!firebaseUser || isSuspended) {
      throw new Error('Silakan masuk dengan akun aktif untuk mengklaim hadiah harian.');
    }
    if (!dailyRewardSettings.isActive) {
      throw new Error('Sistem Daily Rewards sedang dinonaktifkan sementara.');
    }

    const claimId = `${firebaseUser.uid}_${jakartaDate}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const claimRef = doc(db, 'rewardClaims', claimId);
    const existingClaim = await getDoc(claimRef);
    if (existingClaim.exists() && existingClaim.data()?.status === 'claimed') {
      throw new Error('Hadiah harian hari ini sudah pernah Anda klaim.');
    }

    const userName = (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120);
    const userEmail = (firebaseUser.email || profile?.email || 'anggota@tatanglib.id').slice(0, 180);
    const streakCalc = computeNextStreak(myRewardStreak, jakartaDate, dailyRewardSettings);
    const nextHistory = [
      ...(myRewardStreak?.streakHistory || []).filter((h) => h.date !== jakartaDate),
      { date: jakartaDate, dayNumber, streak: streakCalc.nextStreak },
    ].slice(-60);

    const batch = writeBatch(db);
    batch.set(
      claimRef,
      stripUndefined({
        id: claimId,
        userId: firebaseUser.uid,
        userName,
        rewardId: reward.id,
        rewardTitle: reward.title.slice(0, 140),
        rewardType: reward.rewardType,
        rewardXp: Math.max(0, Math.round(reward.rewardXp || 0)),
        rewardBadgeId: reward.rewardBadgeId,
        rewardDecorationId: reward.rewardDecorationId,
        collectibleLabel: reward.collectibleLabel?.slice(0, 120),
        dayNumber,
        streakAfterClaim: streakCalc.nextStreak,
        jakartaDate,
        status: 'claimed',
        claimedAt: serverTimestamp(),
      })
    );

    batch.set(doc(db, 'memberRewardStreaks', firebaseUser.uid), {
      userId: firebaseUser.uid,
      userName,
      currentStreak: streakCalc.nextStreak,
      longestStreak: streakCalc.nextLongest,
      totalClaims: (myRewardStreak?.totalClaims || 0) + 1,
      lastClaimDate: jakartaDate,
      streakHistory: nextHistory,
      updatedAt: serverTimestamp(),
    });

    if (reward.rewardDecorationId) {
      const invId = `${firebaseUser.uid}_${reward.rewardDecorationId}`.slice(0, 128);
      if (!memberInventory.some((i) => i.id === invId || i.decorationId === reward.rewardDecorationId)) {
        batch.set(doc(db, 'memberInventories', invId), {
          id: invId,
          userId: firebaseUser.uid,
          decorationId: reward.rewardDecorationId,
          source: 'quest',
          sourceLabel: `Daily Reward Hari ${dayNumber}: ${reward.title}`.slice(0, 120),
          acquiredAt: serverTimestamp(),
        });
      }
    }

    if (reward.rewardBadgeId && !earnedBadgeIds.has(reward.rewardBadgeId)) {
      const badgeDef = rawBadges.find((b) => b.id === reward.rewardBadgeId);
      if (badgeDef) {
        const ubId = `${firebaseUser.uid}_${badgeDef.id}`.slice(0, 128);
        batch.set(doc(db, 'userBadges', ubId), {
          id: ubId,
          userId: firebaseUser.uid,
          userName,
          badgeId: badgeDef.id,
          badgeName: badgeDef.name.slice(0, 100),
          badgeCategory: badgeDef.category,
          rewardXp: Math.max(0, Math.round(badgeDef.rewardXp || 0)),
          earnedAt: serverTimestamp(),
        });
      }
    }

    const notifId = `notif_dr_${firebaseUser.uid}_${jakartaDate}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: firebaseUser.uid,
      userEmail,
      userName,
      bookId: 'system_daily_reward',
      bookTitle: `Daily Reward Hari ${dayNumber}`,
      type: 'daily_reward',
      title: `Hadiah Harian Diklaim: ${reward.title}`,
      message: `Selamat! Anda mengklaim hadiah hari ke-${dayNumber} (streak ${streakCalc.nextStreak} hari)${reward.rewardXp > 0 ? ` dan mendapatkan +${reward.rewardXp} XP` : ''}.`,
      overdueDays: 0,
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    if (reward.rewardXp > 0) {
      await awardXpOnce(
        'daily_reward',
        jakartaDate,
        reward.rewardXp,
        `Daily Reward Hari ${dayNumber}: ${reward.title}`
      ).catch(() => {});
    }
    setBannerMessage({
      type: 'success',
      text: `Hadiah harian "${reward.title}" berhasil diklaim! Streak Anda kini ${streakCalc.nextStreak} hari.`,
    });
  };

  const handleSaveDailyRewardSettings = async (cfg: Omit<DailyRewardSettings, 'updatedAt'>) => {
    await setDoc(doc(db, 'dailyRewardSettings', 'default'), {
      ...stripUndefined(cfg as unknown as Record<string, unknown>),
      id: 'default',
      resetTimezone: 'Asia/Jakarta',
      updatedAt: serverTimestamp(),
    });
    await logAdminActivity('save_daily_reward_settings', 'dailyRewardSettings', 'default', 'Memperbarui pengaturan Daily Rewards');
  };

  const handleSaveDailyReward = async (
    item: Omit<DailyRewardDefinition, 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!firebaseUser) return;
    const ref = doc(db, 'dailyRewards', item.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        ...stripUndefined(item as unknown as Record<string, unknown>),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...stripUndefined(item as unknown as Record<string, unknown>),
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logAdminActivity('save_daily_reward', 'dailyRewards', item.id, `Menyimpan hadiah hari ke-${item.dayNumber}: ${item.title}`);
  };

  const handleDeleteDailyReward = async (id: string) => {
    await deleteDoc(doc(db, 'dailyRewards', id));
    await logAdminActivity('delete_daily_reward', 'dailyRewards', id, `Menghapus hadiah harian ${id}`);
  };

  const handleSeedDailyRewards = async () => {
    if (!firebaseUser) return;
    const batch = writeBatch(db);
    batch.set(doc(db, 'dailyRewardSettings', 'default'), {
      ...DEFAULT_DAILY_REWARD_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    DEFAULT_DAILY_REWARDS.forEach((r) => {
      batch.set(
        doc(db, 'dailyRewards', r.id),
        stripUndefined({
          ...r,
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });
    await batch.commit();
    await logAdminActivity('seed_daily_rewards', 'dailyRewards', 'batch', 'Memuat 7 hadiah harian default');
    setBannerMessage({ type: 'success', text: '7 hadiah harian default berhasil dimuat.' });
  };

  // 17. Achievement Collection Handlers
  const handleClaimAchievement = async (def: AchievementDefinition) => {
    if (!firebaseUser || isSuspended) {
      throw new Error('Silakan masuk dengan akun aktif untuk mengklaim achievement.');
    }
    const maId = `${firebaseUser.uid}_${def.id}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const maRef = doc(db, 'memberAchievements', maId);
    const snap = await getDoc(maRef);
    if (snap.exists()) return;

    const userName = (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120);
    const userEmail = (firebaseUser.email || profile?.email || 'anggota@tatanglib.id').slice(0, 180);
    const batch = writeBatch(db);
    batch.set(maRef, {
      id: maId,
      userId: firebaseUser.uid,
      userName,
      achievementId: def.id,
      achievementTitle: def.title.slice(0, 120),
      category: def.category,
      rarity: def.rarity,
      rewardXp: Math.max(0, Math.round(def.rewardXp || 0)),
      earnedAt: serverTimestamp(),
    });
    if (def.rewardDecorationId) {
      const invId = `${firebaseUser.uid}_${def.rewardDecorationId}`.slice(0, 128);
      if (!memberInventory.some((i) => i.id === invId || i.decorationId === def.rewardDecorationId)) {
        batch.set(doc(db, 'memberInventories', invId), {
          id: invId,
          userId: firebaseUser.uid,
          decorationId: def.rewardDecorationId,
          source: 'quest',
          sourceLabel: `Achievement: ${def.title}`.slice(0, 120),
          acquiredAt: serverTimestamp(),
        });
      }
    }
    const notifId = `notif_ach_${firebaseUser.uid}_${def.id}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: firebaseUser.uid,
      userEmail,
      userName,
      bookId: 'system_achievement',
      bookTitle: def.title.slice(0, 120),
      type: 'achievement_earned',
      title: `Achievement Terbuka: ${def.title}`,
      message: `Selamat! Anda meraih achievement "${def.title}"${def.rewardXp > 0 ? ` dan memperoleh +${def.rewardXp} XP` : ''}.`,
      overdueDays: 0,
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    if (def.rewardXp > 0) {
      await awardXpOnce(
        'achievement_completed',
        def.id,
        def.rewardXp,
        `Achievement: ${def.title}`
      ).catch(() => {});
    }
    setBannerMessage({
      type: 'success',
      text: `Achievement "${def.title}" berhasil diklaim!`,
    });
  };

  const handleSaveAchievement = async (
    item: Omit<AchievementDefinition, 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!firebaseUser) return;
    const ref = doc(db, 'achievements', item.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        ...stripUndefined(item as unknown as Record<string, unknown>),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...stripUndefined(item as unknown as Record<string, unknown>),
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logAdminActivity('save_achievement', 'achievements', item.id, `Menyimpan achievement: ${item.title}`);
  };

  const handleDeleteAchievement = async (id: string) => {
    await deleteDoc(doc(db, 'achievements', id));
    await logAdminActivity('delete_achievement', 'achievements', id, `Menghapus achievement ${id}`);
  };

  const handleSeedAchievements = async () => {
    if (!firebaseUser) return;
    const batch = writeBatch(db);
    DEFAULT_ACHIEVEMENTS.forEach((a) => {
      batch.set(
        doc(db, 'achievements', a.id),
        stripUndefined({
          ...a,
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });
    await batch.commit();
    await logAdminActivity('seed_achievements', 'achievements', 'batch', 'Memuat 12 achievement default');
    setBannerMessage({ type: 'success', text: '12 achievement default berhasil dimuat.' });
  };

  // 18. Tatang Lib 3D Explorer (Admin Builder + Usage Logs)
  const handleLogExplorer3DUsage = useCallback(
    (
      eventType: 'visit_3d' | 'select_floor' | 'select_room' | 'select_shelf' | 'find_book',
      targetId?: string
    ) => {
      if (!firebaseUser) return;
      const id = `e3d_${firebaseUser.uid}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`.slice(0, 128);
      void setDoc(
        doc(db, 'explorer3dLogs', id),
        stripUndefined({
          id,
          userId: firebaseUser.uid,
          eventType,
          targetId: targetId?.slice(0, 120),
          activityDate: todayIsoDate(),
          createdAt: serverTimestamp(),
        })
      ).catch(() => {});
    },
    [firebaseUser]
  );

  const handleSaveBuilding = async (b: Omit<LibraryBuilding, 'updatedAt' | 'publishedAt'>) => {
    if (!firebaseUser) return;
    const actorName = (profile?.displayName || firebaseUser.displayName || 'Admin').slice(0, 120);
    const prevHistory = activeBuilding3D.changeHistory || [];
    await setDoc(
      doc(db, 'buildings', b.id),
      stripUndefined({
        ...b,
        updatedBy: firebaseUser.uid,
        changeHistory: [
          ...prevHistory.slice(-19),
          { summary: 'Profil gedung diperbarui', actorName, atIso: new Date().toISOString() },
        ],
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    await logAdminActivity('save_building', 'buildings', b.id, `Memperbarui gedung 3D: ${b.name}`);
  };

  const handlePublishBuilding = async () => {
    if (!firebaseUser) return;
    const actorName = (profile?.displayName || firebaseUser.displayName || 'Admin').slice(0, 120);
    const prevHistory = activeBuilding3D.changeHistory || [];
    await setDoc(
      doc(db, 'buildings', activeBuilding3D.id),
      stripUndefined({
        ...activeBuilding3D,
        status: 'published',
        updatedBy: firebaseUser.uid,
        changeHistory: [
          ...prevHistory.slice(-19),
          { summary: 'Tata letak 3D dipublikasikan', actorName, atIso: new Date().toISOString() },
        ],
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    await logAdminActivity('publish_building', 'buildings', activeBuilding3D.id, `Mempublikasikan tata letak 3D: ${activeBuilding3D.name}`);
  };

  const handleSaveFloor = async (f: BuildingFloor) => {
    await setDoc(doc(db, 'buildingFloors', f.id), stripUndefined({ ...f }));
    await logAdminActivity('save_floor', 'buildingFloors', f.id, `Menyimpan lantai: ${f.name}`);
  };

  const handleDeleteFloor = async (id: string) => {
    await deleteDoc(doc(db, 'buildingFloors', id));
    await logAdminActivity('delete_floor', 'buildingFloors', id, `Menghapus lantai ${id}`);
  };

  const handleSaveBuildingRoom = async (r: BuildingRoom) => {
    await setDoc(doc(db, 'buildingRooms', r.id), stripUndefined({ ...r }));
    await logAdminActivity('save_room', 'buildingRooms', r.id, `Menyimpan ruangan: ${r.name}`);
  };

  const handleDeleteRoom = async (id: string) => {
    await deleteDoc(doc(db, 'buildingRooms', id));
    await logAdminActivity('delete_room', 'buildingRooms', id, `Menghapus ruangan ${id}`);
  };

  const handleSaveShelf = async (s: LibraryBookshelf) => {
    await setDoc(doc(db, 'bookshelves', s.id), stripUndefined({ ...s }));
    await logAdminActivity('save_shelf', 'bookshelves', s.id, `Menyimpan rak: ${s.code} ${s.name}`);
  };

  const handleDeleteShelf = async (id: string) => {
    await deleteDoc(doc(db, 'bookshelves', id));
    await logAdminActivity('delete_shelf', 'bookshelves', id, `Menghapus rak ${id}`);
  };

  const handleLinkShelfBook = async (shelfId: string, bookId: string) => {
    const id = `${shelfId}_${bookId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    await setDoc(doc(db, 'bookshelfBooks', id), {
      id,
      buildingId: activeBuilding3D.id,
      shelfId,
      bookId,
      updatedAt: serverTimestamp(),
    });
    await logAdminActivity('link_shelf_book', 'bookshelfBooks', id, `Menautkan buku ${bookId} ke rak ${shelfId}`);
  };

  const handleUnlinkShelfBook = async (linkId: string) => {
    await deleteDoc(doc(db, 'bookshelfBooks', linkId));
    await logAdminActivity('unlink_shelf_book', 'bookshelfBooks', linkId, `Melepas tautan buku dari rak (${linkId})`);
  };

  const handleSaveFacility = async (f: BuildingFacility) => {
    await setDoc(doc(db, 'buildingFacilities', f.id), stripUndefined({ ...f }));
    await logAdminActivity('save_facility', 'buildingFacilities', f.id, `Menyimpan fasilitas: ${f.name}`);
  };

  const handleDeleteFacility = async (id: string) => {
    await deleteDoc(doc(db, 'buildingFacilities', id));
    await logAdminActivity('delete_facility', 'buildingFacilities', id, `Menghapus fasilitas ${id}`);
  };

  const handleSaveAsset = async (a: Omit<BuildingAssetItem, 'uploadedBy' | 'createdAt'>) => {
    if (!firebaseUser) return;
    await setDoc(
      doc(db, 'buildingAssets', a.id),
      stripUndefined({
        ...a,
        uploadedBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
      })
    );
    await logAdminActivity('save_building_asset', 'buildingAssets', a.id, `Menambahkan aset 3D: ${a.name}`);
  };

  const handleDeleteAsset = async (id: string) => {
    await deleteDoc(doc(db, 'buildingAssets', id));
    await logAdminActivity('delete_building_asset', 'buildingAssets', id, `Menghapus aset 3D ${id}`);
  };

  const handleSeedDemoBuilding = async () => {
    if (!firebaseUser) return;
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'buildings', DEMO_BUILDING.id),
      stripUndefined({
        ...DEMO_BUILDING,
        updatedBy: firebaseUser.uid,
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    DEMO_FLOORS.forEach((f) => batch.set(doc(db, 'buildingFloors', f.id), stripUndefined({ ...f })));
    DEMO_ROOMS.forEach((r) => batch.set(doc(db, 'buildingRooms', r.id), stripUndefined({ ...r })));
    DEMO_FACILITIES.forEach((f) => batch.set(doc(db, 'buildingFacilities', f.id), stripUndefined({ ...f })));
    DEMO_SHELVES.forEach((s) => batch.set(doc(db, 'bookshelves', s.id), stripUndefined({ ...s })));
    DEMO_SHELF_LINKS.forEach((l) =>
      batch.set(doc(db, 'bookshelfBooks', l.id), { ...l, updatedAt: serverTimestamp() })
    );
    await batch.commit();
    await logAdminActivity('seed_demo_building', 'buildings', DEMO_BUILDING.id, 'Memuat denah peraga Mode DEMO 2 lantai ke Firestore');
    setBannerMessage({ type: 'success', text: 'Denah peraga Mode DEMO berhasil dimuat ke Firestore.' });
  };

  const handleMoveShelfBook = async (link: BookshelfBookLink, targetShelfId: string) => {
    if (!firebaseUser) return;
    const newId = `${targetShelfId}_${link.bookId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const batch = writeBatch(db);
    if (link.id !== newId) {
      batch.delete(doc(db, 'bookshelfBooks', link.id));
    }
    batch.set(doc(db, 'bookshelfBooks', newId), {
      id: newId,
      buildingId: link.buildingId || activeBuilding3D.id,
      shelfId: targetShelfId,
      bookId: link.bookId,
      addedBy: firebaseUser.uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await logAdminActivity(
      'move_shelf_book',
      'bookshelfBooks',
      newId,
      `Memindahkan buku ${link.bookId} dari rak ${link.shelfId} ke rak ${targetShelfId}`
    );
  };

  const handleUploadMedia = async (
    file: File,
    category: MediaAssetCategory,
    name?: string
  ): Promise<MediaAssetItem> => {
    if (!firebaseUser) {
      throw new Error('Autentikasi admin diperlukan.');
    }
    const uploaded = await uploadImageToStorage(file, category);
    const id = `media_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`.slice(0, 128);
    const cleanName = (name?.trim() || file.name).slice(0, 160);
    const docPayload = {
      id,
      name: cleanName,
      category,
      downloadUrl: uploaded.downloadUrl,
      storagePath: uploaded.storagePath,
      fileName: uploaded.fileName.slice(0, 200),
      mimeType: uploaded.mimeType.slice(0, 80),
      fileSizeBytes: uploaded.fileSizeBytes,
      uploadedBy: firebaseUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'mediaAssets', id), docPayload);
    await logAdminActivity('upload_media', 'mediaAssets', id, `Mengunggah media "${cleanName}" (${category})`);
    return {
      ...docPayload,
      createdAt: undefined,
      updatedAt: undefined,
    };
  };

  const handleReplaceMediaFile = async (asset: MediaAssetItem, file: File) => {
    if (!firebaseUser) return;
    const uploaded = await uploadImageToStorage(file, asset.category);
    await updateDoc(doc(db, 'mediaAssets', asset.id), {
      downloadUrl: uploaded.downloadUrl,
      storagePath: uploaded.storagePath,
      fileName: uploaded.fileName.slice(0, 200),
      mimeType: uploaded.mimeType.slice(0, 80),
      fileSizeBytes: uploaded.fileSizeBytes,
      updatedAt: serverTimestamp(),
    });
    // Propagate replaced URL cleanly to books / homeAppearance / siteBranding if referenced
    const oldUrl = asset.downloadUrl;
    for (const b of books) {
      if (b.coverUrl === oldUrl) {
        await updateDoc(doc(db, 'books', b.id), {
          coverUrl: uploaded.downloadUrl,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }
    if (
      homeAppearance.draft.heroImageUrl === oldUrl ||
      homeAppearance.published.heroImageUrl === oldUrl ||
      homeAppearance.draft.slides.some((s) => s.imageUrl === oldUrl) ||
      homeAppearance.published.slides.some((s) => s.imageUrl === oldUrl)
    ) {
      const replaceSlideUrl = (slides: HomeAppearancePayload['slides']) =>
        slides.map((s) => (s.imageUrl === oldUrl ? { ...s, imageUrl: uploaded.downloadUrl } : s));
      await setDoc(
        doc(db, 'homeAppearance', 'default'),
        stripUndefined({
          id: 'default',
          status: homeAppearance.status,
          draft: {
            ...homeAppearance.draft,
            heroImageUrl:
              homeAppearance.draft.heroImageUrl === oldUrl
                ? uploaded.downloadUrl
                : homeAppearance.draft.heroImageUrl,
            slides: replaceSlideUrl(homeAppearance.draft.slides),
          },
          published: {
            ...homeAppearance.published,
            heroImageUrl:
              homeAppearance.published.heroImageUrl === oldUrl
                ? uploaded.downloadUrl
                : homeAppearance.published.heroImageUrl,
            slides: replaceSlideUrl(homeAppearance.published.slides),
          },
          updatedBy: firebaseUser.uid,
          publishedAt: homeAppearance.publishedAt,
          updatedAt: serverTimestamp(),
        })
      ).catch(() => {});
    }
    if (
      siteBranding.draft.logoUrl === oldUrl ||
      siteBranding.published.logoUrl === oldUrl ||
      siteBranding.draft.headerImageUrl === oldUrl ||
      siteBranding.published.headerImageUrl === oldUrl
    ) {
      await setDoc(
        doc(db, 'siteBranding', 'default'),
        stripUndefined({
          id: 'default',
          status: siteBranding.status,
          draft: {
            ...siteBranding.draft,
            logoUrl:
              siteBranding.draft.logoUrl === oldUrl
                ? uploaded.downloadUrl
                : siteBranding.draft.logoUrl,
            headerImageUrl:
              siteBranding.draft.headerImageUrl === oldUrl
                ? uploaded.downloadUrl
                : siteBranding.draft.headerImageUrl,
          },
          published: {
            ...siteBranding.published,
            logoUrl:
              siteBranding.published.logoUrl === oldUrl
                ? uploaded.downloadUrl
                : siteBranding.published.logoUrl,
            headerImageUrl:
              siteBranding.published.headerImageUrl === oldUrl
                ? uploaded.downloadUrl
                : siteBranding.published.headerImageUrl,
          },
          updatedBy: firebaseUser.uid,
          publishedAt: siteBranding.publishedAt,
          updatedAt: serverTimestamp(),
        })
      ).catch(() => {});
    }
    await deleteStoragePathIfExists(asset.storagePath);
    await logAdminActivity('replace_media', 'mediaAssets', asset.id, `Mengganti file media "${asset.name}"`);
  };

  const handleDeleteMedia = async (asset: MediaAssetItem) => {
    await deleteDoc(doc(db, 'mediaAssets', asset.id));
    await deleteStoragePathIfExists(asset.storagePath);
    await logAdminActivity('delete_media', 'mediaAssets', asset.id, `Menghapus media "${asset.name}" (${asset.id})`);
  };

  const handleSaveHomeDraft = async (draft: HomeAppearancePayload) => {
    if (!firebaseUser) return;
    await setDoc(
      doc(db, 'homeAppearance', 'default'),
      stripUndefined({
        id: 'default',
        status: rawHomeAppearance ? homeAppearance.status : 'draft',
        draft,
        published: homeAppearance.published,
        updatedBy: firebaseUser.uid,
        publishedAt: homeAppearance.publishedAt,
        updatedAt: serverTimestamp(),
      })
    );
    await logAdminActivity('save_home_draft', 'homeAppearance', 'default', 'Menyimpan draft foto & banner beranda');
  };

  const handlePublishHome = async (payload: HomeAppearancePayload) => {
    if (!firebaseUser) return;
    await setDoc(
      doc(db, 'homeAppearance', 'default'),
      stripUndefined({
        id: 'default',
        status: 'published',
        draft: payload,
        published: payload,
        updatedBy: firebaseUser.uid,
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await logAdminActivity('publish_home_appearance', 'homeAppearance', 'default', 'Mempublikasikan tampilan foto & banner beranda');
  };

  const handleSaveBrandingDraft = async (draft: SiteBrandingPayload) => {
    if (!firebaseUser) return;
    await setDoc(
      doc(db, 'siteBranding', 'default'),
      stripUndefined({
        id: 'default',
        status: rawSiteBranding ? siteBranding.status : 'draft',
        draft,
        published: siteBranding.published,
        updatedBy: firebaseUser.uid,
        publishedAt: siteBranding.publishedAt,
        updatedAt: serverTimestamp(),
      })
    );
    await logAdminActivity('save_branding_draft', 'siteBranding', 'default', 'Menyimpan draft logo & header website');
  };

  const handlePublishBranding = async (payload: SiteBrandingPayload) => {
    if (!firebaseUser) return;
    await setDoc(
      doc(db, 'siteBranding', 'default'),
      stripUndefined({
        id: 'default',
        status: 'published',
        draft: payload,
        published: payload,
        updatedBy: firebaseUser.uid,
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await logAdminActivity('publish_site_branding', 'siteBranding', 'default', 'Mempublikasikan logo & header website');
  };

  const handleLogReadingSession = async (payload: {
    book: Book;
    pagesRead: number;
    minutesSpent: number;
    activityDate: string;
    note: string;
  }) => {
    if (!firebaseUser) return;
    await ensureBookInFirestore(payload.book);
    const logId = `rlog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const logDoc: Record<string, unknown> = {
      id: logId,
      userId: firebaseUser.uid,
      bookId: payload.book.id,
      bookTitle: payload.book.title.slice(0, 200),
      bookCategory: payload.book.category.slice(0, 80),
      pagesRead: Math.max(0, Math.round(payload.pagesRead)),
      minutesSpent: Math.max(0, Math.round(payload.minutesSpent)),
      activityDate: payload.activityDate,
      createdAt: serverTimestamp(),
    };
    if (payload.note) logDoc.note = payload.note.slice(0, 240);

    const entryId = `${firebaseUser.uid}_${payload.book.id}`;
    const existingEntry = myReadingList.find((e) => e.id === entryId);
    const batch = writeBatch(db);
    batch.set(doc(db, 'readingLogs', logId), logDoc);

    if (existingEntry) {
      batch.update(doc(db, 'readingList', entryId), {
        pagesRead: existingEntry.pagesRead + Math.max(0, Math.round(payload.pagesRead)),
        minutesSpent: existingEntry.minutesSpent + Math.max(0, Math.round(payload.minutesSpent)),
        status: existingEntry.status === 'want_to_read' ? 'reading' : existingEntry.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'readingList', entryId), {
        id: entryId,
        userId: firebaseUser.uid,
        bookId: payload.book.id,
        bookTitle: payload.book.title.slice(0, 200),
        bookAuthor: payload.book.author.slice(0, 120),
        bookCategory: payload.book.category.slice(0, 80),
        status: 'reading',
        pagesRead: Math.max(0, Math.round(payload.pagesRead)),
        totalPages: Math.max(1, payload.book.pageCount),
        minutesSpent: Math.max(0, Math.round(payload.minutesSpent)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  };

  const handleDeleteReadingLog = async (logId: string) => {
    await deleteDoc(doc(db, 'readingLogs', logId));
  };

  /* =====================================================================
   * PHASE 2 HELPERS & HANDLERS (FITUR 6–10)
   * ===================================================================== */
  const handleSeedDefaultChallenges = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    const defaults = buildDefaultChallenges();
    const batch = writeBatch(db);
    defaults.forEach((c) => {
      batch.set(
        doc(db, 'challenges', c.id),
        stripUndefined({
          ...c,
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });
    await batch.commit();
    setBannerMessage({ type: 'success', text: '5 template Reading Challenge awal berhasil dimuat.' });
  }, [firebaseUser, isAdmin]);

  const handleSeedDefaultBadges = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    const batch = writeBatch(db);
    DEFAULT_BADGES.forEach((b) => {
      batch.set(
        doc(db, 'badges', b.id),
        stripUndefined({
          ...b,
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });
    await batch.commit();
    setBannerMessage({ type: 'success', text: '7 badge awal berhasil dimuat ke Firestore.' });
  }, [firebaseUser, isAdmin]);

  const handleSeedDefaultQuotes = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    const batch = writeBatch(db);
    DEFAULT_QUOTES.forEach((q) => {
      batch.set(
        doc(db, 'quotes', q.id),
        stripUndefined({
          ...q,
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });
    await batch.commit();
    setBannerMessage({ type: 'success', text: '7 kutipan awal berhasil dimuat ke Firestore.' });
  }, [firebaseUser, isAdmin]);

  const handleSeedDefaultBookOfWeek = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    const item = buildDefaultBookOfWeek();
    const targetBookId = books.some((b) => b.id === item.bookId)
      ? item.bookId
      : books[0]?.id || item.bookId;
    await setDoc(
      doc(db, 'bookOfWeeks', item.id),
      stripUndefined({
        ...item,
        bookId: targetBookId,
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    setBannerMessage({ type: 'success', text: 'Contoh Book of the Week berhasil dipublikasikan.' });
  }, [firebaseUser, isAdmin, books]);

  // One-shot Admin-only auto-seed for empty Phase 2 collections
  useEffect(() => {
    if (
      !authReady ||
      !firebaseUser ||
      !isAdmin ||
      !challengesLoaded ||
      !badgesLoaded ||
      !quotesLoaded ||
      !bookOfWeeksLoaded ||
      seededPhaseTwoRef.current
    ) {
      return;
    }
    seededPhaseTwoRef.current = true;
    (async () => {
      try {
        if (rawChallenges.length === 0) await handleSeedDefaultChallenges();
        if (rawBadges.length === 0) await handleSeedDefaultBadges();
        if (rawQuotes.length === 0) await handleSeedDefaultQuotes();
        if (rawBookOfWeeks.length === 0) await handleSeedDefaultBookOfWeek();
      } catch (err) {
        console.warn('Auto-seed Tahap 2 dilewati:', err);
      }
    })();
  }, [
    authReady,
    firebaseUser,
    isAdmin,
    challengesLoaded,
    badgesLoaded,
    quotesLoaded,
    bookOfWeeksLoaded,
    rawChallenges.length,
    rawBadges.length,
    rawQuotes.length,
    rawBookOfWeeks.length,
    handleSeedDefaultChallenges,
    handleSeedDefaultBadges,
    handleSeedDefaultQuotes,
    handleSeedDefaultBookOfWeek,
  ]);

  // 6. Rekomendasi Buku Handlers
  const logRecommendationEvent = useCallback(
    async (book: Book, action: 'open' | 'favorite' | 'dismiss', source: RecommendationEventSource, recId?: string) => {
      if (!firebaseUser || isSuspended) return;
      const evId = `recev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      try {
        await setDoc(
          doc(db, 'recommendationEvents', evId),
          stripUndefined({
            id: evId,
            bookId: book.id,
            bookTitle: book.title.slice(0, 200),
            source,
            action,
            recommendationId: recId,
            activityDate: todayIsoDate(),
            createdAt: serverTimestamp(),
          })
        );
      } catch {
        // Non-blocking analytics
      }
    },
    [firebaseUser, isSuspended]
  );

  const handleOpenRecommendedBook = async (
    book: Book,
    source: RecommendationEventSource,
    recommendationId?: string
  ) => {
    setDetailBookId(book.id);
    if (firebaseUser && !isSuspended) {
      logRecommendationEvent(book, 'open', source, recommendationId);
      if (recommendationId && recommendations.some((r) => r.id === recommendationId)) {
        updateDoc(doc(db, 'recommendations', recommendationId), {
          clickCount: increment(1),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }
  };

  const handleTogglePreferredCategory = async (categoryName: string) => {
    if (!firebaseUser) {
      navigate('login');
      return;
    }
    const current = recommendationPref?.preferredCategories || [];
    const exists = current.includes(categoryName);
    const next = exists
      ? current.filter((c) => c !== categoryName)
      : [...current, categoryName].slice(0, 10);
    await setDoc(
      doc(db, 'recommendationPrefs', firebaseUser.uid),
      {
        userId: firebaseUser.uid,
        preferredCategories: next,
        dismissedBookIds: (recommendationPref?.dismissedBookIds || []).slice(-50),
        visitedAreas: (recommendationPref?.visitedAreas || []).slice(0, 20),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  };

  const handleDismissRecommendedBook = async (book: Book) => {
    if (!firebaseUser) {
      navigate('login');
      return;
    }
    const current = recommendationPref?.dismissedBookIds || [];
    if (current.includes(book.id)) return;
    const next = [...current, book.id].slice(-50);
    await setDoc(
      doc(db, 'recommendationPrefs', firebaseUser.uid),
      {
        userId: firebaseUser.uid,
        preferredCategories: (recommendationPref?.preferredCategories || []).slice(0, 10),
        dismissedBookIds: next,
        visitedAreas: (recommendationPref?.visitedAreas || []).slice(0, 20),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    logRecommendationEvent(book, 'dismiss', 'personalized');
    setBannerMessage({ type: 'info', text: `"${book.title}" disembunyikan dari rekomendasi Anda.` });
  };

  const handleResetDismissed = async () => {
    if (!firebaseUser) return;
    await setDoc(
      doc(db, 'recommendationPrefs', firebaseUser.uid),
      {
        userId: firebaseUser.uid,
        preferredCategories: recommendationPref?.preferredCategories || [],
        dismissedBookIds: [],
        visitedAreas: recommendationPref?.visitedAreas || [],
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    setBannerMessage({ type: 'success', text: 'Daftar buku yang disembunyikan telah dipulihkan.' });
  };

  const handleSaveRecommendation = async (data: {
    id?: string;
    bookId: string;
    groupTitle: string;
    groupType: RecommendationGroupType;
    reason: string;
    startDate: string;
    endDate: string;
    sortOrder: number;
    isActive: boolean;
  }) => {
    if (!firebaseUser) return;
    const id = data.id || `rec_${normalizeSlug(data.groupTitle)}_${Date.now().toString(36)}`;
    const ref = doc(db, 'recommendations', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        bookId: data.bookId,
        groupTitle: data.groupTitle.slice(0, 100),
        groupType: data.groupType,
        reason: data.reason.slice(0, 400),
        startDate: data.startDate,
        endDate: data.endDate,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id,
        bookId: data.bookId,
        groupTitle: data.groupTitle.slice(0, 100),
        groupType: data.groupType,
        reason: data.reason.slice(0, 400),
        startDate: data.startDate,
        endDate: data.endDate,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
        clickCount: 0,
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  };

  const handleDeleteRecommendation = async (id: string) => {
    await deleteDoc(doc(db, 'recommendations', id));
  };

  const handleToggleRecommendation = async (rec: BookRecommendation) => {
    await updateDoc(doc(db, 'recommendations', rec.id), {
      isActive: !rec.isActive,
      updatedAt: serverTimestamp(),
    });
  };

  // 7. Reading Challenge Handlers
  const handleJoinChallenge = async (challenge: ReadingChallenge) => {
    if (!firebaseUser) {
      navigate('login');
      return;
    }
    if (isSuspended) {
      setBannerMessage({ type: 'error', text: 'Akun Anda sedang ditangguhkan.' });
      return;
    }
    if (!rawChallenges.some((c) => c.id === challenge.id)) {
      setBannerMessage({
        type: 'info',
        text: 'Tantangan ini masih berupa pratinjau. Administrator perlu mempublikasikan tantangan terlebih dahulu.',
      });
      return;
    }
    const partId = `${firebaseUser.uid}_${challenge.id}`;
    await setDoc(doc(db, 'challengeParticipants', partId), {
      id: partId,
      challengeId: challenge.id,
      userId: firebaseUser.uid,
      userName: (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120),
      status: 'joined',
      progressValue: 0,
      targetValue: challenge.targetValue,
      rewardXpClaimed: 0,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setBannerMessage({ type: 'success', text: `Anda resmi bergabung dalam "${challenge.title}".` });
  };

  const handleClaimChallengeReward = async (
    challenge: ReadingChallenge,
    participant: ChallengeParticipant
  ) => {
    if (!firebaseUser || participant.status !== 'completed') return;
    await updateDoc(doc(db, 'challengeParticipants', participant.id), {
      status: 'claimed',
      rewardXpClaimed: challenge.rewardXp,
      claimedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setBannerMessage({
      type: 'success',
      text: `Hadiah "${challenge.rewardLabel}" berhasil diklaim!`,
    });
  };

  const handleSaveChallenge = async (
    data: Omit<ReadingChallenge, 'createdBy' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => {
    if (!firebaseUser) return;
    const id = data.id || `chal_${normalizeSlug(data.title)}_${Date.now().toString(36)}`;
    const ref = doc(db, 'challenges', id);
    const snap = await getDoc(ref);
    const payload = stripUndefined({
      ...data,
      id,
      updatedAt: serverTimestamp(),
    });
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdBy: firebaseUser.uid, createdAt: serverTimestamp() });
    }
  };

  const handleDeleteChallenge = async (id: string) => {
    await deleteDoc(doc(db, 'challenges', id));
  };

  const handleToggleArchiveChallenge = async (c: ReadingChallenge) => {
    await updateDoc(doc(db, 'challenges', c.id), {
      isArchived: !c.isArchived,
      updatedAt: serverTimestamp(),
    });
  };

  const handleToggleActiveChallenge = async (c: ReadingChallenge) => {
    await updateDoc(doc(db, 'challenges', c.id), {
      isActive: !c.isActive,
      updatedAt: serverTimestamp(),
    });
  };

  // 8. Badge Handlers
  const handleSaveBadge = async (
    data: Omit<BadgeDefinition, 'createdBy' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => {
    if (!firebaseUser) return;
    const id = data.id || `badge_${normalizeSlug(data.code || data.name)}`;
    const ref = doc(db, 'badges', id);
    const snap = await getDoc(ref);
    const payload = stripUndefined({
      ...data,
      id,
      updatedAt: serverTimestamp(),
    });
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdBy: firebaseUser.uid, createdAt: serverTimestamp() });
    }
  };

  const handleDeleteBadge = async (id: string) => {
    await deleteDoc(doc(db, 'badges', id));
  };

  const handleToggleBadge = async (b: BadgeDefinition) => {
    await updateDoc(doc(db, 'badges', b.id), {
      isActive: !b.isActive,
      updatedAt: serverTimestamp(),
    });
  };

  // 9. Quote of the Day Handlers
  const handleToggleQuoteLike = async (quote: DailyQuote) => {
    if (!firebaseUser) {
      navigate('login');
      return;
    }
    if (isSuspended) {
      setBannerMessage({ type: 'error', text: 'Akun Anda sedang ditangguhkan.' });
      return;
    }
    if (!rawQuotes.some((q) => q.id === quote.id)) {
      setBannerMessage({
        type: 'info',
        text: 'Kutipan ini masih berupa pratinjau. Administrator perlu mempublikasikan kutipan terlebih dahulu.',
      });
      return;
    }
    const likeId = `${firebaseUser.uid}_${quote.id}`;
    const alreadyLiked = quoteLikes.some((l) => l.id === likeId);
    const batch = writeBatch(db);
    if (alreadyLiked) {
      batch.delete(doc(db, 'quoteLikes', likeId));
      batch.update(doc(db, 'quotes', quote.id), {
        likeCount: Math.max(0, (quote.likeCount || 0) - 1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'quoteLikes', likeId), {
        id: likeId,
        userId: firebaseUser.uid,
        quoteId: quote.id,
        quoteText: quote.text.slice(0, 600),
        quoteAuthor: quote.author.slice(0, 120),
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'quotes', quote.id), {
        likeCount: (quote.likeCount || 0) + 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  };

  const handleSaveQuote = async (data: {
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
  }) => {
    if (!firebaseUser) return;
    const id = data.id || `quote_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const ref = doc(db, 'quotes', id);
    const snap = await getDoc(ref);
    const payload = stripUndefined({
      ...data,
      id,
      updatedAt: serverTimestamp(),
    });
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdBy: firebaseUser.uid,
        likeCount: 0,
        createdAt: serverTimestamp(),
      });
    }
    setBannerMessage({ type: 'success', text: 'Kutipan berhasil disimpan.' });
  };

  const handleDeleteQuote = async (id: string) => {
    await deleteDoc(doc(db, 'quotes', id));
  };

  const handleToggleQuote = async (q: DailyQuote) => {
    await updateDoc(doc(db, 'quotes', q.id), {
      isActive: !q.isActive,
      updatedAt: serverTimestamp(),
    });
  };

  // 10. Book of the Week Handlers
  const handleOpenBookOfWeek = (item: BookOfTheWeek) => {
    navigate('buku-minggu-ini');
    if (
      firebaseUser &&
      !isSuspended &&
      rawBookOfWeeks.some((b) => b.id === item.id) &&
      !viewedBowSessionRef.current.has(item.id)
    ) {
      viewedBowSessionRef.current.add(item.id);
      updateDoc(doc(db, 'bookOfWeeks', item.id), {
        viewCount: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handleSaveBookOfWeek = async (data: {
    id?: string;
    bookId: string;
    weekStartDate: string;
    weekEndDate: string;
    headline: string;
    curatorNote: string;
    highlightPoints: string[];
    isActive: boolean;
  }) => {
    if (!firebaseUser) return;
    const id = data.id || `bow_${normalizeSlug(data.bookId)}_${Date.now().toString(36)}`;
    const ref = doc(db, 'bookOfWeeks', id);
    const snap = await getDoc(ref);
    const adminName = profile?.displayName || firebaseUser.displayName || firebaseUser.email || 'Admin';
    const linkedTitle = books.find((b) => b.id === data.bookId)?.title || data.bookId;
    const payload = stripUndefined({
      ...data,
      id,
      updatedAt: serverTimestamp(),
    });
    if (snap.exists()) {
      const existingData = snap.data() as BookOfTheWeek;
      const entry: BookOfWeekChangeEntry = {
        action: 'updated',
        summary: `Memperbarui "${linkedTitle}" (${data.weekStartDate} s.d. ${data.weekEndDate}) · ${data.isActive ? 'Aktif' : 'Nonaktif'}`,
        adminName,
        timestampIso: new Date().toISOString(),
      };
      const prevHistory = Array.isArray(existingData.changeHistory) ? existingData.changeHistory : [];
      await updateDoc(ref, {
        ...payload,
        changeHistory: [entry, ...prevHistory].slice(0, 20),
      });
    } else {
      const entry: BookOfWeekChangeEntry = {
        action: 'created',
        summary: `Membuat jadwal "${linkedTitle}" (${data.weekStartDate} s.d. ${data.weekEndDate})`,
        adminName,
        timestampIso: new Date().toISOString(),
      };
      await setDoc(ref, {
        ...payload,
        createdBy: firebaseUser.uid,
        viewCount: 0,
        changeHistory: [entry],
        createdAt: serverTimestamp(),
      });
    }
    setBannerMessage({ type: 'success', text: 'Book of the Week berhasil disimpan.' });
  };

  const handleDeleteBookOfWeek = async (id: string) => {
    await deleteDoc(doc(db, 'bookOfWeeks', id));
  };

  const handleToggleBookOfWeek = async (item: BookOfTheWeek) => {
    const nextActive = !item.isActive;
    const adminName = profile?.displayName || firebaseUser?.displayName || firebaseUser?.email || 'Admin';
    const entry: BookOfWeekChangeEntry = {
      action: nextActive ? 'activated' : 'deactivated',
      summary: `${nextActive ? 'Mengaktifkan' : 'Menonaktifkan'} periode ${item.weekStartDate} s.d. ${item.weekEndDate}`,
      adminName,
      timestampIso: new Date().toISOString(),
    };
    const prevHistory = Array.isArray(item.changeHistory) ? item.changeHistory : [];
    await updateDoc(doc(db, 'bookOfWeeks', item.id), {
      isActive: nextActive,
      changeHistory: [entry, ...prevHistory].slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  };

  // Derived Phase 2 Collections (graceful fallback to defaults before admin seeds)
  const challenges = useMemo(
    () =>
      rawChallenges.length > 0
        ? rawChallenges
        : (buildDefaultChallenges() as ReadingChallenge[]),
    [rawChallenges]
  );

  const badges = useMemo(
    () => (rawBadges.length > 0 ? rawBadges : (DEFAULT_BADGES as BadgeDefinition[])),
    [rawBadges]
  );

  const quotes = useMemo(
    () => (rawQuotes.length > 0 ? rawQuotes : (DEFAULT_QUOTES as DailyQuote[])),
    [rawQuotes]
  );

  const bookOfWeeks = useMemo(
    () =>
      rawBookOfWeeks.length > 0
        ? rawBookOfWeeks
        : ([buildDefaultBookOfWeek()] as BookOfTheWeek[]),
    [rawBookOfWeeks]
  );

  const myChallengeParticipants = useMemo(
    () =>
      firebaseUser
        ? challengeParticipants.filter((p) => p.userId === firebaseUser.uid)
        : [],
    [challengeParticipants, firebaseUser]
  );

  const myUserBadges = useMemo(
    () => (firebaseUser ? userBadges.filter((ub) => ub.userId === firebaseUser.uid) : []),
    [userBadges, firebaseUser]
  );

  const myQuoteLikes = useMemo(
    () => (firebaseUser ? quoteLikes.filter((l) => l.userId === firebaseUser.uid) : []),
    [quoteLikes, firebaseUser]
  );

  const challengeParticipantCounts = useMemo(() => {
    const map = new Map<string, number>();
    challengeParticipants.forEach((p) => map.set(p.challengeId, (map.get(p.challengeId) || 0) + 1));
    return map;
  }, [challengeParticipants]);

  // Derived Collections
  const myLoans = useMemo(
    () => (firebaseUser ? loans.filter((l) => l.userId === firebaseUser.uid) : []),
    [loans, firebaseUser]
  );

  const myActiveLoans = useMemo(
    () => myLoans.filter((l) => l.status !== 'returned'),
    [myLoans]
  );

  const myOverdueLoans = useMemo(
    () =>
      myActiveLoans.filter(
        (l) => l.status === 'overdue' || hitungDetailTenggat(l.dueAt, nowMs).isOverdue
      ),
    [myActiveLoans, nowMs]
  );

  const myNotifications = useMemo(
    () => (firebaseUser ? notifications.filter((n) => n.userId === firebaseUser.uid) : []),
    [notifications, firebaseUser]
  );

  const unreadNotifCount = useMemo(
    () => myNotifications.filter((n) => !n.isRead).length,
    [myNotifications]
  );

  const activeLoanByBookId = useMemo(() => {
    const map = new Map<string, Loan>();
    for (const loan of myActiveLoans) {
      map.set(loan.bookId, loan);
    }
    return map;
  }, [myActiveLoans]);

  const myFavorites = useMemo(
    () => (firebaseUser ? favorites.filter((f) => f.userId === firebaseUser.uid) : []),
    [favorites, firebaseUser]
  );

  const myFavoriteBookIds = useMemo(
    () => new Set(myFavorites.map((f) => f.bookId)),
    [myFavorites]
  );

  const favoriteCountByBookId = useMemo(() => {
    const map = new Map<string, number>();
    favorites.forEach((f) => map.set(f.bookId, (map.get(f.bookId) || 0) + 1));
    return map;
  }, [favorites]);

  const myReservations = useMemo(
    () => (firebaseUser ? reservations.filter((r) => r.userId === firebaseUser.uid) : []),
    [reservations, firebaseUser]
  );

  const activeReservationByBookId = useMemo(() => {
    const map = new Map<string, BookReservation>();
    myReservations.forEach((r) => {
      if (['pending', 'approved', 'queued', 'ready'].includes(r.status)) {
        map.set(r.bookId, r);
      }
    });
    return map;
  }, [myReservations]);

  const allVisibleReviews = useMemo(() => {
    const map = new Map<string, BookReview>();
    publicReviews.forEach((r) => map.set(r.id, r));
    myReviews.forEach((r) => map.set(r.id, r));
    if (isAdmin) adminReviews.forEach((r) => map.set(r.id, r));
    return Array.from(map.values()).sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
  }, [publicReviews, myReviews, adminReviews, isAdmin]);

  const ratingSummaryByBookId = useMemo(() => {
    const sums = new Map<string, { total: number; count: number }>();
    allVisibleReviews
      .filter((r) => r.moderationStatus === 'approved')
      .forEach((r) => {
        const prev = sums.get(r.bookId) || { total: 0, count: 0 };
        sums.set(r.bookId, { total: prev.total + r.rating, count: prev.count + 1 });
      });
    const out = new Map<string, { avg: number; count: number }>();
    sums.forEach((val, key) => out.set(key, { avg: val.total / val.count, count: val.count }));
    return out;
  }, [allVisibleReviews]);

  const popularityByBookId = useMemo(() => {
    const map = new Map<string, number>();
    loans.forEach((l) => map.set(l.bookId, (map.get(l.bookId) || 0) + 1));
    favorites.forEach((f) => map.set(f.bookId, (map.get(f.bookId) || 0) + 2));
    return map;
  }, [loans, favorites]);

  const myReadingList = useMemo(
    () => (firebaseUser ? readingList.filter((e) => e.userId === firebaseUser.uid) : []),
    [readingList, firebaseUser]
  );

  const myReadingLogs = useMemo(
    () => (firebaseUser ? readingLogs.filter((l) => l.userId === firebaseUser.uid) : []),
    [readingLogs, firebaseUser]
  );

  const earnedBadgeIds = useMemo(() => new Set(myUserBadges.map((b) => b.badgeId)), [myUserBadges]);

  const questProgressCtx = useMemo<QuestProgressContext>(
    () => ({
      shelfCount: myReadingList.length,
      completedBookCount: myReadingList.filter((e) => e.status === 'completed').length,
      reviewCount: myReviews.length,
      joinedChallengeCount: myChallengeParticipants.length,
      completedQuizCount: myQuizAttempts.filter((a) => a.passed).length,
      favoriteCount: myFavorites.length,
      savedQuoteCount: myQuoteLikes.length,
      explored3d,
    }),
    [
      myReadingList,
      myReviews.length,
      myChallengeParticipants.length,
      myQuizAttempts,
      myFavorites.length,
      myQuoteLikes.length,
      explored3d,
    ]
  );

  const claimableQuestCount = useMemo(() => {
    const today = todayIsoDate();
    return quests.filter((q) => {
      const pk = getQuestPeriodKey(q, today);
      const p = myQuestParticipants.find((item) => item.questId === q.id && item.periodKey === pk);
      const prog = computeQuestProgress(q, questProgressCtx);
      return getQuestStatus(q, p, prog, today) === 'claimable';
    }).length;
  }, [quests, myQuestParticipants, questProgressCtx]);

  const achievementProgressCtx = useMemo<AchievementProgressCtx>(() => {
    const completedList = myReadingList.filter((e) => e.status === 'completed');
    const pagesRead = myReadingLogs.reduce((sum, l) => sum + (l.pagesRead || 0), 0);
    const distinctCats = new Set(completedList.map((e) => e.bookCategory).filter(Boolean)).size;
    return {
      booksCompleted: completedList.length,
      pagesRead,
      reviewsWritten: myReviews.length,
      favoritesSaved: myFavorites.length,
      quotesSaved: myQuoteLikes.length,
      challengesCompleted: myChallengeParticipants.filter((p) => p.status === 'completed').length,
      quizzesPassed: myQuizAttempts.filter((a) => a.passed).length,
      questsClaimed: myQuestParticipants.filter((p) => p.status === 'claimed').length,
      dailyClaims: myRewardClaims.filter((c) => c.status === 'claimed').length,
      dailyStreak: myRewardStreak?.longestStreak || myRewardStreak?.currentStreak || 0,
      badgesEarned: myUserBadges.length,
      xpTotal: myTotalXp,
      roomDecorated: myRoom?.placements?.length || 0,
      explored3d: explored3d ? 1 : 0,
      distinctCategories: distinctCats,
    };
  }, [
    myReadingList,
    myReadingLogs,
    myReviews.length,
    myFavorites.length,
    myQuoteLikes.length,
    myChallengeParticipants,
    myQuizAttempts,
    myQuestParticipants,
    myRewardClaims,
    myRewardStreak,
    myUserBadges.length,
    myTotalXp,
    myRoom,
    explored3d,
  ]);

  const filteredBooks = useMemo(
    () =>
      filterAndSortBooks(books, searchFilters, ratingSummaryByBookId, popularityByBookId),
    [books, searchFilters, ratingSummaryByBookId, popularityByBookId]
  );

  const zeroResultSuggestions = useMemo(
    () => (filteredBooks.length === 0 ? getSearchSuggestions(books, searchFilters.query) : []),
    [books, filteredBooks.length, searchFilters.query]
  );

  const detailBook = useMemo(
    () => (detailBookId ? books.find((b) => b.id === detailBookId) || null : null),
    [books, detailBookId]
  );

  const myActiveReservationCount = useMemo(
    () => activeReservationByBookId.size,
    [activeReservationByBookId]
  );

  const myCompletedReadingCount = useMemo(
    () => myReadingList.filter((e) => e.status === 'completed').length,
    [myReadingList]
  );

  const todayStr = todayIsoDate();
  const dailyQuoteMeta = useMemo(
    () => pickDailyQuoteWithMeta(quotes, todayStr),
    [quotes, todayStr]
  );
  const dailyQuote = dailyQuoteMeta.quote;
  const currentBookOfWeek = useMemo(
    () => pickCurrentBookOfWeek(bookOfWeeks, todayStr),
    [bookOfWeeks, todayStr]
  );
  const currentBookOfWeekBook = useMemo(
    () =>
      currentBookOfWeek
        ? books.find((b) => b.id === currentBookOfWeek.bookId) || null
        : null,
    [books, currentBookOfWeek]
  );
  const isDailyQuoteLiked = useMemo(
    () => (dailyQuote ? myQuoteLikes.some((l) => l.quoteId === dailyQuote.id) : false),
    [dailyQuote, myQuoteLikes]
  );

  const detailSimilarBooks = useMemo(() => {
    if (!detailBook) return [];
    const dismissed = new Set(recommendationPref?.dismissedBookIds || []);
    return computeSimilarBooks(detailBook, books, dismissed, 4).map((s) => ({
      book: s.book,
      reason: s.reason,
    }));
  }, [detailBook, books, recommendationPref?.dismissedBookIds]);

  const badgeProgressContext: BadgeProgressContext = useMemo(
    () => ({
      readingList: myReadingList,
      readingLogs: myReadingLogs,
      participants: myChallengeParticipants,
      myReviews,
      myFavorites,
      visitedAreasCount: (recommendationPref?.visitedAreas || []).length,
    }),
    [myReadingList, myReadingLogs, myChallengeParticipants, myReviews, myFavorites, recommendationPref?.visitedAreas]
  );

  // Track visited areas for Library Explorer badge
  useEffect(() => {
    if (!authReady || !firebaseUser || isSuspended || !EXPLORABLE_AREAS.has(activeNav)) return;
    const existing = recommendationPref?.visitedAreas || [];
    if (existing.includes(activeNav)) return;
    const key = `${firebaseUser.uid}_${activeNav}`;
    if (visitedAreaWriteRef.current.has(key)) return;
    visitedAreaWriteRef.current.add(key);
    const nextAreas = Array.from(new Set([...existing, activeNav])).slice(0, 20);
    setDoc(
      doc(db, 'recommendationPrefs', firebaseUser.uid),
      {
        userId: firebaseUser.uid,
        preferredCategories: recommendationPref?.preferredCategories || [],
        dismissedBookIds: recommendationPref?.dismissedBookIds || [],
        visitedAreas: nextAreas,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {
      visitedAreaWriteRef.current.delete(key);
    });
  }, [authReady, firebaseUser, isSuspended, activeNav, recommendationPref?.visitedAreas, recommendationPref?.preferredCategories, recommendationPref?.dismissedBookIds]);

  // Auto-sync real Reading Challenge progress & completion notification
  useEffect(() => {
    if (!authReady || !firebaseUser || isSuspended || rawChallenges.length === 0) return;
    myChallengeParticipants.forEach((p) => {
      if (p.status === 'claimed') return;
      const chal = rawChallenges.find((c) => c.id === p.challengeId);
      if (!chal) return;
      const computed = computeChallengeProgress(chal, myReadingList, myReadingLogs);
      const monotonic = Math.max(p.progressValue || 0, computed);
      const shouldComplete = p.status === 'joined' && monotonic >= chal.targetValue;
      const shouldUpdateProgress = monotonic > (p.progressValue || 0);
      if (!shouldComplete && !shouldUpdateProgress) return;

      const syncKey = `${p.id}_${monotonic}_${shouldComplete ? 'done' : 'prog'}`;
      if (syncedChallengeKeysRef.current.has(syncKey)) return;
      syncedChallengeKeysRef.current.add(syncKey);

      (async () => {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'challengeParticipants', p.id), {
            progressValue: monotonic,
            status: shouldComplete ? 'completed' : p.status,
            ...(shouldComplete ? { completedAt: serverTimestamp() } : {}),
            updatedAt: serverTimestamp(),
          });
          if (shouldComplete) {
            const notifId = `chal_done_${firebaseUser.uid}_${chal.id}`;
            batch.set(doc(db, 'notifications', notifId), {
              id: notifId,
              userId: firebaseUser.uid,
              userEmail: firebaseUser.email || 'anggota@pustaka.local',
              userName: (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120),
              challengeId: chal.id,
              bookId: chal.id,
              bookTitle: chal.title.slice(0, 200),
              type: 'challenge_completed',
              title: `Tantangan Selesai: ${chal.title}`.slice(0, 160),
              message: `Selamat! Anda telah menyelesaikan Reading Challenge "${chal.title}". Klaim hadiah ${chal.rewardLabel} di halaman Challenge.`,
              overdueDays: 0,
              isRead: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
          if (shouldComplete) {
            setBannerMessage({
              type: 'success',
              text: `Selamat! Reading Challenge "${chal.title}" selesai.`,
            });
          }
        } catch {
          syncedChallengeKeysRef.current.delete(syncKey);
        }
      })();
    });
  }, [authReady, firebaseUser, isSuspended, rawChallenges, myChallengeParticipants, myReadingList, myReadingLogs, profile?.displayName]);

  // Auto-award newly earned Badges (deterministic ID prevents duplicates)
  useEffect(() => {
    if (!authReady || !firebaseUser || isSuspended || rawBadges.length === 0) return;
    const earnedIds = new Set(myUserBadges.map((ub) => ub.badgeId));
    rawBadges.forEach((badge) => {
      if (!badge.isActive || earnedIds.has(badge.id)) return;
      const progress = computeBadgeProgress(badge, badgeProgressContext);
      if (progress < badge.targetValue) return;
      const awardId = `${firebaseUser.uid}_${badge.id}`;
      if (awardedBadgeKeysRef.current.has(awardId)) return;
      awardedBadgeKeysRef.current.add(awardId);

      (async () => {
        try {
          const existingSnap = await getDoc(doc(db, 'userBadges', awardId));
          if (existingSnap.exists()) return;
          const batch = writeBatch(db);
          batch.set(doc(db, 'userBadges', awardId), {
            id: awardId,
            userId: firebaseUser.uid,
            userName: (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120),
            badgeId: badge.id,
            badgeName: badge.name.slice(0, 100),
            badgeCategory: badge.category,
            rewardXp: badge.rewardXp,
            earnedAt: serverTimestamp(),
          });
          const notifId = `badge_earned_${firebaseUser.uid}_${badge.id}`;
          batch.set(doc(db, 'notifications', notifId), {
            id: notifId,
            userId: firebaseUser.uid,
            userEmail: firebaseUser.email || 'anggota@pustaka.local',
            userName: (profile?.displayName || firebaseUser.displayName || 'Anggota').slice(0, 120),
            badgeId: badge.id,
            bookId: badge.id,
            bookTitle: badge.name.slice(0, 200),
            type: 'badge_earned',
            title: `Badge Baru: ${badge.name}`.slice(0, 160),
            message: `Luar biasa! Anda meraih badge "${badge.name}" (+${badge.rewardXp} XP). Lihat koleksi lengkap di halaman Badge.`,
            overdueDays: 0,
            isRead: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          setBannerMessage({
            type: 'success',
            text: `Badge baru diraih: "${badge.name}" (+${badge.rewardXp} XP)!`,
          });
        } catch {
          awardedBadgeKeysRef.current.delete(awardId);
        }
      })();
    });
  }, [authReady, firebaseUser, isSuspended, rawBadges, myUserBadges, badgeProgressContext, profile?.displayName]);

  const navItems: { id: NavSection; label: string }[] = useMemo(() => {
    if (!firebaseUser) {
      return [
        { id: 'katalog', label: 'Katalog' },
        { id: 'rekomendasi', label: 'Rekomendasi' },
        { id: 'challenge', label: 'Challenge' },
        { id: 'badge', label: 'Badge' },
        { id: 'kutipan', label: 'Kutipan' },
        { id: 'buku-minggu-ini', label: 'Pilihan Minggu' },
      ];
    }
    if (isAdmin) {
      return [
        { id: 'katalog', label: 'Katalog' },
        { id: 'rekomendasi', label: 'Rekomendasi' },
        { id: 'challenge', label: 'Challenge' },
        { id: 'badge', label: 'Badge' },
        { id: 'dashboard', label: 'Dasbor' },
        { id: 'favorit', label: 'Favorit' },
        { id: 'reservasi', label: 'Reservasi' },
        { id: 'statistik', label: 'Statistik' },
        {
          id: 'notifikasi',
          label: `Notifikasi${unreadNotifCount > 0 ? ` (${unreadNotifCount})` : ''}`,
        },
        { id: 'profil', label: 'Profil' },
        { id: 'admin', label: 'Admin' },
      ];
    }
    return [
      { id: 'katalog', label: 'Katalog' },
      { id: 'rekomendasi', label: 'Rekomendasi' },
      { id: 'challenge', label: 'Challenge' },
      { id: 'badge', label: 'Badge' },
      { id: 'dashboard', label: 'Dasbor' },
      { id: 'favorit', label: 'Favorit' },
      { id: 'reservasi', label: 'Reservasi' },
      { id: 'statistik', label: 'Statistik' },
      {
        id: 'pinjaman',
        label: `Pinjaman${myActiveLoans.length > 0 ? ` (${myActiveLoans.length})` : ''}`,
      },
      {
        id: 'notifikasi',
        label: `Notifikasi${unreadNotifCount > 0 ? ` (${unreadNotifCount})` : ''}`,
      },
      { id: 'profil', label: 'Profil' },
    ];
  }, [firebaseUser, isAdmin, myActiveLoans.length, unreadNotifCount]);

  const handleAuthModeChange = (mode: AuthMode) => {
    setAuthError(null);
    setAuthInfo(null);
    navigate(mode);
  };

  const renderAuthView = (mode: AuthMode) => (
    <AuthView
      mode={mode}
      busy={authBusy}
      errorMessage={authError}
      infoMessage={authInfo}
      branding={publishedBranding}
      onChangeMode={handleAuthModeChange}
      onMemberLogin={handleMemberLogin}
      onMemberRegister={handleMemberRegister}
      onAdminLogin={handleAdminLogin}
      onGoogleLogin={handleGoogleLogin}
      onResetPassword={handleResetPassword}
      onBackToCatalog={() => navigate('katalog')}
    />
  );

  const memberSidebarGroups = useMemo(
    () =>
      buildMemberMenuGroups({
        isSignedIn: Boolean(firebaseUser),
        isAdmin,
        activeLoanCount: myActiveLoans.length,
        unreadNotifCount,
        claimableQuestCount,
        dailyRewardAvailable,
      }),
    [firebaseUser, isAdmin, myActiveLoans.length, unreadNotifCount, claimableQuestCount, dailyRewardAvailable]
  );

  const adminSidebarGroups = useMemo(
    () =>
      buildAdminMenuGroups({
        overdueCount: loans.filter(
          (l) => l.status === 'overdue' || (l.status === 'active' && hitungDetailTenggat(l.dueAt, nowMs).isOverdue)
        ).length,
        pendingReservations: reservations.filter((r) => r.status === 'pending').length,
        openReports: reviewReports.filter((r) => r.status === 'open').length,
        unreadNotifs: notifications.filter((n) => !n.isRead).length,
      }),
    [loans, nowMs, reservations, reviewReports, notifications]
  );

  const isAdminSidebarMode = activeNav === 'admin' && Boolean(firebaseUser) && isAdmin;

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#0F2740] flex">
      {/* Unified Persistent Collapsible Sidebar (Member or Admin) */}
      {isAdminSidebarMode ? (
        <AppSidebar
          isAdminMode
          groups={adminSidebarGroups}
          activeId={adminTab}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileMenuOpen}
          branding={publishedBranding}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onBrandClick={() => setAdminTab('aktivitas')}
          onSelect={(id) => {
            if (id === '__logout') {
              void handleSignOut();
            } else if (id === '__back_member') {
              navigate('katalog');
            } else {
              setAdminTab(id);
            }
          }}
        />
      ) : (
        <AppSidebar
          isAdminMode={false}
          groups={memberSidebarGroups}
          activeId={activeNav}
          activeLabelHint={sidebarLabelHint}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileMenuOpen}
          branding={publishedBranding}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onBrandClick={() => {
            setSidebarLabelHint('Beranda');
            navigate('katalog');
          }}
          onSelect={(id, label) => {
            if (id === '__logout') {
              void handleSignOut();
            } else {
              setSidebarLabelHint(id === 'katalog' ? label : undefined);
              navigate(id);
            }
          }}
        />
      )}

      {/* Right Shell (Slim Header + Fluid Main + Footer) */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          sidebarCollapsed ? 'md:pl-[72px]' : 'md:pl-64'
        }`}
      >
        {/* Slim Clean Top Header (No Main Menu Links — Moved to Left Sidebar) */}
        <header className="sticky top-0 z-30 h-16 bg-[#EFF7FC]/95 backdrop-blur-sm border-b border-[#CBE0EE] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu sidebar"
              className="md:hidden p-2 rounded-lg text-[#0F2740] hover:bg-[#E0F2FE] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            {publishedBranding.placements.topbar.enabled && (
              <button
                type="button"
                onClick={() => navigate('katalog')}
                className="md:hidden focus:outline-none"
              >
                <TatangLibLogo compact branding={publishedBranding} placement="topbar" />
              </button>
            )}
            {publishedBranding.placements.topbar.enabled &&
              (publishedBranding.logoUrl || publishedBranding.placements.topbar.showHeaderImage) && (
                <button
                  type="button"
                  onClick={() => navigate('katalog')}
                  className="hidden md:inline-flex items-center gap-2 focus:outline-none shrink-0"
                >
                  <TatangLibLogo branding={publishedBranding} placement="topbar" />
                  {publishedBranding.placements.topbar.showHeaderImage && publishedBranding.headerImageUrl && (
                    <img
                      src={publishedBranding.headerImageUrl}
                      alt={publishedBranding.headerImageAlt || 'Header'}
                      referrerPolicy="no-referrer"
                      className="h-9 w-28 rounded border border-[#CBE0EE] object-cover"
                    />
                  )}
                </button>
              )}
            <button
              type="button"
              onClick={() => navigate('pencarian-lanjutan')}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 text-xs text-slate-600 bg-white border border-[#CBE0EE] rounded-lg hover:border-[#0284C7] transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-[#0369A1]" />
              <span>Cari koleksi buku...</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {firebaseUser && (
              <button
                type="button"
                onClick={() => navigate('level-xp')}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono font-semibold text-[#0369A1] bg-[#E0F2FE] border border-[#BAE6FD] rounded-lg hover:bg-[#BAE6FD]/60"
                title={`Level ${myLevelInfo.currentLevel.level}: ${myLevelInfo.currentLevel.name}`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>LVL {myLevelInfo.currentLevel.level}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('notifikasi')}
              aria-label="Notifikasi"
              className="relative p-2 rounded-lg text-[#0F2740] bg-white border border-[#CBE0EE] hover:bg-[#FAF6EE]"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#B91C1C] text-white text-[10px] font-mono font-bold flex items-center justify-center">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            {firebaseUser ? (
              <button
                type="button"
                onClick={() => navigate('profil')}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#FAF6EE] max-w-[170px]"
              >
                <UserCircle className="w-4 h-4 text-[#0369A1] shrink-0" />
                <span className="truncate hidden sm:inline">
                  {profile?.displayName || firebaseUser.displayName || 'Profil'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('login')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0369A1] rounded-lg hover:bg-[#075985]"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Content Container */}
        <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-7 space-y-8">
          {/* Level Up Celebratory Banner */}
          {levelUpNotice && (
            <div className="bg-gradient-to-r from-[#0369A1] to-[#0284C7] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
              <div className="flex items-center gap-3">
                <Sparkles className="w-7 h-7 text-[#FDE68A] shrink-0" />
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-[#BAE6FD]">
                    Level Up! Level {levelUpNotice.fromLevel} → Level {levelUpNotice.toLevel}
                  </p>
                  <p className="text-lg font-semibold">{levelUpNotice.levelName}</p>
                  {levelUpNotice.rewardLabel && (
                    <p className="text-xs text-[#E0F2FE]">Hadiah terbuka: {levelUpNotice.rewardLabel}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLevelUpNotice(null)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/15 hover:bg-white/25"
              >
                Tutup
              </button>
            </div>
          )}
        {/* Live Overdue Alert Banner if borrower has overdue books */}
        {firebaseUser &&
          myOverdueLoans.length > 0 &&
          activeNav !== 'notifikasi' &&
          activeNav !== 'login' &&
          activeNav !== 'register' &&
          activeNav !== 'admin-login' && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 text-sm text-red-900">
                <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  Anda memiliki{' '}
                  <strong className="font-semibold tabular-nums">
                    {myOverdueLoans.length} pinjaman buku terlambat
                  </strong>{' '}
                  yang telah melewati batas pengembalian.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('notifikasi')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#B91C1C] bg-white border border-red-300 rounded-lg hover:bg-red-100/60 transition-colors whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  Lihat Notifikasi
                </button>
                <button
                  type="button"
                  onClick={() => navigate('pinjaman')}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B] transition-colors whitespace-nowrap"
                >
                  Kembalikan Sekarang
                </button>
              </div>
            </div>
          )}

        {/* Action Feedback Toast Banner */}
        {bannerMessage && (
          <div
            className={`rounded-xl px-5 py-3.5 border flex items-center justify-between gap-4 text-sm ${
              bannerMessage.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : bannerMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-[#EFF7FC] border-[#BAE6FD] text-[#0F2740]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {bannerMessage.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" />
              ) : (
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    bannerMessage.type === 'success' ? 'text-emerald-700' : 'text-[#0284C7]'
                  }`}
                />
              )}
              <span>{bannerMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBannerMessage(null)}
              aria-label="Tutup pemberitahuan"
              className="p-1 rounded hover:bg-black/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* AUTH VIEWS */}
        {activeNav === 'login' && renderAuthView('login')}
        {activeNav === 'register' && renderAuthView('register')}
        {activeNav === 'admin-login' && renderAuthView('admin-login')}

        {/* SECTION 1: KATALOG */}
        {activeNav === 'katalog' && (
          <div className="space-y-12">
            {/* Editorial Split Hero */}
            <section className="space-y-6">
              {publishedBranding.placements.hero.enabled &&
                (publishedBranding.placements.hero.showHeaderImage && publishedBranding.headerImageUrl ? (
                  <div className="relative rounded-xl overflow-hidden border border-[#CBE0EE] bg-white">
                    <img
                      src={publishedBranding.headerImageUrl}
                      alt={publishedBranding.headerImageAlt || 'Header Tatang Lib'}
                      referrerPolicy="no-referrer"
                      className={`w-full h-32 sm:h-44 ${
                        publishedBranding.placements.hero.objectFit === 'contain'
                          ? 'object-contain bg-[#EFF7FC] p-2'
                          : 'object-cover'
                      }`}
                    />
                    {(publishedBranding.headerOverlayText || publishedBranding.placements.hero.showLogo) && (
                      <div className="absolute inset-0 bg-gradient-to-r from-[#0F2740]/75 via-[#0F2740]/35 to-transparent px-6 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          {publishedBranding.placements.hero.showLogo && (
                            <div className="bg-white/95 rounded-xl px-3 py-2">
                              <TatangLibLogo branding={publishedBranding} placement="hero" />
                            </div>
                          )}
                          {publishedBranding.headerOverlayText && (
                            <p className="text-sm sm:text-base font-semibold text-white">
                              {publishedBranding.headerOverlayText}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : publishedBranding.placements.hero.showLogo || publishedBranding.placements.hero.showBrandText ? (
                  <div
                    className={`flex ${
                      publishedBranding.placements.hero.align === 'center'
                        ? 'justify-center'
                        : publishedBranding.placements.hero.align === 'right'
                          ? 'justify-end'
                          : 'justify-start'
                    }`}
                  >
                    <TatangLibLogo branding={publishedBranding} placement="hero" />
                  </div>
                ) : null)}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-7 bg-white border border-[#DCE7EE] rounded-xl p-8 lg:p-10 flex flex-col justify-between gap-8 shadow-xs">
                  <div className="space-y-4">
                    <div className="inline-flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#B91C1C]" aria-hidden="true" />
                      <p className="text-xs font-mono uppercase tracking-widest text-[#0369A1] font-medium">
                        {publishedHome.heroEyebrow || 'Tatang Lib · Koleksi Digital Terkurasi'}
                      </p>
                    </div>
                    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#0F2740] leading-[1.12] tracking-tight">
                      Pinjam buku secara daring dan baca langsung di ruang baca aplikasi.
                    </h1>
                    <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                      Jelajahi monograf kebudayaan, arsitektur, teknologi, dan ekologi dalam format PDF berkualitas tinggi. Setiap pinjaman dilengkapi pengingat tenggat dan notifikasi keterlambatan otomatis.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    {firebaseUser ? (
                      <button
                        type="button"
                        onClick={() => navigate('dashboard')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#0369A1] text-white rounded-lg hover:bg-[#075985] transition-colors whitespace-nowrap"
                      >
                        <BookOpen className="w-4 h-4" />
                        Buka Dasbor Anggota ({myActiveLoans.length} Aktif)
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => navigate('login')}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#0369A1] text-white rounded-lg hover:bg-[#075985] transition-colors whitespace-nowrap"
                        >
                          <LogIn className="w-4 h-4" />
                          Masuk untuk Meminjam
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('register')}
                          className="px-4 py-2.5 text-sm font-medium text-[#0F2740] bg-[#EFF7FC] border border-[#CBE0EE] rounded-lg hover:bg-[#E0F2FE] transition-colors whitespace-nowrap"
                        >
                          Daftar Anggota
                        </button>
                      </>
                    )}

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => navigate('admin')}
                        className="px-4 py-2.5 text-sm font-medium text-[#0F2740] bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC] transition-colors whitespace-nowrap"
                      >
                        Buka Panel Admin
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-[#DCE7EE] min-h-[260px] lg:min-h-0">
                  {activeHomeSlides.length > 0 ? (
                    (() => {
                      const safeIdx = homeCarouselIdx % activeHomeSlides.length;
                      const slide = activeHomeSlides[safeIdx];
                      return (
                        <>
                          <img
                            src={slide.imageUrl}
                            alt={slide.title || 'Banner Tatang Lib'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F2740]/90 via-[#0F2740]/55 to-transparent p-5 space-y-1">
                            {slide.title && (
                              <p className="text-sm font-semibold text-white">{slide.title}</p>
                            )}
                            {slide.description && (
                              <p className="text-xs text-[#E0F2FE] line-clamp-2">{slide.description}</p>
                            )}
                            {!slide.title && !slide.description && (
                              <p className="text-xs font-mono text-[#EFF7FC]">
                                {publishedHome.heroCaption || 'Ruang Baca Tatang Lib · Akses Daring 24 Jam'}
                              </p>
                            )}
                          </div>
                          {activeHomeSlides.length > 1 && (
                            <>
                              <button
                                type="button"
                                aria-label="Slide sebelumnya"
                                onClick={() =>
                                  setHomeCarouselIdx(
                                    (prev) => (prev - 1 + activeHomeSlides.length) % activeHomeSlides.length
                                  )
                                }
                                className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/85 text-[#0F2740] hover:bg-white shadow"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                aria-label="Slide berikutnya"
                                onClick={() =>
                                  setHomeCarouselIdx((prev) => (prev + 1) % activeHomeSlides.length)
                                }
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/85 text-[#0F2740] hover:bg-white shadow"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                              <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-[#0F2740]/60 px-2 py-1 rounded-full">
                                {activeHomeSlides.map((s, idx) => (
                                  <button
                                    key={s.id}
                                    type="button"
                                    aria-label={`Slide ${idx + 1}`}
                                    onClick={() => setHomeCarouselIdx(idx)}
                                    className={`w-2 h-2 rounded-full transition-colors ${
                                      idx === safeIdx ? 'bg-white' : 'bg-white/40'
                                    }`}
                                  />
                                ))}
                              </div>
                            </>
                          )}
                        </>
                      );
                    })()
                  ) : (
                    <>
                      <img
                        src={publishedHome.heroImageUrl || HERO_LIBRARY_IMAGE}
                        alt="Ruang baca arsitektural Tatang Lib dengan pencahayaan alami"
                        referrerPolicy="no-referrer"
                        className="w-full h-full lg:h-full object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F2740]/85 via-[#0F2740]/45 to-transparent p-5">
                        <p className="text-xs font-mono text-[#EFF7FC]">
                          {publishedHome.heroCaption || 'Ruang Baca Tatang Lib · Akses Daring 24 Jam'}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* 4-Column Operational Summary Strip below Hero Split */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
                  <p className="text-xs text-slate-500">Judul Koleksi PDF</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-[#0F2740] mt-1">
                    {books.length}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
                  <p className="text-xs text-slate-500">Salinan Siap Pinjam</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-[#0369A1] mt-1">
                    {books.reduce((acc, b) => acc + b.availableCopies, 0)}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
                  <p className="text-xs text-slate-500">Pinjaman Aktif Anda</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-[#0F2740] mt-1">
                    {myActiveLoans.length}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
                  <p className="text-xs text-slate-500">Notifikasi Terlambat</p>
                  <p
                    className={`text-xl font-semibold font-mono tabular-nums mt-1 ${
                      myOverdueLoans.length > 0 ? 'text-[#B91C1C]' : 'text-[#0F2740]'
                    }`}
                  >
                    {myOverdueLoans.length}
                  </p>
                </div>
              </div>
            </section>

            {/* Phase 2 Featured Highlights: Book of the Week & Quote of the Day */}
            {(currentBookOfWeek || dailyQuote) && (
              <div className="space-y-6">
                <BookOfTheWeekBanner
                  item={currentBookOfWeek}
                  book={currentBookOfWeekBook}
                  rating={
                    currentBookOfWeekBook
                      ? ratingSummaryByBookId.get(currentBookOfWeekBook.id)
                      : undefined
                  }
                  onOpenPage={handleOpenBookOfWeek}
                  onOpenDetail={(book) => setDetailBookId(book.id)}
                />
                <QuoteOfTheDayCard
                  quote={dailyQuote}
                  isLiked={isDailyQuoteLiked}
                  displayDate={todayStr}
                  isScheduledForDate={dailyQuoteMeta.isScheduledForDate}
                  onToggleLike={handleToggleQuoteLike}
                  onOpenPage={() => navigate('kutipan')}
                  onOpenSourceBook={(bookId) => {
                    if (books.some((b) => b.id === bookId)) setDetailBookId(bookId);
                  }}
                />
              </div>
            )}

            {/* Catalog Advanced Search & Filter Toolbar */}
            <section className="space-y-6">
              <AdvancedSearchPanel
                filters={searchFilters}
                categories={categories}
                searchSettings={searchSettings}
                resultCount={filteredBooks.length}
                isSignedIn={Boolean(firebaseUser)}
                searchHistory={searchHistory}
                onChangeFilters={setSearchFilters}
                onSubmitSearch={handleSubmitSearch}
                onDeleteHistoryItem={handleDeleteSearchHistoryItem}
                onClearHistory={handleClearSearchHistory}
              />

              {/* Book Grid */}
              {!booksLoaded && books.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-[460px] bg-white border border-[#DCE7EE] rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredBooks.length === 0 ? (
                <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center space-y-4">
                  <p className="text-base font-medium text-[#0F2740]">
                    Tidak ada buku yang cocok dengan pencarian Anda
                  </p>
                  <p className="text-sm text-slate-500">
                    Coba kata kunci atau topik populer berikut:
                  </p>
                  {zeroResultSuggestions.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {zeroResultSuggestions.map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => {
                            setSearchFilters({ ...DEFAULT_SEARCH_FILTERS, query: sug });
                            handleSubmitSearch(sug);
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-[#0369A1] bg-[#EFF7FC] border border-[#CBE0EE] rounded-md hover:bg-[#E0F2FE]"
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  )}
                  <div>
                    <button
                      type="button"
                      onClick={() => setSearchFilters({ ...DEFAULT_SEARCH_FILTERS })}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] rounded-lg hover:bg-[#075985]"
                    >
                      Reset Semua Filter
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {filteredBooks.map((book) => {
                    const activeLoan = activeLoanByBookId.get(book.id);
                    const isOut = book.availableCopies < 1;
                    const isFav = myFavoriteBookIds.has(book.id);
                    const rating = ratingSummaryByBookId.get(book.id);

                    return (
                      <article
                        key={book.id}
                        className="bg-white border border-[#DCE7EE] hover:border-[#93C5E8] rounded-xl overflow-hidden flex flex-col justify-between transition-colors"
                      >
                        <div>
                          <div className="relative aspect-[3/4] bg-[#EFF7FC] border-b border-[#DCE7EE] overflow-hidden">
                            <button
                              type="button"
                              onClick={() => setDetailBookId(book.id)}
                              className="w-full h-full block text-left"
                              aria-label={`Lihat detail ${book.title}`}
                            >
                              <BookCoverImage
                                src={book.coverUrl}
                                title={book.title}
                                author={book.author}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleFavorite(book)}
                              aria-label={
                                isFav
                                  ? `Hapus ${book.title} dari favorit`
                                  : `Tambahkan ${book.title} ke favorit`
                              }
                              className={`absolute top-3 right-3 p-2 rounded-full border shadow-xs transition-colors ${
                                isFav
                                  ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                                  : 'bg-white/95 border-[#CBE0EE] text-slate-600 hover:text-[#B91C1C]'
                              }`}
                            >
                              <Heart className={`w-4 h-4 ${isFav ? 'fill-[#B91C1C]' : ''}`} />
                            </button>
                          </div>

                          <div className="p-5 space-y-2.5">
                            {/* Zero-pill static metadata with typographic separators */}
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              <span className="text-[#0369A1] font-medium">{book.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{book.year}</span>
                              {rating && rating.count > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-[#0F2740]">
                                    <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                                    {rating.avg.toFixed(1)}
                                  </span>
                                </>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => setDetailBookId(book.id)}
                              className="text-left block w-full"
                            >
                              <h3 className="text-lg font-semibold text-[#0F2740] hover:text-[#0369A1] leading-snug transition-colors">
                                {book.title}
                              </h3>
                            </button>
                            <p className="text-xs font-medium text-slate-600">{book.author}</p>
                            <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                              {book.synopsis}
                            </p>
                          </div>
                        </div>

                        <div className="px-5 pb-5 pt-2 space-y-2.5 border-t border-[#EBF2F7]">
                          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                            <span className={isOut ? 'text-[#B91C1C]' : 'text-emerald-800'}>
                              {isOut
                                ? 'Semua salinan dipinjam'
                                : `Tersedia ${book.availableCopies}/${book.totalCopies}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => setDetailBookId(book.id)}
                              className="text-[#0369A1] font-sans font-medium hover:underline"
                            >
                              Detail
                            </button>
                          </div>

                          {activeLoan ? (
                            <button
                              type="button"
                              onClick={() => setReaderLoan(activeLoan)}
                              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0F2740] hover:bg-[#193A5C] rounded-lg transition-colors whitespace-nowrap"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              Lanjutkan Membaca (Hal. {activeLoan.lastReadPage})
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isOut || isSuspended}
                              onClick={() => {
                                if (!firebaseUser) {
                                  navigate('login');
                                } else {
                                  setBorrowTarget(book);
                                }
                              }}
                              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0369A1] hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 rounded-lg transition-colors whitespace-nowrap"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              {isSuspended
                                ? 'Akun Ditangguhkan'
                                : isOut
                                  ? 'Stok Habis'
                                  : 'Pinjam & Baca'}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* SECTION 2: MEMBER DASHBOARD */}
        {activeNav === 'dashboard' &&
          (firebaseUser ? (
            <MemberDashboard
              firebaseUser={firebaseUser}
              profile={profile}
              books={books}
              loans={myLoans}
              notifications={myNotifications}
              favoriteCount={myFavorites.length}
              activeReservationCount={myActiveReservationCount}
              completedReadingCount={myCompletedReadingCount}
              joinedChallengeCount={myChallengeParticipants.length}
              earnedBadgeCount={myUserBadges.length}
              nowMs={nowMs}
              onOpenReader={(loan) => setReaderLoan(loan)}
              onReturnBook={handleReturnBook}
              onNavigate={(section) => navigate(section)}
              onResendVerification={handleResendVerification}
            />
          ) : (
            renderAuthView('login')
          ))}

        {/* SECTION 2b: KOLEKSI FAVORIT */}
        {activeNav === 'favorit' && (
          <FavoritesView
            isSignedIn={Boolean(firebaseUser)}
            favorites={myFavorites}
            books={books}
            loading={Boolean(firebaseUser) && !favoritesLoaded}
            onSignIn={() => navigate('login')}
            onGoToCatalog={() => navigate('katalog')}
            onRemoveFavorite={handleToggleFavorite}
            onOpenDetail={(book) => setDetailBookId(book.id)}
          />
        )}

        {/* SECTION 2c: RESERVASI BUKU */}
        {activeNav === 'reservasi' && (
          <ReservationsView
            isSignedIn={Boolean(firebaseUser)}
            reservations={myReservations}
            books={books}
            loading={Boolean(firebaseUser) && !reservationsLoaded}
            onSignIn={() => navigate('login')}
            onGoToCatalog={() => navigate('katalog')}
            onCancelReservation={handleCancelReservation}
            onOpenDetail={(book) => setDetailBookId(book.id)}
          />
        )}

        {/* SECTION 2d: STATISTIK MEMBACA */}
        {activeNav === 'statistik' && (
          <ReadingStatsView
            isSignedIn={Boolean(firebaseUser)}
            isSuspended={isSuspended}
            books={books}
            readingList={myReadingList}
            readingLogs={myReadingLogs}
            loading={Boolean(firebaseUser) && !statsLoaded}
            onSignIn={() => navigate('login')}
            onUpdateReadingStatus={handleUpdateReadingStatus}
            onLogReadingSession={handleLogReadingSession}
            onDeleteReadingLog={handleDeleteReadingLog}
          />
        )}

        {/* PHASE 2 MEMBER SECTIONS (FITUR 6–10) */}
        {activeNav === 'rekomendasi' && (
          <RecommendationsView
            isSignedIn={Boolean(firebaseUser)}
            books={books}
            categories={categories}
            curatedRecommendations={recommendations}
            prefs={recommendationPref}
            favorites={myFavorites}
            myFavoriteBookIds={myFavoriteBookIds}
            loans={loans}
            readingList={myReadingList}
            readingLogs={myReadingLogs}
            myReviews={myReviews}
            ratingSummary={ratingSummaryByBookId}
            popularity={popularityByBookId}
            recEvents={recEvents}
            onSignIn={() => navigate('login')}
            onOpenDetail={handleOpenRecommendedBook}
            onToggleFavorite={async (book, source) => {
              await handleToggleFavorite(book);
              logRecommendationEvent(book, 'favorite', source);
            }}
            onDismissBook={handleDismissRecommendedBook}
            onResetDismissed={handleResetDismissed}
            onTogglePreferredCategory={handleTogglePreferredCategory}
          />
        )}

        {activeNav === 'challenge' && (
          <ChallengesView
            isSignedIn={Boolean(firebaseUser)}
            isSuspended={isSuspended}
            challenges={challenges}
            myParticipants={myChallengeParticipants}
            readingList={myReadingList}
            readingLogs={myReadingLogs}
            participantCounts={challengeParticipantCounts}
            onSignIn={() => navigate('login')}
            onJoinChallenge={handleJoinChallenge}
            onClaimReward={handleClaimChallengeReward}
            onGoToStats={() => navigate('statistik')}
          />
        )}

        {activeNav === 'badge' && (
          <BadgesView
            isSignedIn={Boolean(firebaseUser)}
            badges={badges}
            myUserBadges={myUserBadges}
            progressContext={badgeProgressContext}
            onSignIn={() => navigate('login')}
          />
        )}

        {activeNav === 'kutipan' && (
          <QuotesView
            quotes={quotes}
            myQuoteLikes={myQuoteLikes}
            books={books}
            onToggleLike={handleToggleQuoteLike}
            onOpenBookDetail={(book) => setDetailBookId(book.id)}
          />
        )}

        {activeNav === 'buku-minggu-ini' && (
          <BookOfTheWeekView
            items={bookOfWeeks}
            books={books}
            myFavoriteBookIds={myFavoriteBookIds}
            activeLoanByBookId={activeLoanByBookId}
            activeReservationByBookId={activeReservationByBookId}
            ratingSummary={ratingSummaryByBookId}
            isSuspended={isSuspended}
            onOpenDetail={(book) => setDetailBookId(book.id)}
            onBorrowBook={(book) => {
              if (!firebaseUser) navigate('login');
              else setBorrowTarget(book);
            }}
            onOpenReader={(loan) => setReaderLoan(loan)}
            onToggleFavorite={handleToggleFavorite}
            onReserveBook={(book) => {
              if (!firebaseUser) navigate('login');
              else setDetailBookId(book.id);
            }}
            onSelectArchiveItem={handleOpenBookOfWeek}
          />
        )}

        {/* PHASE 3 MEMBER VIEWS */}
        {activeNav === 'pencarian-lanjutan' && (
          <section className="space-y-6">
            <div className="border-b border-[#CBE0EE] pb-4 space-y-1">
              <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">Eksplorasi Katalog</p>
              <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">Pencarian Lanjutan</h2>
            </div>
            <AdvancedSearchPanel
              filters={searchFilters}
              categories={categories}
              searchSettings={searchSettings}
              resultCount={filteredBooks.length}
              isSignedIn={Boolean(firebaseUser)}
              searchHistory={searchHistory}
              onChangeFilters={setSearchFilters}
              onSubmitSearch={handleSubmitSearch}
              onDeleteHistoryItem={handleDeleteSearchHistoryItem}
              onClearHistory={handleClearSearchHistory}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {filteredBooks.map((book) => (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => setDetailBookId(book.id)}
                  className="text-left bg-white border border-[#DCE7EE] rounded-xl p-4 hover:border-[#0284C7] transition-colors space-y-2.5"
                >
                  <div className="aspect-[3/4] rounded-lg overflow-hidden bg-[#EFF7FC]">
                    <BookCoverImage src={book.coverUrl} title={book.title} author={book.author} className="w-full h-full object-cover" />
                  </div>
                  <p className="text-sm font-semibold text-[#0F2740] line-clamp-1">{book.title}</p>
                  <p className="text-xs text-slate-500 truncate">{book.author}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {activeNav === 'rak-buku' && (
          <PersonalBookshelfView
            books={books}
            readingList={myReadingList}
            favorites={myFavorites}
            prefs={shelfPrefs}
            isSignedIn={Boolean(firebaseUser)}
            onRequireLogin={() => navigate('login')}
            onUpdateEntry={handleUpdateShelfEntry}
            onRemoveEntry={handleRemoveShelfEntry}
            onSavePrefs={handleSaveShelfPrefs}
            onOpenBookDetail={(book) => setDetailBookId(book.id)}
          />
        )}

        {activeNav === 'ulasan-saya' && (
          <section className="space-y-6">
            <div className="border-b border-[#CBE0EE] pb-4 space-y-1">
              <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">Suara Pembaca</p>
              <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">Ulasan dan Rating</h2>
            </div>
            {myReviews.length === 0 ? (
              <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center space-y-2">
                <MessageSquare className="w-8 h-8 text-[#0284C7] mx-auto" />
                <p className="text-sm font-medium text-[#0F2740]">Anda belum menulis ulasan buku.</p>
                <p className="text-xs text-slate-500">Buka detail buku dari Katalog untuk memberikan rating dan ulasan.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myReviews.map((rev) => (
                  <div key={rev.id} className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-sm text-[#0F2740]">{rev.bookTitle}</p>
                      <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {rev.rating}/5
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeNav === 'kuis' && (
          <QuizView
            quizzes={quizzes}
            books={books}
            myAttempts={myQuizAttempts}
            isSignedIn={Boolean(firebaseUser)}
            isSuspended={isSuspended}
            onRequireLogin={() => navigate('login')}
            onSubmitQuiz={handleSubmitQuiz}
            onOpenBookDetail={(book) => setDetailBookId(book.id)}
          />
        )}

        {activeNav === 'quest' && (
          <QuestView
            quests={quests}
            myParticipants={myQuestParticipants}
            progressCtx={questProgressCtx}
            isSignedIn={Boolean(firebaseUser)}
            isSuspended={isSuspended}
            onRequireLogin={() => navigate('login')}
            onJoinQuest={handleJoinQuest}
            onClaimQuest={handleClaimQuest}
          />
        )}

        {activeNav === 'level-xp' && (
          <LevelXpView
            totalXp={myTotalXp}
            levels={levels}
            xpRules={xpRules}
            transactions={myXpTransactions}
            isSignedIn={Boolean(firebaseUser)}
            onRequireLogin={() => navigate('login')}
            onGoToRoom={() => navigate('reading-room')}
          />
        )}

        {activeNav === 'daily-rewards' && (
          <DailyRewardsView
            isSignedIn={Boolean(firebaseUser)}
            isSuspended={isSuspended}
            settings={dailyRewardSettings}
            rewards={dailyRewards}
            claims={myRewardClaims}
            streak={myRewardStreak}
            badges={badges}
            decorations={roomDecorations}
            onClaimReward={handleClaimDailyReward}
            onSignIn={() => navigate('login')}
          />
        )}

        {activeNav === 'achievement' && (
          <AchievementCollectionView
            isSignedIn={Boolean(firebaseUser)}
            achievements={achievements}
            earned={myMemberAchievements}
            progressCtx={achievementProgressCtx}
            onClaimAchievement={handleClaimAchievement}
            onSignIn={() => navigate('login')}
          />
        )}

        {activeNav === 'reading-room' && (
          <MyReadingRoomView
            ownerName={profile?.displayName || firebaseUser?.displayName || 'Pembaca'}
            currentLevel={myLevelInfo.currentLevel.level}
            decorations={roomDecorations}
            themes={roomThemes}
            inventory={memberInventory}
            earnedBadgeIds={earnedBadgeIds}
            savedRoom={myRoom}
            isSignedIn={Boolean(firebaseUser)}
            onRequireLogin={() => navigate('login')}
            onSaveRoom={handleSaveRoom}
          />
        )}

        {activeNav === 'explorer-3d' && (
          <LibraryExplorer3DView
            building={memberBuilding3D}
            floors={memberBuildingFloors}
            rooms={memberBuildingRooms}
            facilities={memberBuildingFacilities}
            shelves={memberBuildingShelves}
            shelfLinks={memberBuildingShelfLinks}
            books={books}
            onOpenBook={(bookId) => setDetailBookId(bookId)}
            onExplored={() => {
              if (!explored3d) {
                setExplored3d(true);
                try {
                  localStorage.setItem('tatanglib_explored_3d', '1');
                } catch {
                  // ignore
                }
              }
            }}
            onLogUsage={handleLogExplorer3DUsage}
          />
        )}

        {/* SECTION 3: RAK PINJAMAN */}
        {activeNav === 'pinjaman' && (
          <section className="space-y-8">
            <div className="border-b border-[#CBE0EE] pb-5 space-y-1">
              <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
                Sirkulasi Peminjam
              </p>
              <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
                Rak Pinjaman &amp; Riwayat Baca
              </h2>
              <p className="text-sm text-slate-600">
                Buka pembaca PDF terintegrasi atau kembalikan buku sebelum tenggat berakhir.
              </p>
            </div>

            {!firebaseUser ? (
              <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center space-y-4">
                <BookOpen className="w-8 h-8 text-[#0284C7] mx-auto" />
                <h3 className="text-xl font-semibold text-[#0F2740]">
                  Masuk untuk Mengakses Rak Pinjaman
                </h3>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Daftar buku yang Anda pinjam dan progres halaman baca terakhir tersimpan otomatis pada akun anggota Anda.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('login')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#0369A1] text-white rounded-lg hover:bg-[#075985] transition-colors whitespace-nowrap"
                  >
                    <LogIn className="w-4 h-4" />
                    Masuk Anggota
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('register')}
                    className="px-5 py-2.5 text-sm font-medium text-[#0F2740] bg-[#EFF7FC] border border-[#CBE0EE] rounded-lg hover:bg-[#E0F2FE] transition-colors whitespace-nowrap"
                  >
                    Daftar Akun Baru
                  </button>
                </div>
              </div>
            ) : myLoans.length === 0 ? (
              <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center space-y-4">
                <BookOpen className="w-8 h-8 text-[#7DD3FC] mx-auto" />
                <h3 className="text-lg font-semibold text-[#0F2740]">
                  Belum ada buku di rak pinjaman Anda
                </h3>
                <p className="text-sm text-slate-500">
                  Jelajahi katalog Tatang Lib untuk meminjam buku digital pertama Anda secara daring.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('katalog')}
                  className="px-4 py-2 text-sm font-medium bg-[#0369A1] text-white rounded-lg hover:bg-[#075985] transition-colors whitespace-nowrap"
                >
                  Lihat Katalog Buku
                </button>
              </div>
            ) : (
              <div className="space-y-8">
                {/* Active & Overdue Loans */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-[#0F2740]">
                    Sedang Dipinjam ({myActiveLoans.length})
                  </h3>

                  {myActiveLoans.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      Tidak ada pinjaman aktif saat ini.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {myActiveLoans.map((loan) => {
                        const detail = hitungDetailTenggat(loan.dueAt, nowMs);
                        const isOverdue = loan.status === 'overdue' || detail.isOverdue;

                        return (
                          <article
                            key={loan.id}
                            className={`bg-white border rounded-xl p-5 flex gap-5 ${
                              isOverdue ? 'border-red-300' : 'border-[#DCE7EE]'
                            }`}
                          >
                            <div className="w-24 aspect-[3/4] rounded-md overflow-hidden border border-[#DCE7EE] shrink-0">
                              <BookCoverImage
                                src={loan.bookCoverUrl}
                                title={loan.bookTitle}
                                author={loan.bookAuthor}
                              />
                            </div>

                            <div className="flex-1 min-w-0 flex flex-col justify-between gap-4">
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-2 text-xs">
                                  {isOverdue ? (
                                    <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C]">
                                      <AlertTriangle className="w-3.5 h-3.5" />
                                      {detail.overdueLabel}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                                      <Clock className="w-3.5 h-3.5" />
                                      {detail.overdueLabel}
                                    </span>
                                  )}
                                  <span aria-hidden="true" className="text-slate-300">
                                    ·
                                  </span>
                                  <span className="font-mono tabular-nums text-slate-500">
                                    Hal. {loan.lastReadPage}
                                  </span>
                                </div>

                                <h4 className="text-lg font-semibold text-[#0F2740] leading-snug">
                                  {loan.bookTitle}
                                </h4>
                                <p className="text-xs text-slate-600">{loan.bookAuthor}</p>
                                <p className="text-xs font-mono tabular-nums text-slate-500">
                                  Tenggat: {formatTanggalId(loan.dueAt, true)}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setReaderLoan(loan)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg transition-colors whitespace-nowrap"
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                  Baca PDF
                                </button>
                                <button
                                  type="button"
                                  disabled={isSuspended && !isAdmin}
                                  onClick={() => handleReturnBook(loan)}
                                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border disabled:opacity-50 transition-colors whitespace-nowrap ${
                                    isOverdue
                                      ? 'text-[#B91C1C] bg-red-50 border-red-200 hover:bg-red-100'
                                      : 'text-[#0F2740] bg-white border-[#CBE0EE] hover:bg-[#EFF7FC]'
                                  }`}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Kembalikan
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Returned History */}
                {myLoans.some((l) => l.status === 'returned') && (
                  <div className="space-y-3 pt-4 border-t border-[#CBE0EE]">
                    <h3 className="text-base font-semibold text-[#0F2740]">
                      Riwayat Pengembalian
                    </h3>
                    <div className="bg-white border border-[#DCE7EE] rounded-xl divide-y divide-[#EBF2F7]">
                      {myLoans
                        .filter((l) => l.status === 'returned')
                        .map((loan) => (
                          <div
                            key={loan.id}
                            className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                          >
                            <div>
                              <p className="font-medium text-[#0F2740]">{loan.bookTitle}</p>
                              <p className="text-xs text-slate-500">{loan.bookAuthor}</p>
                            </div>
                            <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-500">
                              <span>
                                Dikembalikan {formatTanggalId(loan.returnedAt || loan.updatedAt, true)}
                              </span>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* SECTION 4: NOTIFIKASI */}
        {activeNav === 'notifikasi' && (
          <NotificationCenter
            notifications={myNotifications}
            loans={myLoans}
            isSignedIn={Boolean(firebaseUser)}
            onSignIn={() => navigate('login')}
            onMarkRead={handleMarkNotifRead}
            onMarkAllRead={handleMarkAllNotifsRead}
            onOpenReader={(loan) => setReaderLoan(loan)}
            onReturnBook={handleReturnBook}
          />
        )}

        {/* SECTION 5: PROFIL & PENGATURAN */}
        {(activeNav === 'profil' || activeNav === 'pengaturan') &&
          (firebaseUser ? (
            <ProfileView
              firebaseUser={firebaseUser}
              profile={profile}
              onUpdateProfile={handleUpdateProfile}
              onChangePassword={handleChangePassword}
              onResendVerification={handleResendVerification}
              onSignOut={handleSignOut}
            />
          ) : (
            renderAuthView('login')
          ))}

        {/* SECTION 6: PANEL ADMIN (Protected) */}
        {activeNav === 'admin' &&
          (!firebaseUser ? (
            renderAuthView('admin-login')
          ) : (
            <AdminDashboard
              firebaseUser={firebaseUser}
              profile={profile}
              serverVerifiedAdmin={serverVerifiedAdmin}
              books={books}
              loans={loans}
              members={members}
              notifications={notifications}
              favorites={favorites}
              reservations={reservations}
              reviews={allVisibleReviews}
              reviewReports={reviewReports}
              categories={categories}
              searchSettings={searchSettings}
              searchAnalytics={searchAnalytics}
              readingList={readingList}
              readingLogs={readingLogs}
              recommendations={recommendations}
              recEvents={recEvents}
              challenges={rawChallenges}
              challengeParticipants={challengeParticipants}
              badges={rawBadges}
              userBadges={userBadges}
              quotes={rawQuotes}
              bookOfWeeks={rawBookOfWeeks}
              onCreateBook={handleCreateBook}
              onUpdateBook={handleUpdateBook}
              onUpdateBookCopies={handleUpdateBookCopies}
              onDeleteBook={handleDeleteBook}
              onSimulateOverdue={handleSimulateOverdue}
              onSendManualReminder={handleSendManualReminder}
              onAdminReturnLoan={handleReturnBook}
              onUpdateMemberStatus={handleUpdateMemberStatus}
              onUpdateMemberRole={handleUpdateMemberRole}
              onUpdateReservation={handleAdminUpdateReservation}
              onModerateReview={handleAdminModerateReview}
              onDeleteReview={handleDeleteReview}
              onResolveReport={handleAdminResolveReport}
              onSaveCategory={handleSaveCategory}
              onDeleteCategory={handleDeleteCategory}
              onSaveSearchSettings={handleSaveSearchSettings}
              onSaveRecommendation={handleSaveRecommendation}
              onDeleteRecommendation={handleDeleteRecommendation}
              onToggleRecommendation={handleToggleRecommendation}
              onSaveChallenge={handleSaveChallenge}
              onDeleteChallenge={handleDeleteChallenge}
              onToggleArchiveChallenge={handleToggleArchiveChallenge}
              onToggleActiveChallenge={handleToggleActiveChallenge}
              onSeedDefaultChallenges={handleSeedDefaultChallenges}
              onSaveBadge={handleSaveBadge}
              onDeleteBadge={handleDeleteBadge}
              onToggleBadge={handleToggleBadge}
              onSeedDefaultBadges={handleSeedDefaultBadges}
              onSaveQuote={handleSaveQuote}
              onDeleteQuote={handleDeleteQuote}
              onToggleQuote={handleToggleQuote}
              onSeedDefaultQuotes={handleSeedDefaultQuotes}
              onSaveBookOfWeek={handleSaveBookOfWeek}
              onDeleteBookOfWeek={handleDeleteBookOfWeek}
              onToggleBookOfWeek={handleToggleBookOfWeek}
              onSeedDefaultBookOfWeek={handleSeedDefaultBookOfWeek}
              activeTab={adminTab}
              onTabChange={setAdminTab}
              quizzes={rawQuizzes}
              quizAttempts={quizAttempts}
              quests={rawQuests}
              questParticipants={questParticipants}
              levels={levels}
              xpRules={xpRules}
              xpTransactions={xpTransactions}
              roomDecorations={roomDecorations}
              roomThemes={roomThemes}
              memberRooms={memberRooms}
              shelfConfig={shelfConfig}
              activityLogs={activityLogs}
              onSaveQuiz={handleSaveQuiz}
              onDeleteQuiz={handleDeleteQuiz}
              onToggleQuiz={handleToggleQuiz}
              onSeedDefaultQuizzes={handleSeedDefaultQuizzes}
              onSaveQuest={handleSaveQuest}
              onDeleteQuest={handleDeleteQuest}
              onToggleQuest={handleToggleQuest}
              onSeedDefaultQuests={handleSeedDefaultQuests}
              onSaveLevel={handleSaveLevel}
              onSaveXpRule={handleSaveXpRule}
              onAdjustMemberXp={handleAdjustMemberXp}
              onSaveDecoration={handleSaveDecoration}
              onDeleteDecoration={handleDeleteDecoration}
              onToggleDecoration={handleToggleDecoration}
              onSaveTheme={handleSaveTheme}
              onSaveShelfConfig={handleSaveShelfConfig}
              dailyRewardSettings={dailyRewardSettings}
              dailyRewards={rawDailyRewards}
              rewardClaims={rewardClaims}
              achievements={rawAchievements}
              memberAchievements={memberAchievements}
              building3D={activeBuilding3D}
              buildingFloors={effectiveBuildingFloors}
              buildingRooms={effectiveBuildingRooms}
              buildingFacilities={effectiveBuildingFacilities}
              buildingShelves={effectiveBuildingShelves}
              buildingShelfLinks={effectiveBuildingShelfLinks}
              buildingAssets={buildingAssets}
              onSaveDailyRewardSettings={handleSaveDailyRewardSettings}
              onSaveDailyReward={handleSaveDailyReward}
              onDeleteDailyReward={handleDeleteDailyReward}
              onSeedDailyRewards={handleSeedDailyRewards}
              onSaveAchievement={handleSaveAchievement}
              onDeleteAchievement={handleDeleteAchievement}
              onSeedAchievements={handleSeedAchievements}
              onSaveBuilding={handleSaveBuilding}
              onPublishBuilding={handlePublishBuilding}
              onSaveFloor={handleSaveFloor}
              onDeleteFloor={handleDeleteFloor}
              onSaveRoom={handleSaveBuildingRoom}
              onDeleteRoom={handleDeleteRoom}
              onSaveShelf={handleSaveShelf}
              onDeleteShelf={handleDeleteShelf}
              onLinkShelfBook={handleLinkShelfBook}
              onUnlinkShelfBook={handleUnlinkShelfBook}
              onMoveShelfBook={handleMoveShelfBook}
              onSaveFacility={handleSaveFacility}
              onDeleteFacility={handleDeleteFacility}
              onSaveAsset={handleSaveAsset}
              onDeleteAsset={handleDeleteAsset}
              onSeedDemoBuilding={handleSeedDemoBuilding}
              mediaAssets={mediaAssets}
              homeAppearance={homeAppearance}
              siteBranding={siteBranding}
              onUploadMedia={handleUploadMedia}
              onReplaceMediaFile={handleReplaceMediaFile}
              onDeleteMedia={handleDeleteMedia}
              onSaveHomeDraft={handleSaveHomeDraft}
              onPublishHome={handlePublishHome}
              onSaveBrandingDraft={handleSaveBrandingDraft}
              onPublishBranding={handlePublishBranding}
              onOpenMemberProfile={() => navigate('profil')}
              onGoToAdminLogin={() => navigate('admin-login')}
            />
          ))}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#CBE0EE] bg-[#EFF7FC] mt-auto">
        <div className="max-w-[1360px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600">
          {publishedBranding.placements.footer.enabled ? (
            publishedBranding.placements.footer.showLogo ? (
              <TatangLibLogo branding={publishedBranding} placement="footer" />
            ) : (
              <p className="font-medium text-[#0F2740]">
                {publishedBranding.brandName || 'Tatang Lib'}{' '}
                <span className="font-normal text-slate-600">
                  — {publishedBranding.brandTagline || 'Perpustakaan Digital & Ruang Baca Daring'}
                </span>
              </p>
            )
          ) : (
            <span />
          )}
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('katalog')}
              className="hover:text-[#0369A1] transition-colors"
            >
              Katalog
            </button>
            <button
              type="button"
              onClick={() => navigate('favorit')}
              className="hover:text-[#0369A1] transition-colors"
            >
              Favorit
            </button>
            <button
              type="button"
              onClick={() => navigate('reservasi')}
              className="hover:text-[#0369A1] transition-colors"
            >
              Reservasi
            </button>
            <button
              type="button"
              onClick={() => navigate('statistik')}
              className="hover:text-[#0369A1] transition-colors"
            >
              Statistik
            </button>
            <button
              type="button"
              onClick={() => navigate('rekomendasi')}
              className="hover:text-[#0369A1] transition-colors"
            >
              Rekomendasi
            </button>
            <button
              type="button"
              onClick={() => navigate('challenge')}
              className="hover:text-[#0369A1] transition-colors"
            >
              Challenge
            </button>
            <button
              type="button"
              onClick={() => navigate('badge')}
              className="hover:text-[#0369A1] transition-colors"
            >
              Badge
            </button>
            <button
              type="button"
              onClick={() => navigate('kutipan')}
              className="hover:text-[#0369A1] transition-colors"
            >
              Kutipan
            </button>
            <button
              type="button"
              onClick={() => navigate('buku-minggu-ini')}
              className="hover:text-[#0369A1] transition-colors"
            >
              Book of Week
            </button>
            <button
              type="button"
              onClick={() => navigate('pinjaman')}
              className="hover:text-[#0369A1] transition-colors"
            >
              Rak Pinjaman
            </button>
            <button
              type="button"
              onClick={() => navigate('notifikasi')}
              className="hover:text-[#0369A1] transition-colors"
            >
              Notifikasi
            </button>
            <button
              type="button"
              onClick={() => navigate(isAdmin ? 'admin' : 'admin-login')}
              className="hover:text-[#0369A1] transition-colors"
            >
              Portal Admin
            </button>
          </div>
        </div>
      </footer>
      </div>

      {/* Book Detail Modal (Favorites, Reservations, Reading Shelf, Reviews) */}
      <BookDetailModal
        book={detailBook}
        currentUserId={firebaseUser?.uid || null}
        isSuspended={isSuspended}
        isFavorite={detailBook ? myFavoriteBookIds.has(detailBook.id) : false}
        favoriteCount={detailBook ? favoriteCountByBookId.get(detailBook.id) || 0 : 0}
        activeLoan={detailBook ? activeLoanByBookId.get(detailBook.id) || null : null}
        activeReservation={
          detailBook ? activeReservationByBookId.get(detailBook.id) || null : null
        }
        readingEntry={
          detailBook ? myReadingList.find((e) => e.bookId === detailBook.id) || null : null
        }
        reviews={
          detailBook ? allVisibleReviews.filter((r) => r.bookId === detailBook.id) : []
        }
        myReports={
          firebaseUser ? reviewReports.filter((r) => r.reporterId === firebaseUser.uid) : []
        }
        onClose={() => setDetailBookId(null)}
        onRequireLogin={() => {
          setDetailBookId(null);
          navigate('login');
        }}
        onToggleFavorite={handleToggleFavorite}
        onBorrowClick={(book) => setBorrowTarget(book)}
        onOpenReader={(loan) => setReaderLoan(loan)}
        onCreateReservation={handleCreateReservation}
        onCancelReservation={handleCancelReservation}
        onUpdateReadingStatus={handleUpdateReadingStatus}
        onSaveReview={handleSaveReview}
        onDeleteReview={handleDeleteReview}
        onReportReview={handleReportReview}
        similarBooks={detailSimilarBooks}
        onSelectSimilarBook={(similar) => {
          logRecommendationEvent(similar, 'open', 'similar');
          setDetailBookId(similar.id);
        }}
      />

      {/* Borrow Confirmation Modal */}
      <BorrowModal
        book={borrowTarget}
        isSubmitting={borrowing}
        onClose={() => setBorrowTarget(null)}
        onConfirmBorrow={handleBorrowBook}
      />

      {/* In-App Integrated PDF Reader Modal */}
      <PdfReaderModal
        loan={readerLoan}
        onClose={() => setReaderLoan(null)}
        onSaveProgress={handleSaveReadProgress}
        onReturnBook={handleReturnBook}
      />
    </div>
  );
}
