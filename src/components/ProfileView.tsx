import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
} from 'lucide-react';
import type { UserProfile } from '../types';
import { formatTanggalId } from '../utils/formatters';

interface ProfileViewProps {
  firebaseUser: User;
  profile: UserProfile | null;
  onUpdateProfile: (data: {
    displayName: string;
    phone: string;
    institution: string;
    bio: string;
  }) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onResendVerification: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileView({
  firebaseUser,
  profile,
  onUpdateProfile,
  onChangePassword,
  onResendVerification,
  onSignOut,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || firebaseUser.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [institution, setInstitution] = useState(profile?.institution || '');
  const [bio, setBio] = useState(profile?.bio || '');

  const [saving, setSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setDisplayName(profile?.displayName || firebaseUser.displayName || '');
    setPhone(profile?.phone || '');
    setInstitution(profile?.institution || '');
    setBio(profile?.bio || '');
  }, [profile, firebaseUser.displayName]);

  const usesPasswordProvider = firebaseUser.providerData.some((p) => p.providerId === 'password');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);
    if (displayName.trim().length < 2) {
      setProfileFeedback({ type: 'err', text: 'Nama lengkap minimal 2 karakter.' });
      return;
    }

    setSaving(true);
    try {
      await onUpdateProfile({
        displayName: displayName.trim().slice(0, 120),
        phone: phone.trim().slice(0, 40),
        institution: institution.trim().slice(0, 120),
        bio: bio.trim().slice(0, 400),
      });
      setProfileFeedback({ type: 'ok', text: 'Perubahan profil berhasil disimpan.' });
    } catch (err) {
      setProfileFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan perubahan profil.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (newPassword.length < 6) {
      setPasswordFeedback({ type: 'err', text: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordFeedback({ type: 'err', text: 'Konfirmasi kata sandi baru tidak cocok.' });
      return;
    }

    setChangingPassword(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordFeedback({ type: 'ok', text: 'Kata sandi berhasil diperbarui.' });
    } catch (err) {
      setPasswordFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <section className="max-w-4xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#CBE0EE] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Pengaturan Akun
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">Profil Pengguna</h2>
          <p className="text-sm text-slate-600">
            Kelola informasi identitas pribadi dan keamanan akun Tatang Lib Anda.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSignOut()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#B91C1C] bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar dari Akun
        </button>
      </div>

      {/* Account Role & Verification Strip */}
      <div className="bg-white border border-[#DCE7EE] rounded-xl p-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div>
          <p className="text-xs text-slate-500">Peran Akses</p>
          <p className="mt-1 text-sm font-semibold text-[#0F2740] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#0284C7]" />
            {profile?.role === 'admin' ? 'Administrator' : 'Anggota (Member)'}
          </p>
        </div>
        <div className="sm:border-l sm:border-[#DCE7EE] sm:pl-6">
          <p className="text-xs text-slate-500">Status Email</p>
          <div className="mt-1 flex items-center gap-2">
            <span
              className={`text-sm font-semibold ${
                firebaseUser.emailVerified ? 'text-emerald-800' : 'text-[#B91C1C]'
              }`}
            >
              {firebaseUser.emailVerified ? 'Terverifikasi' : 'Belum diverifikasi'}
            </span>
            {!firebaseUser.emailVerified && (
              <button
                type="button"
                onClick={() => onResendVerification()}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0369A1] hover:underline"
              >
                <Mail className="w-3 h-3" />
                Kirim tautan
              </button>
            )}
          </div>
        </div>
        <div className="sm:border-l sm:border-[#DCE7EE] sm:pl-6">
          <p className="text-xs text-slate-500">Terdaftar Sejak</p>
          <p className="mt-1 text-sm font-mono tabular-nums text-[#0F2740]">
            {formatTanggalId(profile?.createdAt)}
          </p>
        </div>
      </div>

      {/* Profile Information Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-[#DCE7EE] rounded-xl p-6 lg:p-8 space-y-6"
      >
        <div className="space-y-1">
          <h3 className="text-lg font-semibold text-[#0F2740]">Informasi Pribadi</h3>
          <p className="text-xs text-slate-500">
            Alamat email dan peran akses tidak dapat diubah melalui formulir profil publik.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="prof-name" className="block text-xs font-medium text-[#0F2740]">
              Nama Lengkap
            </label>
            <input
              id="prof-name"
              type="text"
              required
              maxLength={120}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-email" className="block text-xs font-medium text-[#0F2740]">
              Alamat Email
            </label>
            <input
              id="prof-email"
              type="email"
              disabled
              value={firebaseUser.email || ''}
              className="w-full px-3.5 py-2.5 text-sm bg-[#EFF7FC] text-slate-500 border border-[#DCE7EE] rounded-lg cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-phone" className="block text-xs font-medium text-[#0F2740]">
              Nomor Telepon (Opsional)
            </label>
            <input
              id="prof-phone"
              type="tel"
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-inst" className="block text-xs font-medium text-[#0F2740]">
              Instansi / Kampus (Opsional)
            </label>
            <input
              id="prof-inst"
              type="text"
              maxLength={120}
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="Contoh: Universitas Indonesia"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
            />
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <label htmlFor="prof-bio" className="block text-xs font-medium text-[#0F2740]">
              Catatan / Minat Baca (Opsional)
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              maxLength={400}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Contoh: Tertarik pada literatur sejarah Nusantara, arsitektur tropis, dan ilmu komputer."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
            />
          </div>
        </div>

        {profileFeedback && (
          <div
            className={`flex items-center gap-2 text-sm px-4 py-3 rounded-lg border ${
              profileFeedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {profileFeedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" />
            )}
            <span>{profileFeedback.text}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#0369A1] text-white rounded-lg hover:bg-[#075985] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </div>
      </form>

      {/* Password Change Section (for Email/Password accounts) */}
      {usesPasswordProvider && (
        <form
          onSubmit={handlePasswordSubmit}
          className="bg-white border border-[#DCE7EE] rounded-xl p-6 lg:p-8 space-y-6"
        >
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-[#0284C7] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-[#0F2740]">Ubah Kata Sandi</h3>
              <p className="text-xs text-slate-500">
                Masukkan kata sandi saat ini untuk memverifikasi identitas Anda sebelum memperbarui kata sandi.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pw-current" className="block text-xs font-medium text-[#0F2740]">
                Kata Sandi Saat Ini
              </label>
              <input
                id="pw-current"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pw-new" className="block text-xs font-medium text-[#0F2740]">
                Kata Sandi Baru
              </label>
              <input
                id="pw-new"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pw-confirm" className="block text-xs font-medium text-[#0F2740]">
                Konfirmasi Sandi Baru
              </label>
              <input
                id="pw-confirm"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBE0EE] rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
              />
            </div>
          </div>

          {passwordFeedback && (
            <div
              className={`flex items-center gap-2 text-sm px-4 py-3 rounded-lg border ${
                passwordFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {passwordFeedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" />
              )}
              <span>{passwordFeedback.text}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={changingPassword}
              className="px-5 py-2.5 text-sm font-medium bg-[#0F2740] text-white rounded-lg hover:bg-[#193A5C] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {changingPassword ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
