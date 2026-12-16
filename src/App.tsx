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
  Clock,
  Heart,
  LogIn,
  LogOut,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AdvancedSearchPanel } from './components/AdvancedSearchPanel';
import { AuthView, type AuthMode } from './components/AuthView';
import { BookCoverImage } from './components/BookCoverImage';
import { BookDetailModal } from './components/BookDetailModal';
import { BorrowModal } from './components/BorrowModal';
import { FavoritesView } from './components/FavoritesView';
import { MemberDashboard } from './components/MemberDashboard';
import { NotificationCenter } from './components/NotificationCenter';
import { PdfReaderModal } from './components/PdfReaderModal';
import { ProfileView } from './components/ProfileView';
import { ReadingStatsView } from './components/ReadingStatsView';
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
import { OperationType } from './types';
import type {
  AccountStatus,
  AdvancedSearchFilters,
  Book,
  BookReservation,
  BookReview,
  CategoryConfig,
  FavoriteItem,
  LibraryNotification,
  Loan,
  NavSection,
  ReadingListEntry,
  ReadingLog,
  ReadingStatus,
  ReportStatus,
  ReservationStatus,
  ReviewModerationStatus,
  ReviewReport,
  SearchAnalytic,
  SearchHistoryEntry,
  SearchSettings,
  UserProfile,
  UserRole,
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
import { RESERVATION_STATUS_META } from './utils/readingStats';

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
    } else {
      setMembers([]);
      setSearchAnalytics([]);
      setAdminReviews([]);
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
      if (unsubMembers) unsubMembers();
      if (unsubSearchAnalytics) unsubSearchAnalytics();
      if (unsubAdminReviews) unsubAdminReviews();
    };
  }, [authReady, firebaseUser, isAdmin]);

  // 4b. Public subscriptions for approved reviews, categories, and search settings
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

    return () => {
      unsubPubReviews();
      unsubCategories();
      unsubSettings();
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

  const navItems: { id: NavSection; label: string }[] = useMemo(() => {
    if (!firebaseUser) {
      return [
        { id: 'katalog', label: 'Katalog' },
        { id: 'pinjaman', label: 'Rak Pinjaman' },
        { id: 'notifikasi', label: 'Notifikasi' },
      ];
    }
    if (isAdmin) {
      return [
        { id: 'katalog', label: 'Katalog' },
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
      onChangeMode={handleAuthModeChange}
      onMemberLogin={handleMemberLogin}
      onMemberRegister={handleMemberRegister}
      onAdminLogin={handleAdminLogin}
      onGoogleLogin={handleGoogleLogin}
      onResetPassword={handleResetPassword}
      onBackToCatalog={() => navigate('katalog')}
    />
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EE] text-[#0F2740]">
      {/* Strict 1-Row, 3-Zone Top Bar Contract (Light Blue + Cream Harmony) */}
      <header className="sticky top-0 z-30 bg-[#EFF7FC]/95 backdrop-blur-sm border-b border-[#CBE0EE]">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Logo Mark + Wordmark */}
          <button
            type="button"
            onClick={() => navigate('katalog')}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
            aria-label="Beranda Tatang Lib"
          >
            <svg
              className="w-8 h-8 shrink-0"
              viewBox="0 0 32 32"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <rect width="32" height="32" rx="8" fill="#0369A1" />
              <path
                d="M8.5 10.5C8.5 9.67157 9.17157 9 10 9H15.2C15.6418 9 16 9.35817 16 9.8V22.2C16 22.6418 15.6418 23 15.2 23H10C9.17157 23 8.5 22.3284 8.5 21.5V10.5Z"
                fill="#FAF6EE"
              />
              <path
                d="M23.5 10.5C23.5 9.67157 22.8284 9 22 9H16.8C16.3582 9 16 9.35817 16 9.8V22.2C16 22.6418 16.3582 23 16.8 23H22C22.8284 23 23.5 22.3284 23.5 21.5V10.5Z"
                fill="#E0F2FE"
              />
              <path d="M19.5 9H22V14.5L20.75 13.4L19.5 14.5V9Z" fill="#DC2626" />
            </svg>
            <span className="font-serif text-xl font-semibold tracking-tight text-[#0F2740] group-hover:text-[#0369A1] transition-colors">
              Tatang Lib
            </span>
          </button>

          {/* Zone 2: Concise Role-Aware Nav Links */}
          <nav
            aria-label="Navigasi utama"
            className="flex items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeNav === item.id
                    ? 'border-[#0284C7] text-[#0F2740]'
                    : 'border-transparent text-slate-600 hover:text-[#0F2740]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            {firebaseUser ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#FAF6EE] transition-colors whitespace-nowrap shrink-0"
                title={`Masuk sebagai ${firebaseUser.email} (${isAdmin ? 'Admin' : 'Anggota'})`}
              >
                <LogOut className="w-3.5 h-3.5 text-[#B91C1C]" />
                <span>Keluar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('login')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0369A1] rounded-lg hover:bg-[#075985] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-8 space-y-10">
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
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-7 bg-white border border-[#DCE7EE] rounded-xl p-8 lg:p-10 flex flex-col justify-between gap-8 shadow-xs">
                  <div className="space-y-4">
                    <div className="inline-flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#B91C1C]" aria-hidden="true" />
                      <p className="text-xs font-mono uppercase tracking-widest text-[#0369A1] font-medium">
                        Tatang Lib · Koleksi Digital Terkurasi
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
                  <img
                    src={HERO_LIBRARY_IMAGE}
                    alt="Ruang baca arsitektural Tatang Lib dengan pencahayaan alami"
                    referrerPolicy="no-referrer"
                    className="w-full h-full lg:h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F2740]/85 via-[#0F2740]/45 to-transparent p-5">
                    <p className="text-xs font-mono text-[#EFF7FC]">
                      Ruang Baca Tatang Lib · Akses Daring 24 Jam
                    </p>
                  </div>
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

        {/* SECTION 5: PROFIL */}
        {activeNav === 'profil' &&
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
              onGoToAdminLogin={() => navigate('admin-login')}
            />
          ))}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#CBE0EE] bg-[#EFF7FC] mt-auto">
        <div className="max-w-[1360px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600">
          <p className="font-medium text-[#0F2740]">
            Tatang Lib <span className="font-normal text-slate-600">— Perpustakaan Digital &amp; Ruang Baca Daring</span>
          </p>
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
