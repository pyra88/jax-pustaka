import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  Compass,
  Eye,
  Gift,
  Layers,
  Link2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import type {
  AchievementCategory,
  AchievementDefinition,
  AchievementRarity,
  AchievementRuleType,
  BadgeDefinition,
  BadgeIconName,
  Book,
  BookshelfBookLink,
  BuildingAssetItem,
  BuildingFacility,
  BuildingFloor,
  BuildingRoom,
  BuildingRoomCategory,
  DailyRewardDefinition,
  DailyRewardSettings,
  DailyRewardType,
  LibraryBookshelf,
  LibraryBuilding,
  MemberAchievement,
  RewardClaimRecord,
  RoomDecorationItem,
  StreakResetPolicy,
} from '../types';
import {
  ACHIEVEMENT_CATEGORY_LABELS,
  ACHIEVEMENT_RARITY_STYLES,
  ACHIEVEMENT_RULE_LABELS,
  ROOM_CATEGORY_LABELS,
} from '../utils/phaseFour';
import { Library3DEditorCanvas, type EditorObjectKind } from './Library3DEditorCanvas';
import { LibraryExplorer3DView } from './LibraryExplorer3DView';

/* =====================================================================
 * 16. ADMIN DAILY REWARDS TAB
 * ===================================================================== */
