import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { TatangLibLogo } from './AppSidebar';
import type { SiteBrandingPayload } from '../types';

export type AuthMode = 'login' | 'register' | 'admin-login';

interface AuthViewProps {
  mode: AuthMode;
  busy: boolean;
  errorMessage: string | null;
  infoMessage: string | null;
  onChangeMode: (mode: AuthMode) => void;
  onMemberLogin: (email: string, password: string) => Promise<void>;
  onMemberRegister: (displayName: string, email: string, password: string) => Promise<void>;
  onAdminLogin: (email: string, password: string) => Promise<void>;
  onGoogleLogin: (intent: 'member' | 'admin') => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onBackToCatalog: () => void;
  branding?: SiteBrandingPayload;
}

export function AuthView({
  mode,
  busy,
  errorMessage,
  infoMessage,
  onChangeMode,
  onMemberLogin,
  onMemberRegister,
  onAdminLogin,
  onGoogleLogin,
  onResetPassword,
  onBackToCatalog,
  branding,
}: AuthViewProps) {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const isAdminPortal = mode === 'admin-login';
  const isRegister = mode === 'register';

  const activeError = localError || errorMessage;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalError('Masukkan alamat email yang valid.');
      return;
    }

    if (showReset) {
      await onResetPassword(trimmedEmail);
      return;
    }

    if (isRegister) {
      if (displayName.trim().length < 2) {
        setLocalError('Nama lengkap minimal terdiri dari 2 karakter.');
        return;
      }
      if (password.length < 6) {
        setLocalError('Kata sandi minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Konfirmasi kata sandi tidak cocok.');
        return;
      }
      await onMemberRegister(displayName.trim(), trimmedEmail, password);
      return;
    }

    if (!password) {
      setLocalError('Kata sandi wajib diisi.');
      return;
    }

    if (isAdminPortal) {
      await onAdminLogin(trimmedEmail, password);
    } else {
      await onMemberLogin(trimmedEmail, password);
    }
  };

  return (
    <section className="max-w-5xl mx-auto py-4 sm:py-8">
      <button
        type="button"
        onClick={onBackToCatalog}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0F2740] mb-6 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke Katalog
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#CBE0EE] rounded-xl overflow-hidden bg-white shadow-xs">
        {/* Left Editorial Context Panel */}
        <aside
          className={`lg:col-span-5 p-8 lg:p-10 flex flex-col justify-between gap-10 ${
            isAdminPortal
              ? 'bg-[#0F2740] text-[#FAF6EE]'
              : 'bg-[#EFF7FC] text-[#0F2740] border-b lg:border-b-0 lg:border-r border-[#CBE0EE]'
          }`}
        >
          <div className="space-y-4">
            {(!branding?.placements?.login || branding.placements.login.enabled) && (
              <div
                className={`flex flex-col gap-3 ${
                  branding?.placements?.login?.align === 'center'
                    ? 'items-center text-center'
                    : branding?.placements?.login?.align === 'right'
                      ? 'items-end text-right'
                      : 'items-start'
                }`}
              >
                <div
                  className={
                    isAdminPortal
                      ? 'px-3 py-2 rounded-xl bg-white/95 text-[#0F2740] inline-flex'
                      : 'inline-flex'
                  }
                >
                  <TatangLibLogo branding={branding} placement="login" />
                </div>
                {branding?.placements?.login?.showHeaderImage && branding.headerImageUrl && (
                  <img
                    src={branding.headerImageUrl}
                    alt={branding.headerImageAlt || 'Banner Tatang Lib'}
                    referrerPolicy="no-referrer"
                    className={`w-full h-28 rounded-lg border border-[#CBE0EE]/60 ${
                      branding.placements.login.objectFit === 'contain'
                        ? 'object-contain bg-white/80 p-1'
                        : 'object-cover'
                    }`}
                  />
                )}
              </div>
            )}
            <div className="inline-flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  isAdminPortal ? 'bg-[#F87171]' : 'bg-[#B91C1C]'
                }`}
                aria-hidden="true"
              />
              <p
                className={`text-xs font-mono uppercase tracking-widest font-medium ${
                  isAdminPortal ? 'text-[#7DD3FC]' : 'text-[#0369A1]'
                }`}
              >
                {isAdminPortal ? 'Portal Administrator' : 'Keanggotaan Tatang Lib'}
              </p>
            </div>
            <h1 className="text-2xl lg:text-3xl font-semibold leading-tight">
              {isAdminPortal
                ? 'Akses khusus pengelola koleksi dan sirkulasi.'
                : isRegister
                  ? 'Daftar sebagai anggota perpustakaan digital.'
                  : 'Masuk ke ruang baca dan rak pinjaman Anda.'}
            </h1>
            <p
              className={`text-sm leading-relaxed ${
                isAdminPortal ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              {isAdminPortal
                ? 'Halaman ini dikhususkan bagi administrator yang telah ditetapkan. Hak akses diverifikasi langsung di server menggunakan token Firebase Admin dan aturan keamanan Firestore.'
                : isRegister
                  ? 'Setiap pendaftaran publik otomatis mendapatkan peran Anggota (Member) untuk meminjam buku daring, membaca dokumen PDF, serta memantau notifikasi pengembalian.'
                  : 'Lanjutkan bacaan terakhir Anda, pantau tenggat pengembalian, dan kelola profil keanggotaan Tatang Lib dari satu tempat.'}
            </p>
          </div>

          <div
            className={`pt-6 border-t space-y-2.5 text-xs ${
              isAdminPortal
                ? 'border-white/15 text-slate-300'
                : 'border-[#CBE0EE] text-slate-600'
            }`}
          >
            {isAdminPortal ? (
              <>
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#7DD3FC] shrink-0 mt-0.5" />
                  <span>Akun admin tidak dapat didaftarkan melalui formulir publik.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#7DD3FC] shrink-0 mt-0.5" />
                  <span>Akun anggota biasa akan ditolak otomatis pada portal ini.</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                  <span>Sesi masuk tersimpan otomatis hingga Anda memilih Keluar.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                  <span>Verifikasi email tersedia di halaman profil setelah pendaftaran.</span>
                </div>
              </>
            )}
          </div>
        </aside>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-8 lg:p-10 space-y-6">
          {/* Switcher for Member Login vs Register */}
          {!isAdminPortal && !showReset && (
            <div className="inline-flex items-center gap-1 p-1 bg-[#E0F2FE]/80 border border-[#CBE0EE] rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  onChangeMode('login');
                }}
                className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-[#0F2740] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F2740]'
                }`}
              >
                Masuk Anggota
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  onChangeMode('register');
                }}
                className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-[#0F2740] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F2740]'
                }`}
              >
                Daftar Anggota Baru
              </button>
            </div>
          )}

          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-[#0F2740]">
              {showReset
                ? 'Atur Ulang Kata Sandi'
                : isAdminPortal
                  ? 'Login Administrator'
                  : isRegister
                    ? 'Formulir Registrasi Anggota'
                    : 'Masuk dengan Akun Anggota'}
            </h2>
            <p className="text-xs text-slate-500">
              {showReset
                ? 'Masukkan email terdaftar untuk menerima tautan pemulihan kata sandi.'
                : isAdminPortal
                  ? 'Gunakan email dan kata sandi administrator atau akun Google terverifikasi.'
                  : isRegister
                    ? 'Peran akun akan ditetapkan otomatis sebagai Anggota (Member).'
                    : 'Gunakan email & kata sandi terdaftar atau masuk cepat dengan Google.'}
            </p>
          </div>

          {activeError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-900"
            >
              <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
              <span>{activeError}</span>
            </div>
          )}

          {infoMessage && (
            <div className="flex items-start gap-2.5 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 text-sm text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && !showReset && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#0F2740]">
                  Nama Lengkap
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  maxLength={120}
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Contoh: Raka Pratama"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#0F2740]">
                Alamat Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                maxLength={180}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isAdminPortal ? 'admin@perpustakaan.id' : 'nama@email.com'}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
              />
            </div>

            {!showReset && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-[#0F2740]">
                    Kata Sandi
                  </label>
                  {!isRegister && (
                    <button
                      type="button"
                      onClick={() => {
                        setLocalError(null);
                        setShowReset(true);
                      }}
                      className="text-xs text-[#0369A1] hover:underline"
                    >
                      Lupa kata sandi?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={isRegister ? 6 : 1}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isRegister ? 'Minimal 6 karakter' : 'Masukkan kata sandi'}
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="p-1.5 text-slate-400 hover:text-[#0F2740] absolute right-2 top-1/2 -translate-y-1/2"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {isRegister && !showReset && (
              <div className="space-y-1.5">
                <label htmlFor="auth-confirm" className="block text-xs font-medium text-[#0F2740]">
                  Konfirmasi Kata Sandi
                </label>
                <input
                  id="auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className={`w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-50 ${
                isAdminPortal
                  ? 'bg-[#0F2740] hover:bg-[#193A5C]'
                  : 'bg-[#0369A1] hover:bg-[#075985]'
              }`}
            >
              {showReset ? (
                <Mail className="w-4 h-4" />
              ) : isRegister ? (
                <UserPlus className="w-4 h-4" />
              ) : isAdminPortal ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              {busy
                ? 'Memproses...'
                : showReset
                  ? 'Kirim Tautan Reset'
                  : isRegister
                    ? 'Daftar sebagai Anggota'
                    : isAdminPortal
                      ? 'Masuk ke Panel Admin'
                      : 'Masuk'}
            </button>

            {showReset && (
              <button
                type="button"
                onClick={() => setShowReset(false)}
                className="w-full py-2 text-xs font-medium text-slate-600 hover:text-[#0F2740]"
              >
                Kembali ke formulir masuk
              </button>
            )}
          </form>

          {!showReset && (
            <>
              <div className="relative py-1">
                <div className="border-t border-[#DCE7EE]" />
                <span className="bg-white px-3 text-xs text-slate-400 absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2">
                  atau lanjutkan dengan
                </span>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => onGoogleLogin(isAdminPortal ? 'admin' : 'member')}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC] disabled:opacity-50 transition-colors"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
                  />
                </svg>
                {isAdminPortal ? 'Masuk Admin dengan Google' : 'Lanjutkan dengan Google'}
              </button>
            </>
          )}

          {/* Switch between Member & Dedicated Admin Portal */}
          <div className="pt-4 border-t border-[#DCE7EE] flex items-center justify-between gap-4 text-xs text-slate-500">
            {isAdminPortal ? (
              <>
                <span>Bukan administrator?</span>
                <button
                  type="button"
                  onClick={() => {
                    setLocalError(null);
                    setShowReset(false);
                    onChangeMode('login');
                  }}
                  className="font-medium text-[#0369A1] hover:underline whitespace-nowrap"
                >
                  Ke Login Anggota
                </button>
              </>
            ) : (
              <>
                <span>Pengelola perpustakaan?</span>
                <button
                  type="button"
                  onClick={() => {
                    setLocalError(null);
                    setShowReset(false);
                    onChangeMode('admin-login');
                  }}
                  className="font-medium text-[#0F2740] hover:underline whitespace-nowrap"
                >
                  Portal Login Admin
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
