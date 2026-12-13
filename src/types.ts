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
  isbn: string;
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

export type NotificationType = 'overdue_auto' | 'due_soon' | 'admin_reminder';

export interface LibraryNotification {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  loanId: string;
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
  | 'pinjaman'
  | 'notifikasi'
  | 'profil'
  | 'admin'
  | 'login'
  | 'register'
  | 'admin-login';
