import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Lock,
  PenTool,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import type {
  AchievementCategory,
  AchievementDefinition,
  BadgeIconName,
  MemberAchievement,
} from '../types';
import {
  ACHIEVEMENT_CATEGORY_LABELS,
  ACHIEVEMENT_RARITY_STYLES,
  ACHIEVEMENT_RULE_LABELS,
  computeAchievementProgress,
  type AchievementProgressCtx,
} from '../utils/phaseFour';
import { formatTanggalId } from '../utils/formatters';

interface AchievementCollectionViewProps {
  isSignedIn: boolean;
  achievements: AchievementDefinition[];
  earned: MemberAchievement[];
  progressCtx: AchievementProgressCtx;
  onClaimAchievement: (def: AchievementDefinition) => Promise<void>;
  onSignIn: () => void;
}

const ICONS: Record<BadgeIconName, typeof Trophy> = {
  book: BookOpen,
  award: Award,
  trophy: Trophy,
  flame: Flame,
  compass: Compass,
  star: Star,
  sparkles: Sparkles,
  shield: Shield,
  crown: Crown,
  pen: PenTool,
};

export function AchievementCollectionView({
  isSignedIn,
  achievements,
  earned,
  progressCtx,
  onClaimAchievement,
  onSignIn,
}: AchievementCollectionViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | AchievementCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'earned' | 'ready' | 'locked'>('all');
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const earnedMap = useMemo(() => new Map(earned.map((e) => [e.achievementId, e])), [earned]);

  const enriched = useMemo(() => {
    return achievements
      .filter((a) => a.isActive)
      .map((def) => {
        const record = earnedMap.get(def.id) || null;
        const current = computeAchievementProgress(def, progressCtx);
        const pct = Math.min(100, Math.round((current / Math.max(1, def.targetValue)) * 100));
        const status: 'earned' | 'ready' | 'locked' = record
          ? 'earned'
          : current >= def.targetValue
            ? 'ready'
            : 'locked';
        return { def, record, current, pct, status };
      });
  }, [achievements, earnedMap, progressCtx]);

  const stats = useMemo(() => {
    const total = enriched.length;
    const done = enriched.filter((e) => e.status === 'earned').length;
    const ready = enriched.filter((e) => e.status === 'ready').length;
    const xpFromAch = earned.reduce((s, e) => s + (e.rewardXp || 0), 0);
    return { total, done, ready, xpFromAch, pct: total ? Math.round((done / total) * 100) : 0 };
  }, [enriched, earned]);

  const filtered = useMemo(() => {
    return enriched.filter((item) => {
      if (categoryFilter !== 'all' && item.def.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      return true;
    });
  }, [enriched, categoryFilter, statusFilter]);

  const handleClaim = async (def: AchievementDefinition) => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setClaimingId(def.id);
    setNotice(null);
    try {
      await onClaimAchievement(def);
      setNotice(`Achievement "${def.title}" berhasil diklaim (+${def.rewardXp} XP)!`);
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header Summary */}
      <div className="rounded-2xl bg-gradient-to-br from-[#EFF7FC] via-white to-[#FAF6EE] border border-[#CBE0EE] p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-[#0369A1]">
              <Trophy className="w-3.5 h-3.5 text-[#B91C1C]" />
              Achievement Collection
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F2740]">
              Koleksi Pencapaian Lintas Fitur
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Setiap aktivitas membaca, kuis literasi, quest, challenge, streak hadiah harian,
              dekorasi ruang baca, dan eksplorasi 3D otomatis menghitung progres pencapaian Anda.
            </p>
            <div className="pt-2 max-w-md space-y-1">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Progres Koleksi</span>
                <span className="font-mono text-[#0369A1]">{stats.pct}%</span>
              </div>
              <div className="h-2.5 bg-white border border-[#CBE0EE] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] transition-all"
                  style={{ width: `${stats.pct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="bg-white border border-[#DCE7EE] rounded-xl px-4 py-3 text-center">
              <p className="text-xl font-bold text-[#0F2740] tabular-nums">
                {stats.done}/{stats.total}
              </p>
              <p className="text-[11px] text-slate-500">Terbuka</p>
            </div>
            <div className="bg-white border border-[#DCE7EE] rounded-xl px-4 py-3 text-center">
              <p className="text-xl font-bold text-[#B91C1C] tabular-nums">{stats.ready}</p>
              <p className="text-[11px] text-slate-500">Siap Klaim</p>
            </div>
            <div className="bg-white border border-[#DCE7EE] rounded-xl px-4 py-3 text-center">
              <p className="text-xl font-bold text-[#0369A1] tabular-nums">{stats.xpFromAch}</p>
              <p className="text-[11px] text-slate-500">XP Didapat</p>
            </div>
          </div>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'membaca', 'kuis', 'quest', 'challenge', 'reward', 'eksplorasi', 'komunitas', 'spesial'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#0284C7] text-white'
                    : 'bg-white border border-[#DCE7EE] text-slate-600 hover:bg-[#EFF7FC]'
                }`}
              >
                {cat === 'all' ? 'Semua' : ACHIEVEMENT_CATEGORY_LABELS[cat]}
              </button>
            )
          )}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'earned' | 'ready' | 'locked')}
          className="px-3 py-1.5 text-xs font-medium bg-white border border-[#DCE7EE] rounded-lg text-[#0F2740]"
          aria-label="Filter status achievement"
        >
          <option value="all">Semua Status</option>
          <option value="ready">Siap Diklaim ({stats.ready})</option>
          <option value="earned">Sudah Terbuka ({stats.done})</option>
          <option value="locked">Belum Terbuka</option>
        </select>
      </div>

      {/* Achievement Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#DCE7EE] rounded-2xl p-10 text-center text-sm text-slate-500">
          Tidak ada achievement pada filter yang dipilih.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(({ def, record, current, pct, status }) => {
            const Icon = ICONS[def.iconName] || Trophy;
            const rarity = ACHIEVEMENT_RARITY_STYLES[def.rarity];
            const maskHidden = def.isHidden && status === 'locked';

            return (
              <article
                key={def.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all bg-white ${
                  status === 'earned'
                    ? 'border-emerald-200 shadow-xs'
                    : status === 'ready'
                      ? 'border-[#0284C7] ring-2 ring-[#0284C7]/15 shadow-sm'
                      : rarity.borderCls
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center border shrink-0 ${
                        status === 'earned'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : status === 'ready'
                            ? 'bg-[#EFF7FC] border-[#0284C7] text-[#0284C7]'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      {maskHidden ? <Lock className="w-5 h-5" /> : <Icon className="w-6 h-6" />}
                    </div>

                    <div className="flex flex-wrap justify-end gap-1.5">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${rarity.badgeCls}`}
                      >
                        {rarity.label}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-[#FAF6EE] text-slate-600 border border-[#E6DEC8]">
                        {ACHIEVEMENT_CATEGORY_LABELS[def.category]}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-[#0F2740]">
                      {maskHidden ? 'Pencapaian Rahasia' : def.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {maskHidden
                        ? 'Terus jelajahi dan aktif membaca di Tatang Lib untuk membuka pencapaian rahasia ini.'
                        : def.description}
                    </p>
                  </div>

                  {!maskHidden && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{ACHIEVEMENT_RULE_LABELS[def.ruleType]}</span>
                        <span className="font-mono text-[#0F2740]">
                          {Math.min(current, def.targetValue)}/{def.targetValue}
                        </span>
                      </div>
                      <div className="h-2 bg-[#EFF7FC] rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            status === 'earned'
                              ? 'bg-emerald-500'
                              : status === 'ready'
                                ? 'bg-[#0284C7]'
                                : 'bg-sky-300'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#EEF3F7]">
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#0369A1]">
                    <Zap className="w-3.5 h-3.5" />+{def.rewardXp} XP
                  </span>

                  {status === 'earned' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      {record?.earnedAt ? formatTanggalId(record.earnedAt) : 'Terbuka'}
                    </span>
                  ) : status === 'ready' ? (
                    <button
                      type="button"
                      disabled={claimingId === def.id}
                      onClick={() => void handleClaim(def)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1] transition-colors cursor-pointer"
                    >
                      {claimingId === def.id ? 'Mengklaim...' : 'Klaim'}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <Lock className="w-3.5 h-3.5" />
                      Terkunci
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
