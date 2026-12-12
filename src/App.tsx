import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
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
  LogIn,
  LogOut,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { BookCoverImage } from './components/BookCoverImage';
import { BorrowModal } from './components/BorrowModal';
import { NotificationCenter } from './components/NotificationCenter';
import { PdfReaderModal } from './components/PdfReaderModal';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from './firebase';
import { HERO_LIBRARY_IMAGE, SEED_BOOKS } from './seedBooks';
import { OperationType } from './types';
import type {
  Book,
  LibraryNotification,
  Loan,
  NavSection,
  UserProfile,
} from './types';
import {
  formatTanggalId,
  hitungDetailTenggat,
  toMillis,
} from './utils/formatters';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [books, setBooks] = useState<Book[]>(SEED_BOOKS);
  const [booksLoaded, setBooksLoaded] = useState(false);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [notifications, setNotifications] = useState<LibraryNotification[]>([]);

  const [activeNav, setActiveNav] = useState<NavSection>('katalog');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');

  const [borrowTarget, setBorrowTarget] = useState<Book | null>(null);
  const [borrowing, setBorrowing] = useState(false);
  const [readerLoan, setReaderLoan] = useState<Loan | null>(null);

  const [bannerMessage, setBannerMessage] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const processingNotifsRef = useRef<Set<string>>(new Set());

  // 1. Test Firestore connectivity & subscribe to auth state
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setLoans([]);
        setNotifications([]);
        setAuthReady(true);
        return;
      }

      const userPath = `users/${user.uid}`;
      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        const isVerifiedAdmin =
          user.emailVerified && user.email === ADMIN_EMAIL;

        if (!snap.exists()) {
          const newProfile = {
            uid: user.uid,
            email: user.email || 'anggota@pustaka.local',
            displayName: user.displayName || user.email?.split('@')[0] || 'Anggota Pustaka',
            role: isVerifiedAdmin ? 'admin' : 'member',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfile);
          const createdSnap = await getDoc(userRef);
          if (createdSnap.exists()) {
            setProfile(createdSnap.data() as UserProfile);
          }
        } else {
          const existingProfile = snap.data() as UserProfile;
          if (isVerifiedAdmin && existingProfile.role !== 'admin') {
            await updateDoc(userRef, {
              role: 'admin',
              updatedAt: serverTimestamp(),
            });
            setProfile({ ...existingProfile, role: 'admin' });
          } else {
            setProfile(existingProfile);
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, userPath);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // 2. Seed default curated books into Firestore once authenticated if missing
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;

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
  }, [authReady, firebaseUser]);

  // 3. Subscribe to public catalog books
  useEffect(() => {
    const booksPath = 'books';
    const q = query(collection(db, booksPath), orderBy('title', 'asc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          setBooks(SEED_BOOKS);
        } else {
          const loaded = snapshot.docs.map((d) => d.data() as Book);
          setBooks(loaded);
        }
        setBooksLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, booksPath);
      }
    );
    return () => unsub();
  }, []);

  // 4. Subscribe to loans & notifications when authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const isAdminUser =
      firebaseUser.emailVerified && firebaseUser.email === ADMIN_EMAIL;

    const loansPath = 'loans';
    const loansQuery = isAdminUser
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
    const notifsQuery = isAdminUser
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

    return () => {
      unsubLoans();
      unsubNotifs();
    };
  }, [authReady, firebaseUser]);

  // 5. Clock tick for live due countdowns & overdue detection
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 10000);
    return () => window.clearInterval(timer);
  }, []);

  // 6. Automatic Overdue Notification Engine
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;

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
  }, [authReady, firebaseUser, loans, notifications, nowMs]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setBannerMessage({ type: 'success', text: 'Berhasil masuk ke Pustaka Aksara.' });
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.',
      });
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveNav('katalog');
    setReaderLoan(null);
    setBorrowTarget(null);
  };

  const handleBorrowBook = async (book: Book, durationMinutes: number) => {
    if (!firebaseUser) {
      await handleSignIn();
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
    const unread = notifications.filter((n) => !n.isRead);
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

  const handleUpdateBookCopies = async (book: Book, delta: number) => {
    const nextTotal = Math.max(1, book.totalCopies + delta);
    const nextAvail = Math.min(nextTotal, Math.max(0, book.availableCopies + delta));
    const bookPath = `books/${book.id}`;
    try {
      await updateDoc(doc(db, 'books', book.id), {
        totalCopies: nextTotal,
        availableCopies: nextAvail,
        updatedAt: serverTimestamp(),
      });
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

  const categories = useMemo(() => {
    const set = new Set<string>(['Semua']);
    books.forEach((b) => set.add(b.category));
    return Array.from(set);
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      const matchesCat = selectedCategory === 'Semua' || book.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.category.toLowerCase().includes(q) ||
        book.synopsis.toLowerCase().includes(q)
      );
    });
  }, [books, searchQuery, selectedCategory]);

  const isAdmin = profile?.role === 'admin' && profile.email === ADMIN_EMAIL;

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      {/* Strict 1-Row, 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-stone-200">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveNav('katalog')}
            className="font-serif text-xl font-semibold tracking-tight text-stone-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pustaka Aksara
          </button>

          {/* Zone 2: 4 Single-line Nav Links */}
          <nav
            aria-label="Navigasi utama"
            className="flex items-center gap-6 overflow-x-auto no-scrollbar"
          >
            <button
              type="button"
              onClick={() => setActiveNav('katalog')}
              className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeNav === 'katalog'
                  ? 'border-[#9A3412] text-stone-900'
                  : 'border-transparent text-stone-600 hover:text-stone-900'
              }`}
            >
              Katalog
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('pinjaman')}
              className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeNav === 'pinjaman'
                  ? 'border-[#9A3412] text-stone-900'
                  : 'border-transparent text-stone-600 hover:text-stone-900'
              }`}
            >
              Rak Pinjaman{myActiveLoans.length > 0 ? ` (${myActiveLoans.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('notifikasi')}
              className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeNav === 'notifikasi'
                  ? 'border-[#9A3412] text-stone-900'
                  : 'border-transparent text-stone-600 hover:text-stone-900'
              }`}
            >
              Notifikasi{unreadNotifCount > 0 ? ` (${unreadNotifCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('admin')}
              className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeNav === 'admin'
                  ? 'border-[#9A3412] text-stone-900'
                  : 'border-transparent text-stone-600 hover:text-stone-900'
              }`}
            >
              Panel Admin
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            {firebaseUser ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-stone-800 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors whitespace-nowrap shrink-0"
                title={`Masuk sebagai ${firebaseUser.email}`}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="max-w-[140px] truncate">
                  {profile?.displayName || firebaseUser.displayName || 'Keluar'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                Masuk Google
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-8 space-y-10">
        {/* Live Overdue Alert Banner if borrower has overdue books */}
        {firebaseUser && myOverdueLoans.length > 0 && activeNav !== 'notifikasi' && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 text-sm text-red-900">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5 sm:mt-0" />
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
                onClick={() => setActiveNav('notifikasi')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-300 rounded-lg hover:bg-red-100/60 transition-colors whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5" />
                Lihat Notifikasi
              </button>
              <button
                type="button"
                onClick={() => setActiveNav('pinjaman')}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 transition-colors whitespace-nowrap"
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
                  : 'bg-white border-stone-200 text-stone-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {bannerMessage.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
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

        {/* SECTION 1: KATALOG */}
        {activeNav === 'katalog' && (
          <div className="space-y-12">
            {/* Editorial Split Hero */}
            <section className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-8 lg:p-10 flex flex-col justify-between gap-8">
                  <div className="space-y-4">
                    <p className="text-xs font-mono uppercase tracking-widest text-[#9A3412]">
                      Koleksi Digital Terkurasi · Sirkulasi Daring
                    </p>
                    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-stone-900 leading-[1.12] tracking-tight">
                      Pinjam buku secara daring dan baca langsung di ruang baca aplikasi.
                    </h1>
                    <p className="text-base text-stone-600 leading-relaxed max-w-2xl">
                      Jelajahi monograf kebudayaan, arsitektur, teknologi, dan ekologi dalam format PDF berkualitas tinggi. Setiap pinjaman dilengkapi pengingat tenggat dan notifikasi keterlambatan otomatis.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    {firebaseUser ? (
                      <button
                        type="button"
                        onClick={() => setActiveNav('pinjaman')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#9A3412] text-white rounded-lg hover:bg-[#7C2D12] transition-colors whitespace-nowrap"
                      >
                        <BookOpen className="w-4 h-4" />
                        Buka Rak Pinjaman Saya ({myActiveLoans.length})
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSignIn}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#9A3412] text-white rounded-lg hover:bg-[#7C2D12] transition-colors whitespace-nowrap"
                      >
                        <LogIn className="w-4 h-4" />
                        Masuk untuk Meminjam Buku
                      </button>
                    )}

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setActiveNav('admin')}
                        className="px-4 py-2.5 text-sm font-medium text-stone-800 bg-[#FBF9F5] border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors whitespace-nowrap"
                      >
                        Unggah PDF di Panel Admin
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-stone-200 min-h-[260px] lg:min-h-0">
                  <img
                    src={HERO_LIBRARY_IMAGE}
                    alt="Ruang baca arsitektural Pustaka Aksara dengan pencahayaan alami"
                    referrerPolicy="no-referrer"
                    className="w-full h-full lg:h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5">
                    <p className="text-xs font-mono text-stone-200">
                      Ruang Baca Utama · Akses Daring 24 Jam
                    </p>
                  </div>
                </div>
              </div>

              {/* 4-Column Operational Summary Strip below Hero Split */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-stone-200 rounded-xl px-5 py-4">
                  <p className="text-xs text-stone-500">Judul Koleksi PDF</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-stone-900 mt-1">
                    {books.length}
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-xl px-5 py-4">
                  <p className="text-xs text-stone-500">Salinan Siap Pinjam</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-stone-900 mt-1">
                    {books.reduce((acc, b) => acc + b.availableCopies, 0)}
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-xl px-5 py-4">
                  <p className="text-xs text-stone-500">Pinjaman Aktif Anda</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-stone-900 mt-1">
                    {myActiveLoans.length}
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-xl px-5 py-4">
                  <p className="text-xs text-stone-500">Notifikasi Terlambat</p>
                  <p
                    className={`text-xl font-semibold font-mono tabular-nums mt-1 ${
                      myOverdueLoans.length > 0 ? 'text-red-700' : 'text-stone-900'
                    }`}
                  >
                    {myOverdueLoans.length}
                  </p>
                </div>
              </div>
            </section>

            {/* Catalog Search & Filter Toolbar */}
            <section className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-stone-200 pb-5">
                <div className="space-y-1">
                  <h2 className="text-2xl font-semibold text-stone-900">Katalog Koleksi Digital</h2>
                  <p className="text-sm text-stone-600">
                    Pilih buku untuk dipinjam secara daring dan dibaca langsung dalam aplikasi.
                  </p>
                </div>

                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari judul, penulis, atau topik..."
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#9A3412]"
                  />
                </div>
              </div>

              {/* Category Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5">
                {categories.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Book Grid */}
              {!booksLoaded && books.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-[460px] bg-white border border-stone-200 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredBooks.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-2">
                  <p className="text-base font-medium text-stone-900">
                    Tidak ada buku yang cocok dengan pencarian Anda
                  </p>
                  <p className="text-sm text-stone-500">
                    Coba ubah kata kunci atau pilih kategori Semua.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {filteredBooks.map((book) => {
                    const activeLoan = activeLoanByBookId.get(book.id);
                    const isOut = book.availableCopies < 1;

                    return (
                      <article
                        key={book.id}
                        className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <div className="aspect-[3/4] bg-stone-100 border-b border-stone-200 overflow-hidden">
                            <BookCoverImage
                              src={book.coverUrl}
                              title={book.title}
                              author={book.author}
                            />
                          </div>

                          <div className="p-5 space-y-2.5">
                            {/* Zero-pill static metadata with typographic separators */}
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                              <span>{book.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{book.year}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{book.pageCount} hal</span>
                            </div>

                            <h3 className="text-lg font-semibold text-stone-900 leading-snug">
                              {book.title}
                            </h3>
                            <p className="text-xs font-medium text-stone-600">{book.author}</p>
                            <p className="text-sm text-stone-600 leading-relaxed line-clamp-3">
                              {book.synopsis}
                            </p>
                          </div>
                        </div>

                        <div className="px-5 pb-5 pt-2 space-y-3 border-t border-stone-100">
                          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                            <span className={isOut ? 'text-red-700' : 'text-emerald-800'}>
                              {isOut
                                ? 'Semua salinan dipinjam'
                                : `Tersedia ${book.availableCopies}/${book.totalCopies}`}
                            </span>
                            <span className="text-stone-400">PDF</span>
                          </div>

                          {activeLoan ? (
                            <button
                              type="button"
                              onClick={() => setReaderLoan(activeLoan)}
                              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              Lanjutkan Membaca (Hal. {activeLoan.lastReadPage})
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isOut}
                              onClick={() => {
                                if (!firebaseUser) {
                                  handleSignIn();
                                } else {
                                  setBorrowTarget(book);
                                }
                              }}
                              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#9A3412] hover:bg-[#7C2D12] disabled:bg-stone-300 disabled:text-stone-600 rounded-lg transition-colors whitespace-nowrap"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              {isOut ? 'Stok Habis' : 'Pinjam & Baca'}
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

        {/* SECTION 2: RAK PINJAMAN */}
        {activeNav === 'pinjaman' && (
          <section className="space-y-8">
            <div className="border-b border-stone-200 pb-5 space-y-1">
              <p className="text-xs font-mono uppercase tracking-wider text-stone-500">
                Sirkulasi Peminjam
              </p>
              <h2 className="text-2xl lg:text-3xl font-semibold text-stone-900">
                Rak Pinjaman &amp; Riwayat Baca
              </h2>
              <p className="text-sm text-stone-600">
                Buka pembaca PDF terintegrasi atau kembalikan buku sebelum tenggat berakhir.
              </p>
            </div>

            {!firebaseUser ? (
              <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-4">
                <BookOpen className="w-8 h-8 text-[#9A3412] mx-auto" />
                <h3 className="text-xl font-semibold text-stone-900">
                  Masuk untuk Mengakses Rak Pinjaman
                </h3>
                <p className="text-sm text-stone-600 max-w-md mx-auto">
                  Daftar buku yang Anda pinjam dan progres halaman baca terakhir tersimpan otomatis pada akun Anda.
                </p>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#9A3412] text-white rounded-lg hover:bg-[#7C2D12] transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4" />
                  Masuk dengan Google
                </button>
              </div>
            ) : myLoans.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-4">
                <BookOpen className="w-8 h-8 text-stone-400 mx-auto" />
                <h3 className="text-lg font-semibold text-stone-900">
                  Belum ada buku di rak pinjaman Anda
                </h3>
                <p className="text-sm text-stone-500">
                  Jelajahi katalog untuk meminjam buku digital pertama Anda secara daring.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveNav('katalog')}
                  className="px-4 py-2 text-sm font-medium bg-[#9A3412] text-white rounded-lg hover:bg-[#7C2D12] transition-colors whitespace-nowrap"
                >
                  Lihat Katalog Buku
                </button>
              </div>
            ) : (
              <div className="space-y-8">
                {/* Active & Overdue Loans */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-stone-900">
                    Sedang Dipinjam ({myActiveLoans.length})
                  </h3>

                  {myActiveLoans.length === 0 ? (
                    <p className="text-sm text-stone-500">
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
                              isOverdue ? 'border-red-300' : 'border-stone-200'
                            }`}
                          >
                            <div className="w-24 aspect-[3/4] rounded-md overflow-hidden border border-stone-200 shrink-0">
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
                                    <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                                      <AlertTriangle className="w-3.5 h-3.5" />
                                      {detail.overdueLabel}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                                      <Clock className="w-3.5 h-3.5" />
                                      {detail.overdueLabel}
                                    </span>
                                  )}
                                  <span aria-hidden="true" className="text-stone-300">
                                    ·
                                  </span>
                                  <span className="font-mono tabular-nums text-stone-500">
                                    Hal. {loan.lastReadPage}
                                  </span>
                                </div>

                                <h4 className="text-lg font-semibold text-stone-900 leading-snug">
                                  {loan.bookTitle}
                                </h4>
                                <p className="text-xs text-stone-600">{loan.bookAuthor}</p>
                                <p className="text-xs font-mono tabular-nums text-stone-500">
                                  Tenggat: {formatTanggalId(loan.dueAt, true)}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setReaderLoan(loan)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#9A3412] hover:bg-[#7C2D12] rounded-lg transition-colors whitespace-nowrap"
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                  Baca PDF
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReturnBook(loan)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-stone-800 bg-white border border-stone-300 hover:bg-stone-50 rounded-lg transition-colors whitespace-nowrap"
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
                  <div className="space-y-3 pt-4 border-t border-stone-200">
                    <h3 className="text-base font-semibold text-stone-900">
                      Riwayat Pengembalian
                    </h3>
                    <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-200">
                      {myLoans
                        .filter((l) => l.status === 'returned')
                        .map((loan) => (
                          <div
                            key={loan.id}
                            className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                          >
                            <div>
                              <p className="font-medium text-stone-900">{loan.bookTitle}</p>
                              <p className="text-xs text-stone-500">{loan.bookAuthor}</p>
                            </div>
                            <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-stone-500">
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

        {/* SECTION 3: NOTIFIKASI */}
        {activeNav === 'notifikasi' && (
          <NotificationCenter
            notifications={myNotifications}
            loans={myLoans}
            isSignedIn={Boolean(firebaseUser)}
            onSignIn={handleSignIn}
            onMarkRead={handleMarkNotifRead}
            onMarkAllRead={handleMarkAllNotifsRead}
            onOpenReader={(loan) => setReaderLoan(loan)}
            onReturnBook={handleReturnBook}
          />
        )}

        {/* SECTION 4: PANEL ADMIN */}
        {activeNav === 'admin' && (
          <AdminDashboard
            profile={profile}
            books={books}
            loans={loans}
            notifications={notifications}
            onCreateBook={handleCreateBook}
            onUpdateBookCopies={handleUpdateBookCopies}
            onDeleteBook={handleDeleteBook}
            onSimulateOverdue={handleSimulateOverdue}
            onSendManualReminder={handleSendManualReminder}
            onAdminReturnLoan={handleReturnBook}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-stone-200 bg-white mt-auto">
        <div className="max-w-[1360px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
          <p>Pustaka Aksara — Perpustakaan Digital &amp; Ruang Baca Daring</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveNav('katalog')}
              className="hover:text-stone-900 transition-colors"
            >
              Katalog
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('pinjaman')}
              className="hover:text-stone-900 transition-colors"
            >
              Rak Pinjaman
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('notifikasi')}
              className="hover:text-stone-900 transition-colors"
            >
              Notifikasi
            </button>
          </div>
        </div>
      </footer>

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
