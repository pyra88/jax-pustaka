import { FirebaseError } from 'firebase/app';
import type { User } from 'firebase/auth';
import { ADMIN_EMAIL } from '../firebase';
import type { NavSection, UserProfile } from '../types';

export function isProfileSuspended(profile: UserProfile | null): boolean {
  return profile?.status === 'suspended';
}

export function isUserAdmin(
  firebaseUser: User | null,
  profile: UserProfile | null,
  serverVerifiedAdmin = false
): boolean {
  if (!firebaseUser) return false;
  if (isProfileSuspended(profile)) return false;
  if (serverVerifiedAdmin) return true;
  if (firebaseUser.emailVerified && firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  return Boolean(firebaseUser.emailVerified && profile?.role === 'admin');
}

export function mapAuthError(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Email atau kata sandi tidak valid. Periksa kembali kredensial Anda.';
      case 'auth/invalid-email':
        return 'Format alamat email tidak valid.';
      case 'auth/email-already-in-use':
        return 'Alamat email ini sudah terdaftar. Silakan masuk atau gunakan email lain.';
      case 'auth/weak-password':
        return 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter dengan kombinasi huruf dan angka.';
      case 'auth/too-many-requests':
        return 'Terlalu banyak percobaan gagal. Mohon tunggu beberapa saat sebelum mencoba lagi.';
      case 'auth/user-disabled':
        return 'Akun ini telah dinonaktifkan oleh administrator.';
      case 'auth/operation-not-allowed':
        return 'Metode masuk email & kata sandi belum diaktifkan di Firebase Console (Authentication → Sign-in method).';
      case 'auth/popup-closed-by-user':
        return 'Jendela masuk Google ditutup sebelum proses selesai.';
      case 'auth/popup-blocked':
        return 'Popup masuk diblokir peramban. Izinkan popup untuk situs ini atau gunakan email & kata sandi.';
      case 'auth/network-request-failed':
        return 'Koneksi jaringan bermasalah. Periksa koneksi internet Anda dan coba lagi.';
      case 'auth/requires-recent-login':
        return 'Untuk keamanan, silakan masuk kembali sebelum mengubah kata sandi.';
      default:
        return error.message || 'Terjadi kendala autentikasi. Silakan coba lagi.';
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Terjadi kendala autentikasi. Silakan coba lagi.';
}

export const NAV_PATHS: Record<NavSection, string> = {
  katalog: '/',
  'pencarian-lanjutan': '/pencarian-lanjutan',
  dashboard: '/dashboard',
  rekomendasi: '/rekomendasi',
  challenge: '/challenge',
  badge: '/badge',
  achievement: '/achievement',
  kutipan: '/kutipan',
  'buku-minggu-ini': '/buku-minggu-ini',
  favorit: '/favorit',
  reservasi: '/reservasi',
  'rak-buku': '/rak-buku',
  statistik: '/statistik',
  'ulasan-saya': '/ulasan-saya',
  kuis: '/kuis',
  quest: '/quest',
  'level-xp': '/level-xp',
  'reading-room': '/reading-room',
  'daily-rewards': '/daily-rewards',
  'explorer-3d': '/explorer-3d',
  pinjaman: '/pinjaman',
  notifikasi: '/notifikasi',
  profil: '/profil',
  pengaturan: '/pengaturan',
  admin: '/admin',
  login: '/login',
  register: '/register',
  'admin-login': '/admin/login',
};

export function getNavFromPath(pathname: string): NavSection {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/pencarian-lanjutan':
    case '/search':
      return 'pencarian-lanjutan';
    case '/dashboard':
      return 'dashboard';
    case '/rekomendasi':
    case '/recommendations':
      return 'rekomendasi';
    case '/challenge':
    case '/challenges':
    case '/reading-challenge':
      return 'challenge';
    case '/badge':
    case '/badges':
      return 'badge';
    case '/achievement':
    case '/achievements':
      return 'achievement';
    case '/kutipan':
    case '/quotes':
      return 'kutipan';
    case '/buku-minggu-ini':
    case '/book-of-the-week':
      return 'buku-minggu-ini';
    case '/favorit':
    case '/favorites':
      return 'favorit';
    case '/reservasi':
    case '/reservations':
      return 'reservasi';
    case '/rak-buku':
    case '/bookshelf':
      return 'rak-buku';
    case '/statistik':
    case '/stats':
      return 'statistik';
    case '/ulasan-saya':
    case '/reviews':
      return 'ulasan-saya';
    case '/kuis':
    case '/quiz':
    case '/quizzes':
      return 'kuis';
    case '/quest':
    case '/quests':
      return 'quest';
    case '/level-xp':
    case '/xp':
    case '/level':
      return 'level-xp';
    case '/reading-room':
    case '/my-reading-room':
      return 'reading-room';
    case '/daily-rewards':
    case '/hadiah-harian':
    case '/rewards':
      return 'daily-rewards';
    case '/explorer-3d':
    case '/3d-explorer':
      return 'explorer-3d';
    case '/pinjaman':
    case '/loans':
      return 'pinjaman';
    case '/notifikasi':
    case '/notifications':
      return 'notifikasi';
    case '/profil':
    case '/profile':
      return 'profil';
    case '/pengaturan':
    case '/settings':
      return 'pengaturan';
    case '/admin':
      return 'admin';
    case '/admin/login':
      return 'admin-login';
    case '/login':
      return 'login';
    case '/register':
      return 'register';
    default:
      return 'katalog';
  }
}

export function getPathForNav(nav: NavSection): string {
  return NAV_PATHS[nav] || '/';
}