interface AdminDailyRewardsTabProps {
  settings: DailyRewardSettings;
  rewards: DailyRewardDefinition[];
  claims: RewardClaimRecord[];
  badges: BadgeDefinition[];
  decorations: RoomDecorationItem[];
  onSaveSettings: (cfg: Omit<DailyRewardSettings, 'updatedAt'>) => Promise<void>;
  onSaveReward: (item: Omit<DailyRewardDefinition, 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteReward: (id: string) => Promise<void>;
  onSeedDefaults: () => Promise<void>;
}

export function AdminDailyRewardsTab({
  settings,
  rewards,
  claims,
  badges,
  decorations,
  onSaveSettings,
  onSaveReward,
  onDeleteReward,
  onSeedDefaults,
}: AdminDailyRewardsTabProps) {
  const [cfg, setCfg] = useState({
    isActive: settings.isActive,
    resetHourWib: settings.resetHourWib,
    cycleLengthDays: settings.cycleLengthDays,
    streakResetPolicy: settings.streakResetPolicy as StreakResetPolicy,
  });
  const [savingCfg, setSavingCfg] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    id: '',
    dayNumber: 1,
    title: '',
    description: '',
    rewardType: 'xp' as DailyRewardType,
    rewardXp: 30,
    rewardBadgeId: '',
    rewardDecorationId: '',
    collectibleLabel: '',
    isSpecial: false,
    streakRequired: 0,
    scheduledDate: '',
    isActive: true,
  });

  const stats = useMemo(() => {
    const ok = claims.filter((c) => c.status === 'claimed');
    const failed = claims.filter((c) => c.status === 'failed');
    const uniqueUsers = new Set(ok.map((c) => c.userId)).size;
    return { totalClaims: ok.length, failedClaims: failed.length, uniqueUsers };
  }, [claims]);

  const handleSaveCfg = async () => {
    setSavingCfg(true);
    setNotice(null);
    setError(null);
    try {
      await onSaveSettings({
        id: 'default',
        isActive: cfg.isActive,
        resetHourWib: Math.max(0, Math.min(23, Number(cfg.resetHourWib) || 0)),
        resetTimezone: 'Asia/Jakarta',
        cycleLengthDays: Math.max(1, Math.min(30, Number(cfg.cycleLengthDays) || 7)),
        streakResetPolicy: cfg.streakResetPolicy,
      });
      setNotice('Pengaturan program Daily Rewards disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleSubmitReward = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    if (!form.title.trim()) {
      setError('Judul hadiah wajib diisi.');
      return;
    }
    const duplicate = rewards.find(
      (r) =>
        r.isActive &&
        form.isActive &&
        r.dayNumber === Number(form.dayNumber) &&
        r.id !== form.id &&
        (r.scheduledDate || '') === (form.scheduledDate || '')
    );
    if (duplicate) {
      setError(`Hari ke-${form.dayNumber} sudah memiliki hadiah aktif ("${duplicate.title}"). Edit atau nonaktifkan dulu agar tidak terjadi duplikasi.`);
      return;
    }
    const id = form.id || `dr_day_${form.dayNumber}_${Date.now().toString(36)}`.slice(0, 64);
    try {
      await onSaveReward({
        id,
        dayNumber: Math.max(1, Math.min(30, Number(form.dayNumber) || 1)),
        title: form.title.trim(),
        description: form.description.trim() || 'Hadiah harian Tatang Lib.',
        rewardType: form.rewardType,
        rewardXp: Math.max(0, Math.round(Number(form.rewardXp) || 0)),
        rewardBadgeId: form.rewardBadgeId || undefined,
        rewardDecorationId: form.rewardDecorationId || undefined,
        collectibleLabel: form.collectibleLabel.trim() || undefined,
        isSpecial: form.isSpecial,
        streakRequired: Math.max(0, Math.round(Number(form.streakRequired) || 0)),
        scheduledDate: form.scheduledDate || undefined,
        isActive: form.isActive,
      });
      setNotice(`Hadiah "${form.title}" berhasil disimpan.`);
      setForm({
        id: '',
        dayNumber: Math.min(30, form.dayNumber + 1),
        title: '',
        description: '',
        rewardType: 'xp',
        rewardXp: 30,
        rewardBadgeId: '',
        rewardDecorationId: '',
        collectibleLabel: '',
        isSpecial: false,
        streakRequired: 0,
        scheduledDate: '',
        isActive: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan hadiah.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#0F2740]">
            Daily Rewards Management
          </h2>
          <p className="text-xs text-slate-500">
            Atur jadwal hadiah, zona waktu reset Asia/Jakarta, syarat streak, dan pantau statistik klaim.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSeedDefaults()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EFF7FC] border border-[#CBE0EE] text-xs font-semibold text-[#0369A1] hover:bg-[#E0F2FE] cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Muat 7 Hari Default
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Klaim Berhasil</p>
          <p className="text-2xl font-bold text-[#0F2740] tabular-nums">{stats.totalClaims}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Anggota Unik Klaim</p>
          <p className="text-2xl font-bold text-[#0369A1] tabular-nums">{stats.uniqueUsers}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Klaim Gagal</p>
          <p className="text-2xl font-bold text-[#B91C1C] tabular-nums">{stats.failedClaims}</p>
        </div>
      </div>

      {/* Program Settings */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#0F2740]">Konfigurasi Program</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <label className="flex items-center gap-2 border border-[#DCE7EE] rounded-lg px-3 py-2">
            <input
              type="checkbox"
              checked={cfg.isActive}
              onChange={(e) => setCfg({ ...cfg, isActive: e.target.checked })}
            />
            Program Aktif
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Jam Reset (WIB 0–23)</span>
            <input
              type="number"
              min={0}
              max={23}
              value={cfg.resetHourWib}
              onChange={(e) => setCfg({ ...cfg, resetHourWib: Number(e.target.value) })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Siklus Kalender (Hari)</span>
            <input
              type="number"
              min={1}
              max={30}
              value={cfg.cycleLengthDays}
              onChange={(e) => setCfg({ ...cfg, cycleLengthDays: Number(e.target.value) })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Aturan Streak Terlewat</span>
            <select
              value={cfg.streakResetPolicy}
              onChange={(e) =>
                setCfg({ ...cfg, streakResetPolicy: e.target.value as StreakResetPolicy })
              }
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg bg-white"
            >
              <option value="reset_to_1">Reset ke Hari 1</option>
              <option value="grace_1_day">Toleransi 1 Hari</option>
            </select>
          </label>
        </div>
        <button
          type="button"
          disabled={savingCfg}
          onClick={() => void handleSaveCfg()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1] cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          {savingCfg ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      </div>

      {/* Add/Edit Form */}
      <form onSubmit={handleSubmitReward} className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#0F2740]">
          {form.id ? 'Edit Hadiah Harian' : 'Tambah Hadiah Harian Baru'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-500">Hari ke- (1–30)</span>
            <input
              type="number"
              min={1}
              max={30}
              value={form.dayNumber}
              onChange={(e) => setForm({ ...form, dayNumber: Number(e.target.value) })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-slate-500">Judul Hadiah</span>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
              placeholder="Contoh: Bonus Semangat Membaca"
            />
          </label>
          <label className="space-y-1 sm:col-span-3">
            <span className="text-slate-500">Deskripsi</span>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Jenis Hadiah</span>
            <select
              value={form.rewardType}
              onChange={(e) => setForm({ ...form, rewardType: e.target.value as DailyRewardType })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg bg-white"
            >
              <option value="xp">XP</option>
              <option value="badge">Badge Khusus</option>
              <option value="decoration">Dekorasi My Reading Room</option>
              <option value="collectible">Item Koleksi Khusus</option>
              <option value="special">Hadiah Spesial Admin</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Jumlah XP</span>
            <input
              type="number"
              min={0}
              max={10000}
              value={form.rewardXp}
              onChange={(e) => setForm({ ...form, rewardXp: Number(e.target.value) })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Syarat Streak</span>
            <input
              type="number"
              min={0}
              max={365}
              value={form.streakRequired}
              onChange={(e) => setForm({ ...form, streakRequired: Number(e.target.value) })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Badge (Opsional)</span>
            <select
              value={form.rewardBadgeId}
              onChange={(e) => setForm({ ...form, rewardBadgeId: e.target.value })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg bg-white"
            >
              <option value="">— Tanpa Badge —</option>
              {badges.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Dekorasi Room (Opsional)</span>
            <select
              value={form.rewardDecorationId}
              onChange={(e) => setForm({ ...form, rewardDecorationId: e.target.value })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg bg-white"
            >
              <option value="">— Tanpa Dekorasi —</option>
              {decorations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Label Item Koleksi</span>
            <input
              type="text"
              value={form.collectibleLabel}
              onChange={(e) => setForm({ ...form, collectibleLabel: e.target.value })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
              placeholder="Opsional"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Tanggal Khusus (Opsional)</span>
            <input
              type="date"
              value={form.scheduledDate}
              onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
          </label>
          <div className="flex items-center gap-4 pt-4">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.isSpecial}
                onChange={(e) => setForm({ ...form, isSpecial: e.target.checked })}
              />
              Spesial
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Aktif
            </label>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {form.id ? 'Perbarui Hadiah' : 'Simpan Hadiah'}
          </button>
          {form.id && (
            <button
              type="button"
              onClick={() => setForm({ ...form, id: '', title: '', description: '' })}
              className="px-3 py-2 rounded-lg border border-[#DCE7EE] text-xs font-medium text-slate-600"
            >
              Batal Edit
            </button>
          )}
        </div>
      </form>

      {/* Calendar Preview */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#0F2740] inline-flex items-center gap-1.5">
          <CalendarDays className="w-4 h-4 text-[#0284C7]" />
          Preview Kalender Hadiah ({rewards.length} item)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[...rewards]
            .sort((a, b) => a.dayNumber - b.dayNumber)
            .map((r) => (
              <div
                key={r.id}
                className={`rounded-xl border p-3.5 space-y-2 ${
                  r.isSpecial ? 'bg-[#FAF6EE] border-red-200' : 'bg-[#EFF7FC]/50 border-[#DCE7EE]'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-[#0369A1]">Hari {r.dayNumber}</span>
                  <div className="flex items-center gap-1">
                    {!r.isActive && <span className="text-[10px] text-slate-400">Nonaktif</span>}
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          id: r.id,
                          dayNumber: r.dayNumber,
                          title: r.title,
                          description: r.description,
                          rewardType: r.rewardType,
                          rewardXp: r.rewardXp,
                          rewardBadgeId: r.rewardBadgeId || '',
                          rewardDecorationId: r.rewardDecorationId || '',
                          collectibleLabel: r.collectibleLabel || '',
                          isSpecial: r.isSpecial,
                          streakRequired: r.streakRequired,
                          scheduledDate: r.scheduledDate || '',
                          isActive: r.isActive,
                        })
                      }
                      className="text-[#0369A1] hover:underline text-[11px]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteReward(r.id)}
                      className="text-[#B91C1C] p-1"
                      aria-label={`Hapus ${r.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs font-semibold text-[#0F2740]">{r.title}</p>
                <p className="text-[11px] font-mono text-slate-600">
                  +{r.rewardXp} XP • {r.rewardType}
                  {r.isSpecial ? ' • Spesial' : ''}
                </p>
              </div>
            ))}
        </div>
      </div>

      {/* Claims Table */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-[#EEF3F7] text-sm font-semibold text-[#0F2740]">
          Riwayat & Pemeriksaan Klaim Anggota ({claims.length})
        </div>
        {claims.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">Belum ada klaim hadiah harian.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#EFF7FC] text-[#0F2740]">
                <tr>
                  <th className="text-left px-4 py-2.5">Tanggal</th>
                  <th className="text-left px-4 py-2.5">Anggota</th>
                  <th className="text-left px-4 py-2.5">Hadiah</th>
                  <th className="text-left px-4 py-2.5">Streak</th>
                  <th className="text-left px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F7]">
                {claims.slice(0, 40).map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2 font-mono">{c.jakartaDate}</td>
                    <td className="px-4 py-2 font-medium text-[#0F2740]">{c.userName}</td>
                    <td className="px-4 py-2">
                      {c.rewardTitle} (+{c.rewardXp} XP)
                    </td>
                    <td className="px-4 py-2">🔥 {c.streakAfterClaim}</td>
                    <td className="px-4 py-2">
                      {c.status === 'claimed' ? (
                        <span className="text-emerald-700 font-semibold">Berhasil</span>
                      ) : (
                        <span className="text-[#B91C1C] font-semibold">
                          Gagal {c.errorNote ? `(${c.errorNote})` : ''}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* =====================================================================
 * 17. ADMIN ACHIEVEMENTS TAB
 * ===================================================================== */
interface AdminAchievementsTabProps {
  achievements: AchievementDefinition[];
  memberAchievements: MemberAchievement[];
  onSaveAchievement: (item: Omit<AchievementDefinition, 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteAchievement: (id: string) => Promise<void>;
  onSeedDefaults: () => Promise<void>;
}

export function AdminAchievementsTab({
  achievements,
  memberAchievements,
  onSaveAchievement,
  onDeleteAchievement,
  onSeedDefaults,
}: AdminAchievementsTabProps) {
  const [form, setForm] = useState({
    id: '',
    code: '',
    title: '',
    description: '',
    category: 'membaca' as AchievementCategory,
    rarity: 'umum' as AchievementRarity,
    ruleType: 'books_completed' as AchievementRuleType,
    targetValue: 1,
    rewardXp: 80,
    iconName: 'trophy' as BadgeIconName,
    isHidden: false,
    isActive: true,
  });
  const [notice, setNotice] = useState<string | null>(null);

  const earnedCountById = useMemo(() => {
    const map = new Map<string, number>();
    memberAchievements.forEach((m) => map.set(m.achievementId, (map.get(m.achievementId) || 0) + 1));
    return map;
  }, [memberAchievements]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const id = form.id || `ach_${Date.now().toString(36)}`;
    const code = (form.code.trim() || form.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')).slice(0, 64);
    await onSaveAchievement({
      id,
      code,
      title: form.title.trim(),
      description: form.description.trim() || 'Pencapaian khusus Tatang Lib.',
      category: form.category,
      rarity: form.rarity,
      ruleType: form.ruleType,
      targetValue: Math.max(1, Number(form.targetValue) || 1),
      rewardXp: Math.max(0, Number(form.rewardXp) || 0),
      iconName: form.iconName,
      isHidden: form.isHidden,
      isActive: form.isActive,
    });
    setNotice(`Achievement "${form.title}" disimpan.`);
    setForm({ ...form, id: '', code: '', title: '', description: '' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#0F2740]">
            Achievement Collection Management
          </h2>
          <p className="text-xs text-slate-500">
            Kelola target pencapaian lintas fitur, kelangkaan, XP hadiah, dan pencapaian tersembunyi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSeedDefaults()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EFF7FC] border border-[#CBE0EE] text-xs font-semibold text-[#0369A1] hover:bg-[#E0F2FE] cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Muat 12 Achievement Default
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1 sm:col-span-2">
            <span className="text-slate-500">Judul Achievement</span>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Kategori</span>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as AchievementCategory })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg bg-white"
            >
              {Object.entries(ACHIEVEMENT_CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 sm:col-span-3">
            <span className="text-slate-500">Deskripsi</span>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Aturan Pemicu</span>
            <select
              value={form.ruleType}
              onChange={(e) => setForm({ ...form, ruleType: e.target.value as AchievementRuleType })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg bg-white"
            >
              {Object.entries(ACHIEVEMENT_RULE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Target</span>
            <input
              type="number"
              min={1}
              value={form.targetValue}
              onChange={(e) => setForm({ ...form, targetValue: Number(e.target.value) })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Hadiah XP</span>
            <input
              type="number"
              min={0}
              value={form.rewardXp}
              onChange={(e) => setForm({ ...form, rewardXp: Number(e.target.value) })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Tingkat Kelangkaan</span>
            <select
              value={form.rarity}
              onChange={(e) => setForm({ ...form, rarity: e.target.value as AchievementRarity })}
              className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg bg-white"
            >
              <option value="umum">Umum</option>
              <option value="langka">Langka</option>
              <option value="epistem">Epik</option>
              <option value="legendaris">Legendaris</option>
            </select>
          </label>
          <div className="flex items-center gap-4 pt-4">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.isHidden}
                onChange={(e) => setForm({ ...form, isHidden: e.target.checked })}
              />
              Rahasia
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Aktif
            </label>
          </div>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0284C7] text-white font-semibold hover:bg-[#0369A1] cursor-pointer"
        >
          <Trophy className="w-3.5 h-3.5" />
          Simpan Achievement
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {achievements.map((a) => (
          <div key={a.id} className="bg-white border border-[#DCE7EE] rounded-xl p-4 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <span className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${ACHIEVEMENT_RARITY_STYLES[a.rarity].badgeCls}`}>
                {ACHIEVEMENT_RARITY_STYLES[a.rarity].label}
              </span>
              <button
                type="button"
                onClick={() => void onDeleteAchievement(a.id)}
                className="text-[#B91C1C]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-sm font-semibold text-[#0F2740]">{a.title}</p>
            <p className="text-slate-600 line-clamp-2">{a.description}</p>
            <p className="font-mono text-[#0369A1]">
              {ACHIEVEMENT_RULE_LABELS[a.ruleType]} ≥ {a.targetValue} • +{a.rewardXp} XP
            </p>
            <p className="text-[11px] text-slate-500">
              Diraih oleh <strong>{earnedCountById.get(a.id) || 0}</strong> anggota
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* =====================================================================
 * 18. ADMIN 3D EXPLORER (DIGITAL TWIN) BUILDER
 * ===================================================================== */
interface Admin3DExplorerTabProps {
  building: LibraryBuilding;
  floors: BuildingFloor[];
  rooms: BuildingRoom[];
  facilities: BuildingFacility[];
  shelves: LibraryBookshelf[];
  shelfLinks: BookshelfBookLink[];
  assets: BuildingAssetItem[];
  books: Book[];
  onSaveBuilding: (b: Omit<LibraryBuilding, 'updatedAt' | 'publishedAt'>) => Promise<void>;
  onPublishBuilding: () => Promise<void>;
  onSaveFloor: (f: BuildingFloor) => Promise<void>;
  onDeleteFloor: (id: string) => Promise<void>;
  onSaveRoom: (r: BuildingRoom) => Promise<void>;
  onDeleteRoom: (id: string) => Promise<void>;
  onSaveShelf: (s: LibraryBookshelf) => Promise<void>;
  onDeleteShelf: (id: string) => Promise<void>;
  onLinkBook: (shelfId: string, bookId: string) => Promise<void>;
  onUnlinkBook: (linkId: string) => Promise<void>;
  onMoveBook: (link: BookshelfBookLink, targetShelfId: string) => Promise<void>;
  onSaveFacility: (f: BuildingFacility) => Promise<void>;
  onDeleteFacility: (id: string) => Promise<void>;
  onSaveAsset: (a: Omit<BuildingAssetItem, 'uploadedBy' | 'createdAt'>) => Promise<void>;
  onDeleteAsset: (id: string) => Promise<void>;
  onUpload3DAssetFile?: (file: File, name: string, assetType: BuildingAssetItem['assetType']) => Promise<void>;
  onSeedDemo: () => Promise<void>;
}

export function Admin3DExplorerTab({
  building,
  floors,
  rooms,
  facilities,
  shelves,
  shelfLinks,
  assets,
  books,
  onSaveBuilding,
  onPublishBuilding,
  onSaveFloor,
  onDeleteFloor,
  onSaveRoom,
  onDeleteRoom,
  onSaveShelf,
  onDeleteShelf,
  onLinkBook,
  onUnlinkBook,
  onMoveBook,
  onSaveFacility,
  onDeleteFacility,
  onSaveAsset,
  onDeleteAsset,
  onUpload3DAssetFile,
  onSeedDemo,
}: Admin3DExplorerTabProps) {
  const [subTab, setSubTab] = useState<'editor' | 'shelves' | 'building' | 'floors' | 'rooms' | 'facilities' | 'assets' | 'preview'>('editor');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [editorFloorId, setEditorFloorId] = useState<string>(floors[0]?.id || '');

  // Enhanced Shelf Content Manager Filters & Search
  const [filterFloorId, setFilterFloorId] = useState<string>('all');
  const [filterRoomId, setFilterRoomId] = useState<string>('all');
  const [activeShelfId, setActiveShelfId] = useState<string>(shelves[0]?.id || '');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [moveTargets, setMoveTargets] = useState<Record<string, string>>({});
  const [uploadingAsset, setUploadingAsset] = useState(false);

  const [bForm, setBForm] = useState({
    name: building.name,
    description: building.description,
    isDemo: building.isDemo,
    footprintWidth: building.footprintWidth,
    footprintDepth: building.footprintDepth,
    floorHeight: building.floorHeight,
    wallColor: building.wallColor,
    accentColor: building.accentColor,
  });

  const [floorForm, setFloorForm] = useState({
    name: '',
    description: '',
    order: floors.length,
    elevationY: floors.length * 5.2,
    width: 24,
    depth: 16,
    floorColor: '#F3EBDC',
  });

  const [roomForm, setRoomForm] = useState({
    floorId: floors[0]?.id || '',
    name: '',
    description: '',
    category: 'ruang_baca' as BuildingRoomCategory,
    x: 0,
    z: 0,
    width: 6,
    depth: 5,
    color: '#E0F2FE',
    facilities: '',
  });

  const [shelfForm, setShelfForm] = useState({
    floorId: floors[0]?.id || '',
    roomId: rooms[0]?.id || '',
    code: '',
    name: '',
    callNumberRange: '',
    x: 0,
    z: 0,
    color: '#A17449',
  });
  const [linkDraft, setLinkDraft] = useState<{ shelfId: string; bookId: string }>({
    shelfId: shelves[0]?.id || '',
    bookId: books[0]?.id || '',
  });

  const [facForm, setFacForm] = useState({
    floorId: floors[0]?.id || '',
    name: '',
    description: '',
    iconKey: 'info',
    x: 0,
    z: 0,
  });

  const [assetForm, setAssetForm] = useState({
    name: '',
    assetType: 'decoration' as BuildingAssetItem['assetType'],
    fileUrl: '',
    fileName: '',
    mimeType: 'image/png',
  });

  const emptyShelves = useMemo(
    () => shelves.filter((s) => !shelfLinks.some((l) => l.shelfId === s.id)),
    [shelves, shelfLinks]
  );

  const bookById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  const handleQuickAdd = async (kind: EditorObjectKind) => {
    const flId = editorFloorId || floors[0]?.id || '';
    if (!flId) {
      setErrorMsg('Tambahkan minimal satu lantai terlebih dahulu.');
      return;
    }
    const rmOnFloor = rooms.find((r) => r.floorId === flId) || rooms[0];
    if (kind === 'room') {
      await onSaveRoom({
        id: `rm_${Date.now().toString(36)}`,
        buildingId: building.id,
        floorId: flId,
        name: `Ruangan Baru ${rooms.length + 1}`,
        description: 'Ruangan perpustakaan baru.',
        category: 'ruang_baca',
        x: 0,
        z: 0,
        width: 6,
        depth: 5,
        color: '#E0F2FE',
        facilities: [],
        isVisible: true,
      });
      setNotice('Ruangan baru ditambahkan ke area kerja 3D.');
    } else if (kind === 'shelf') {
      if (!rmOnFloor) {
        setErrorMsg('Tambahkan ruangan pada lantai ini sebelum menambahkan rak.');
        return;
      }
      const nextNum = shelves.length + 1;
      await onSaveShelf({
        id: `shf_${Date.now().toString(36)}`,
        buildingId: building.id,
        floorId: flId,
        roomId: rmOnFloor.id,
        code: `R${nextNum}`,
        shelfNumber: String(nextNum).padStart(2, '0'),
        name: `Rak Koleksi ${nextNum}`,
        capacity: 24,
        x: 0,
        z: 0,
        rotationY: 0,
        width: 3.2,
        depth: 0.9,
        height: 2.5,
        color: '#A17449',
        isVisible: true,
      });
      setNotice('Rak baru ditambahkan ke area kerja 3D.');
    } else {
      await onSaveFacility({
        id: `fac_${Date.now().toString(36)}`,
        buildingId: building.id,
        floorId: flId,
        roomId: rmOnFloor?.id,
        name: `Meja Baca ${facilities.length + 1}`,
        description: 'Fasilitas ruang baca.',
        iconKey: 'desk',
        facilityType: 'meja',
        x: 2,
        z: 2,
        rotationY: 0,
        scale: 1,
        color: '#0369A1',
        isActive: true,
      });
      setNotice('Fasilitas baru ditambahkan ke area kerja 3D.');
    }
  };

  const floorById = useMemo(() => new Map(floors.map((f) => [f.id, f])), [floors]);
  const roomById = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);
  const filteredShelvesForMgr = useMemo(
    () =>
      shelves.filter((s) => {
        if (filterFloorId !== 'all' && s.floorId !== filterFloorId) return false;
        if (filterRoomId !== 'all' && s.roomId !== filterRoomId) return false;
        return true;
      }),
    [shelves, filterFloorId, filterRoomId]
  );
  const selectedMgrShelf = useMemo(
    () =>
      filteredShelvesForMgr.find((s) => s.id === activeShelfId) ||
      filteredShelvesForMgr[0] ||
      shelves[0] ||
      null,
    [filteredShelvesForMgr, activeShelfId, shelves]
  );
  const filteredCatalogBooks = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return books;
    return books.filter((b) =>
      [b.title, b.author, b.isbn, b.classification, b.callNumber, b.category]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [books, catalogSearch]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#0F2740] inline-flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#0284C7]" />
            3D Digital Twin &amp; Editor Layout
          </h2>
          <p className="text-xs text-slate-500">
            Status: <strong>{building.status === 'published' ? 'Dipublikasikan' : 'Draf'}</strong> •{' '}
            {building.isDemo ? 'Mode DEMO' : 'Data Gedung Nyata'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void onSeedDemo()}
            className="px-3 py-1.5 rounded-lg bg-[#FAF6EE] border border-[#E6DEC8] text-xs font-semibold text-[#0F2740] hover:bg-[#F3ECDE] cursor-pointer"
          >
            Muat Denah DEMO
          </button>
          <button
            type="button"
            onClick={() => setConfirmPublishOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1] cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Publikasikan 3D
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {/* Sub Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#DCE7EE] pb-3">
        {[
          { id: 'editor' as const, label: 'Editor Layout 3D', icon: Compass },
          { id: 'shelves' as const, label: `Isi Rak & Buku (${shelves.length})`, icon: Link2 },
          { id: 'building' as const, label: 'Gedung', icon: Building2 },
          { id: 'floors' as const, label: `Lantai (${floors.length})`, icon: Layers },
          { id: 'rooms' as const, label: `Ruangan (${rooms.length})`, icon: Building2 },
          { id: 'facilities' as const, label: `Fasilitas (${facilities.length})`, icon: Gift },
          { id: 'assets' as const, label: `Aset 3D (${assets.length})`, icon: Sparkles },
          { id: 'preview' as const, label: 'Preview Pemustaka', icon: Eye },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSubTab(t.id);
                setErrorMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                subTab === t.id
                  ? 'bg-[#0284C7] text-white'
                  : 'bg-white border border-[#DCE7EE] text-[#0F2740] hover:bg-[#EFF7FC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {subTab === 'editor' && (
        <Library3DEditorCanvas
          building={building}
          floors={floors}
          rooms={rooms}
          shelves={shelves}
          facilities={facilities}
          shelfLinks={shelfLinks}
          activeFloorId={editorFloorId || floors[0]?.id || ''}
          onChangeFloor={setEditorFloorId}
          onSaveRoom={onSaveRoom}
          onDeleteRoom={onDeleteRoom}
          onSaveShelf={onSaveShelf}
          onDeleteShelf={onDeleteShelf}
          onSaveFacility={onSaveFacility}
          onDeleteFacility={onDeleteFacility}
          onQuickAdd={handleQuickAdd}
        />
      )}

      {subTab === 'building' && (
        <div className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-slate-500">Nama Gedung</span>
              <input
                type="text"
                value={bForm.name}
                onChange={(e) => setBForm({ ...bForm, name: e.target.value })}
                className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
              />
            </label>
            <label className="flex items-center gap-2 pt-5">
              <input
                type="checkbox"
                checked={bForm.isDemo}
                onChange={(e) => setBForm({ ...bForm, isDemo: e.target.checked })}
              />
              Tandai sebagai Mode DEMO (contoh denah)
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-slate-500">Deskripsi</span>
              <textarea
                rows={2}
                value={bForm.description}
                onChange={(e) => setBForm({ ...bForm, description: e.target.value })}
                className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Lebar Tapak (m)</span>
              <input
                type="number"
                value={bForm.footprintWidth}
                onChange={(e) => setBForm({ ...bForm, footprintWidth: Number(e.target.value) })}
                className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Panjang Tapak (m)</span>
              <input
                type="number"
                value={bForm.footprintDepth}
                onChange={(e) => setBForm({ ...bForm, footprintDepth: Number(e.target.value) })}
                className="w-full px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Warna Dinding</span>
              <input
                type="color"
                value={bForm.wallColor}
                onChange={(e) => setBForm({ ...bForm, wallColor: e.target.value })}
                className="w-20 h-8 border border-[#DCE7EE] rounded"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Warna Aksen</span>
              <input
                type="color"
                value={bForm.accentColor}
                onChange={(e) => setBForm({ ...bForm, accentColor: e.target.value })}
                className="w-20 h-8 border border-[#DCE7EE] rounded"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={async () => {
              await onSaveBuilding({
                ...building,
                ...bForm,
                status: 'draft',
              });
              setNotice('Draf data gedung disimpan. Klik Publikasikan 3D untuk menayangkan ke anggota.');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0284C7] text-white font-semibold hover:bg-[#0369A1] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan Draf Gedung
          </button>
        </div>
      )}

      {subTab === 'floors' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#DCE7EE] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <input
              placeholder="Nama lantai"
              value={floorForm.name}
              onChange={(e) => setFloorForm({ ...floorForm, name: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg sm:col-span-2"
            />
            <input
              type="number"
              placeholder="Urutan"
              value={floorForm.order}
              onChange={(e) => setFloorForm({ ...floorForm, order: Number(e.target.value) })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <input
              type="number"
              step="0.5"
              placeholder="Elevasi Y"
              value={floorForm.elevationY}
              onChange={(e) => setFloorForm({ ...floorForm, elevationY: Number(e.target.value) })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <input
              placeholder="Deskripsi"
              value={floorForm.description}
              onChange={(e) => setFloorForm({ ...floorForm, description: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg sm:col-span-3"
            />
            <button
              type="button"
              onClick={async () => {
                if (!floorForm.name.trim()) return;
                await onSaveFloor({
                  id: `flr_${Date.now().toString(36)}`,
                  buildingId: building.id,
                  ...floorForm,
                  isVisible: true,
                });
                setFloorForm({ ...floorForm, name: '', description: '' });
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0284C7] text-white font-semibold"
            >
              + Tambah Lantai
            </button>
          </div>
          <div className="space-y-2">
            {[...floors].sort((a, b) => a.order - b.order).map((fl) => {
              const hasRel = rooms.some((r) => r.floorId === fl.id) || shelves.some((s) => s.floorId === fl.id);
              return (
                <div key={fl.id} className="bg-white border border-[#DCE7EE] rounded-xl p-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-[#0F2740]">{fl.name}</p>
                    <p className="text-slate-500">Urutan {fl.order} • Elevasi {fl.elevationY}m</p>
                  </div>
                  <button
                    type="button"
                    disabled={hasRel}
                    onClick={() => void onDeleteFloor(fl.id)}
                    title={hasRel ? 'Lantai masih memiliki ruangan/rak aktif' : 'Hapus lantai'}
                    className={`p-1.5 rounded ${hasRel ? 'text-slate-300 cursor-not-allowed' : 'text-[#B91C1C] hover:bg-red-50'}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'rooms' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#DCE7EE] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <select
              value={roomForm.floorId}
              onChange={(e) => setRoomForm({ ...roomForm, floorId: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg bg-white"
            >
              {floors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <input
              placeholder="Nama ruangan"
              value={roomForm.name}
              onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <select
              value={roomForm.category}
              onChange={(e) => setRoomForm({ ...roomForm, category: e.target.value as BuildingRoomCategory })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg bg-white"
            >
              {Object.entries(ROOM_CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <input
              placeholder="Fasilitas (pisahkan koma)"
              value={roomForm.facilities}
              onChange={(e) => setRoomForm({ ...roomForm, facilities: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <input
              type="number"
              placeholder="X"
              value={roomForm.x}
              onChange={(e) => setRoomForm({ ...roomForm, x: Number(e.target.value) })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <input
              type="number"
              placeholder="Z"
              value={roomForm.z}
              onChange={(e) => setRoomForm({ ...roomForm, z: Number(e.target.value) })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <input
              type="number"
              placeholder="Lebar"
              value={roomForm.width}
              onChange={(e) => setRoomForm({ ...roomForm, width: Number(e.target.value) })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <button
              type="button"
              onClick={async () => {
                if (!roomForm.name.trim() || !roomForm.floorId) return;
                await onSaveRoom({
                  id: `rm_${Date.now().toString(36)}`,
                  buildingId: building.id,
                  floorId: roomForm.floorId,
                  name: roomForm.name.trim(),
                  description: roomForm.description || 'Ruangan perpustakaan Tatang Lib.',
                  category: roomForm.category,
                  x: roomForm.x,
                  z: roomForm.z,
                  width: Math.max(2, roomForm.width),
                  depth: Math.max(2, roomForm.depth),
                  color: roomForm.color,
                  facilities: roomForm.facilities.split(',').map((s) => s.trim()).filter(Boolean),
                  isVisible: true,
                });
                setRoomForm({ ...roomForm, name: '', facilities: '' });
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0284C7] text-white font-semibold"
            >
              + Tambah Ruangan
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {rooms.map((rm) => (
              <div key={rm.id} className="bg-white border border-[#DCE7EE] rounded-xl p-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-[#0F2740]">{rm.name}</p>
                  <p className="text-slate-500">
                    {ROOM_CATEGORY_LABELS[rm.category]} • ({rm.x}, {rm.z})
                  </p>
                </div>
                <button type="button" onClick={() => void onDeleteRoom(rm.id)} className="text-[#B91C1C] p-1">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'shelves' && (
        <div className="space-y-4">
          {emptyShelves.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{emptyShelves.length} rak belum terhubung dengan buku katalog mana pun.</span>
            </div>
          )}

          {/* Filter by Floor -> Room -> Shelf + Search Catalog */}
          <div className="bg-[#EFF7FC] border border-[#CBE0EE] rounded-2xl p-4 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-[#0369A1]">Filter Lantai</span>
                <select
                  value={filterFloorId}
                  onChange={(e) => {
                    setFilterFloorId(e.target.value);
                    setFilterRoomId('all');
                  }}
                  className="w-full px-3 py-1.5 border border-[#CBE0EE] rounded-lg bg-white"
                >
                  <option value="all">Semua Lantai</option>
                  {floors.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#0369A1]">Filter Ruangan / Area</span>
                <select
                  value={filterRoomId}
                  onChange={(e) => setFilterRoomId(e.target.value)}
                  className="w-full px-3 py-1.5 border border-[#CBE0EE] rounded-lg bg-white"
                >
                  <option value="all">Semua Ruangan</option>
                  {rooms
                    .filter((r) => filterFloorId === 'all' || r.floorId === filterFloorId)
                    .map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#0369A1]">Pilih Rak Target</span>
                <select
                  value={selectedMgrShelf?.id || ''}
                  onChange={(e) => setActiveShelfId(e.target.value)}
                  className="w-full px-3 py-1.5 border border-[#CBE0EE] rounded-lg bg-white"
                >
                  {filteredShelvesForMgr.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code}{s.shelfNumber ? `-${s.shelfNumber}` : ''} — {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#0369A1]">Cari Buku Katalog</span>
                <input
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Judul, penulis, ISBN, klasifikasi..."
                  className="w-full px-3 py-1.5 border border-[#CBE0EE] rounded-lg bg-white"
                />
              </label>
            </div>

            {selectedMgrShelf && (() => {
              const currentLinks = shelfLinks.filter((l) => l.shelfId === selectedMgrShelf.id);
              const capacity = selectedMgrShelf.capacity || 24;
              const isFull = currentLinks.length >= capacity;
              const fl = floorById.get(selectedMgrShelf.floorId);
              const rm = roomById.get(selectedMgrShelf.roomId);
              return (
                <div className="bg-white border border-[#CBE0EE] rounded-xl p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#0F2740]">
                        Rak <span className="font-mono text-[#0369A1]">{selectedMgrShelf.code}</span>
                        {selectedMgrShelf.shelfNumber ? ` (No. ${selectedMgrShelf.shelfNumber})` : ''} — {selectedMgrShelf.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Lokasi: {fl?.name || '-'} → {rm?.name || '-'}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full font-mono font-semibold text-[11px] ${isFull ? 'bg-red-50 text-[#B91C1C]' : 'bg-[#EFF7FC] text-[#0369A1]'}`}>
                      Terisi {currentLinks.length} / {capacity} buku
                    </span>
                  </div>

                  {/* Quick Add Filtered Catalog Book */}
                  <div className="max-h-40 overflow-y-auto border border-[#DCE7EE] rounded-lg divide-y divide-[#EFF7FC]">
                    {filteredCatalogBooks.slice(0, 20).map((b) => {
                      const alreadyHere = currentLinks.some((l) => l.bookId === b.id);
                      const otherLink = shelfLinks.find((l) => l.bookId === b.id && l.shelfId !== selectedMgrShelf.id);
                      const otherShelf = otherLink ? shelves.find((s) => s.id === otherLink.shelfId) : null;
                      return (
                        <div key={b.id} className="px-3 py-2 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-medium text-[#0F2740] truncate">{b.title}</p>
                            <p className="text-[10px] text-slate-500 truncate">
                              {b.author} {b.isbn ? `• ISBN ${b.isbn}` : ''} {b.classification ? `• DDC ${b.classification}` : ''}
                              {otherShelf ? ` • Di Rak ${otherShelf.code}` : ''}
                            </p>
                          </div>
                          {alreadyHere ? (
                            <span className="text-[10px] font-semibold text-emerald-700 shrink-0">Sudah di rak</span>
                          ) : (
                            <button
                              type="button"
                              disabled={isFull}
                              onClick={() => {
                                if (otherLink) {
                                  void onMoveBook(otherLink, selectedMgrShelf.id);
                                  setNotice(`Buku "${b.title}" dipindahkan ke Rak ${selectedMgrShelf.code}.`);
                                } else {
                                  void onLinkBook(selectedMgrShelf.id, b.id);
                                  setNotice(`Buku "${b.title}" ditempatkan pada Rak ${selectedMgrShelf.code}.`);
                                }
                              }}
                              className="px-2.5 py-1 rounded bg-[#0284C7] text-white text-[11px] font-semibold disabled:opacity-40 shrink-0 cursor-pointer"
                            >
                              {otherLink ? 'Pindahkan ke Sini' : '+ Tempatkan'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {filteredCatalogBooks.length === 0 && (
                      <p className="p-3 text-slate-500 text-center">Tidak ada buku katalog yang cocok dengan pencarian.</p>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Add New Shelf */}
          <div className="bg-white border border-[#DCE7EE] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <input
              placeholder="Kode Rak (mis. A1)"
              value={shelfForm.code}
              onChange={(e) => setShelfForm({ ...shelfForm, code: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <input
              placeholder="Nama Rak"
              value={shelfForm.name}
              onChange={(e) => setShelfForm({ ...shelfForm, name: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <select
              value={shelfForm.roomId}
              onChange={(e) => {
                const rm = rooms.find((r) => r.id === e.target.value);
                setShelfForm({ ...shelfForm, roomId: e.target.value, floorId: rm?.floorId || shelfForm.floorId });
              }}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg bg-white"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            <input
              placeholder="No. Panggil (opsional)"
              value={shelfForm.callNumberRange}
              onChange={(e) => setShelfForm({ ...shelfForm, callNumberRange: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <input
              type="number"
              placeholder="X"
              value={shelfForm.x}
              onChange={(e) => setShelfForm({ ...shelfForm, x: Number(e.target.value) })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <input
              type="number"
              placeholder="Z"
              value={shelfForm.z}
              onChange={(e) => setShelfForm({ ...shelfForm, z: Number(e.target.value) })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <button
              type="button"
              onClick={async () => {
                if (!shelfForm.code.trim() || !shelfForm.roomId) return;
                await onSaveShelf({
                  id: `shf_${Date.now().toString(36)}`,
                  buildingId: building.id,
                  floorId: shelfForm.floorId || floors[0]?.id || '',
                  roomId: shelfForm.roomId,
                  code: shelfForm.code.trim().toUpperCase(),
                  shelfNumber: String(shelves.length + 1).padStart(2, '0'),
                  name: shelfForm.name.trim() || `Rak ${shelfForm.code}`,
                  callNumberRange: shelfForm.callNumberRange.trim() || undefined,
                  capacity: 24,
                  x: shelfForm.x,
                  z: shelfForm.z,
                  rotationY: 0,
                  width: 3.2,
                  depth: 0.9,
                  height: 2.5,
                  color: shelfForm.color,
                  isVisible: true,
                });
                setShelfForm({ ...shelfForm, code: '', name: '' });
              }}
              className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-[#0284C7] text-white font-semibold"
            >
              + Tambah Rak Baru
            </button>
          </div>

          {/* Shelf List with Move & Remove */}
          <div className="space-y-2.5">
            {filteredShelvesForMgr.map((s) => {
              const links = shelfLinks.filter((l) => l.shelfId === s.id);
              const fl = floorById.get(s.floorId);
              const rm = roomById.get(s.roomId);
              const cap = s.capacity || 24;
              return (
                <div key={s.id} className="bg-white border border-[#DCE7EE] rounded-xl p-3.5 text-xs space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-[#0369A1]">{s.code}</span>
                      {s.shelfNumber ? <span className="font-mono text-slate-500"> #{s.shelfNumber}</span> : null}{' '}
                      <strong className="text-[#0F2740]">{s.name}</strong>
                      <span className="text-slate-500 ml-2">
                        ({fl?.name || '-'} → {rm?.name || '-'} • {links.length}/{cap} buku)
                      </span>
                    </div>
                    <button type="button" onClick={() => void onDeleteShelf(s.id)} className="text-[#B91C1C]">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {links.length > 0 && (
                    <div className="space-y-1.5">
                      {links.map((lk) => {
                        const targetId = moveTargets[lk.id] || '';
                        return (
                          <div
                            key={lk.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#FAF6EE] border border-[#E6DEC8]"
                          >
                            <span className="font-medium text-[#0F2740] truncate">
                              {bookById.get(lk.bookId)?.title || lk.bookId}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <select
                                value={targetId}
                                onChange={(e) => setMoveTargets((prev) => ({ ...prev, [lk.id]: e.target.value }))}
                                className="px-2 py-1 border border-[#CBE0EE] rounded bg-white text-[11px]"
                              >
                                <option value="">Pindahkan ke...</option>
                                {shelves
                                  .filter((other) => other.id !== s.id)
                                  .map((other) => (
                                    <option key={other.id} value={other.id}>
                                      {other.code} — {other.name}
                                    </option>
                                  ))}
                              </select>
                              <button
                                type="button"
                                disabled={!targetId}
                                onClick={() => {
                                  void onMoveBook(lk, targetId);
                                  setMoveTargets((prev) => ({ ...prev, [lk.id]: '' }));
                                  setNotice('Penempatan buku berhasil dipindahkan.');
                                }}
                                className="px-2 py-1 rounded bg-[#0284C7] text-white text-[10px] font-semibold disabled:opacity-40 cursor-pointer"
                              >
                                Pindah
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  void onUnlinkBook(lk.id);
                                  setNotice('Buku dilepas dari rak (tetap tersimpan di katalog).');
                                }}
                                className="px-2 py-1 rounded bg-red-50 text-[#B91C1C] border border-red-200 text-[10px] font-semibold cursor-pointer"
                              >
                                Lepas
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'facilities' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-[#DCE7EE] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={facForm.floorId}
              onChange={(e) => setFacForm({ ...facForm, floorId: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg bg-white"
            >
              {floors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <input
              placeholder="Nama fasilitas"
              value={facForm.name}
              onChange={(e) => setFacForm({ ...facForm, name: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <input
              placeholder="Deskripsi"
              value={facForm.description}
              onChange={(e) => setFacForm({ ...facForm, description: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <button
              type="button"
              onClick={async () => {
                if (!facForm.name.trim()) return;
                await onSaveFacility({
                  id: `fac_${Date.now().toString(36)}`,
                  buildingId: building.id,
                  ...facForm,
                  isActive: true,
                });
                setFacForm({ ...facForm, name: '', description: '' });
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0284C7] text-white font-semibold"
            >
              + Tambah Fasilitas
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {facilities.map((fac) => (
              <div key={fac.id} className="bg-white border border-[#DCE7EE] rounded-xl p-3 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-[#0F2740]">{fac.name}</p>
                  <p className="text-slate-500">{fac.description}</p>
                </div>
                <button type="button" onClick={() => void onDeleteFacility(fac.id)} className="text-[#B91C1C]">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'assets' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-[#DCE7EE] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              placeholder="Nama aset 3D / gambar"
              value={assetForm.name}
              onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <select
              value={assetForm.assetType}
              onChange={(e) => setAssetForm({ ...assetForm, assetType: e.target.value as BuildingAssetItem['assetType'] })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg bg-white"
            >
              <option value="building">Model Gedung</option>
              <option value="room">Model Ruangan</option>
              <option value="shelf">Model Rak</option>
              <option value="decoration">Dekorasi</option>
              <option value="texture">Tekstur</option>
            </select>
            <input
              placeholder="URL Aset (https://...)"
              value={assetForm.fileUrl}
              onChange={(e) => setAssetForm({ ...assetForm, fileUrl: e.target.value })}
              className="px-3 py-1.5 border border-[#DCE7EE] rounded-lg"
            />
            <button
              type="button"
              onClick={async () => {
                if (!assetForm.name.trim() || !/^https?:\/\//i.test(assetForm.fileUrl.trim())) return;
                await onSaveAsset({
                  id: `ast_${Date.now().toString(36)}`,
                  buildingId: building.id,
                  name: assetForm.name.trim(),
                  assetType: assetForm.assetType,
                  fileUrl: assetForm.fileUrl.trim(),
                  fileName: assetForm.fileName || assetForm.name.trim(),
                  mimeType: assetForm.mimeType,
                });
                setAssetForm({ ...assetForm, name: '', fileUrl: '' });
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0284C7] text-white font-semibold"
            >
              + Daftarkan Aset
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {assets.map((a) => (
              <div key={a.id} className="bg-white border border-[#DCE7EE] rounded-xl p-3 flex items-center justify-between">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F2740] truncate">{a.name}</p>
                  <p className="text-slate-500 font-mono truncate">{a.assetType} • {a.fileUrl}</p>
                </div>
                <button type="button" onClick={() => void onDeleteAsset(a.id)} className="text-[#B91C1C] shrink-0">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'preview' && (
        <LibraryExplorer3DView
          building={building}
          floors={floors}
          rooms={rooms}
          facilities={facilities}
          shelves={shelves}
          shelfLinks={shelfLinks}
          books={books}
          onOpenBook={() => {}}
          onExplored={() => {}}
          previewMode
        />
      )}

      {/* Confirmation Modal before Publishing 3D Layout */}
      {confirmPublishOpen && (
        <div className="fixed inset-0 z-50 bg-[#0F2740]/50 backdrop-blur-[2px] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#CBE0EE] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl text-sm">
            <h3 className="text-base font-semibold text-[#0F2740]">Publikasikan Layout 3D?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Perubahan ruangan, posisi rak, fasilitas, dan penempatan buku saat ini akan langsung ditampilkan pada halaman Tatang Lib 3D Explorer untuk seluruh pemustaka. Data katalog buku tetap aman dan tidak berubah.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmPublishOpen(false)}
                className="px-4 py-2 text-xs font-medium text-[#0F2740] border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmPublishOpen(false);
                  await onPublishBuilding();
                  setNotice('Perubahan struktur gedung 3D berhasil dipublikasikan!');
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] rounded-lg hover:bg-[#0369A1]"
              >
                Ya, Publikasikan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unused quick ref helper kept silent */}
      {linkDraft && uploadingAsset && null}
    </div>
  );
}
