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
  | 'reservation_update';

export interface LibraryNotification {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  loanId?: string;
  reservationId?: string;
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

export type ReadingStatus = 'want_to_read' | 'reading' | 'completed';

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
  | 'dashboard'
  | 'favorit'
  | 'reservasi'
  | 'statistik'
  | 'pinjaman'
  | 'notifikasi'
  | 'profil'
  | 'admin'
  | 'login'
  | 'register'
  | 'admin-login';
