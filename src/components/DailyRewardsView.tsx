import { useEffect, useMemo, useState } from 'react';
import {
  Armchair,
  Award,
  CalendarDays,
  CheckCircle2,
  Clock,
  Flame,
  Gift,
  History,
  Lock,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import type {
  BadgeDefinition,
  DailyRewardDefinition,
  DailyRewardSettings,
  DailyRewardType,
  MemberRewardStreak,
  RewardClaimRecord,
  RoomDecorationItem,
} from '../types';
import {
  computeNextStreak,
  formatCountdown,
  getJakartaDateParts,
  hasClaimedOnDate,
  resolveRewardForDay,
} from '../utils/phaseFour';
import { formatTanggalId } from '../utils/formatters';

interface DailyRewardsViewProps {
  isSignedIn: boolean;
  isSuspended: boolean;
  settings: DailyRewardSettings;
  rewards: DailyRewardDefinition[];
  claims: RewardClaimRecord[];
  streak: MemberRewardStreak | null;
  badges: BadgeDefinition[];
  decorations: RoomDecorationItem[];
  onClaimReward: (reward: DailyRewardDefinition, dayNumber: number, jakartaDate: string) => Promise<void>;
  onSignIn: () => void;
}

const TYPE_META: Record<DailyRewardType, { label: string; icon: typeof Zap; color: string }> = {
  xp: { label: 'XP', icon: Zap, color: 'text-[#0369A1]' },
  badge: { label: 'Badge', icon: Shield, color: 'text-amber-700' },
  decoration: { label: 'Dekorasi Room', icon: Armchair, color: 'text-emerald-700' },
  collectible: { label: 'Koleksi Khusus', icon: Star, color: 'text-[#0284C7]' },
  special: { label: 'Hadiah Spesial', icon: Gift, color: 'text-[#B91C1C]' },
};

export function DailyRewardsView({
  isSignedIn,
  isSuspended,
  settings,
  rewards,
  claims,
  streak,
  badges,
  decorations,
  onClaimReward,
  onSignIn,
}: DailyRewardsViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeTab, setActiveTab] = useState<'calendar' | 'history' | 'streak'>('calendar');
  const [claiming, setClaiming] = useState(false);
  const [justClaimed, setJustClaimed] = useState<{
    title: string;
    xp: number;
    extra?: string;
    streak: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const wib = useMemo(
    () => getJakartaDateParts(new Date(nowMs), settings.resetHourWib || 0),
    [nowMs, settings.resetHourWib]
  );

  const alreadyClaimedToday = useMemo(
    () => hasClaimedOnDate(claims, wib.dateKey),
    [claims, wib.dateKey]
  );

  const streakProjection = useMemo(
    () => computeNextStreak(streak, wib.dateKey, settings),
    [streak, wib.dateKey, settings]
  );

  const todayReward = useMemo(
    () => resolveRewardForDay(rewards, streakProjection.dayNumber, wib.dateKey),
    [rewards, streakProjection.dayNumber, wib.dateKey]
  );

  const cycleDays = useMemo(() => {
    const count = Math.max(1, Math.min(30, settings.cycleLengthDays || 7));
    const active = rewards.filter((r) => r.isActive);
    return Array.from({ length: count }, (_, idx) => {
      const dayNumber = idx + 1;
      const def = active.find((r) => r.dayNumber === dayNumber) || null;
      return { dayNumber, def };
    });
  }, [rewards, settings.cycleLengthDays]);

  const badgeById = useMemo(() => new Map(badges.map((b) => [b.id, b])), [badges]);
  const decorById = useMemo(() => new Map(decorations.map((d) => [d.id, d])), [decorations]);

  const currentStreakValue = streak?.currentStreak || 0;
  const longestStreakValue = streak?.longestStreak || 0;
  const sortedClaims = useMemo(
    () => [...claims].sort((a, b) => (b.jakartaDate > a.jakartaDate ? 1 : -1)),
    [claims]
  );

  const handleClaimClick = async () => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    if (!settings.isActive || isSuspended || alreadyClaimedToday || !todayReward) return;
    setErrorMsg(null);
    setClaiming(true);
    try {
      await onClaimReward(todayReward, streakProjection.dayNumber, wib.dateKey);
      const decorName = todayReward.rewardDecorationId
        ? decorById.get(todayReward.rewardDecorationId)?.name
        : undefined;
      const badgeName = todayReward.rewardBadgeId
        ? badgeById.get(todayReward.rewardBadgeId)?.name
        : undefined;
      const extra = [decorName, badgeName, todayReward.collectibleLabel].filter(Boolean).join(' • ');
      setJustClaimed({
        title: todayReward.title,
        xp: todayReward.rewardXp,
        extra: extra || undefined,
        streak: streakProjection.nextStreak,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengklaim hadiah harian.');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#EFF7FC] via-white to-[#FAF6EE] border border-[#CBE0EE] p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-[#0369A1]">
                <Gift className="w-3.5 h-3.5 text-[#B91C1C]" />
                Daily Rewards
              </span>
              <span className="text-[11px] font-mono text-slate-500">• {wib.displayLabel}</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F2740]">
              Hadiah Harian & Streak Membaca
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Kunjungi Tatang Lib setiap hari untuk mengumpulkan XP, dekorasi My Reading Room,
              item koleksi khusus, dan menjaga streak kunjungan Anda.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
                Reset berikutnya:{' '}
                <strong className="font-mono text-[#0F2740] tabular-nums">
                  {formatCountdown(wib.msUntilReset)}
                </strong>
                <span className="text-slate-400">
                  ({String(settings.resetHourWib || 0).padStart(2, '0')}:00 WIB)
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                Kebijakan streak:{' '}
                <strong className="text-[#0F2740]">
                  {settings.streakResetPolicy === 'grace_1_day'
                    ? 'Toleransi 1 hari terlewat'
                    : 'Reset ke hari 1 jika terlewat'}
                </strong>
              </span>
            </div>
          </div>

          {/* Streak KPI Strip */}
          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="bg-white border border-[#DCE7EE] rounded-xl px-4 py-3 text-center">
              <Flame className="w-4 h-4 text-[#B91C1C] mx-auto mb-1" />
              <p className="text-xl font-bold text-[#0F2740] tabular-nums">{currentStreakValue}</p>
              <p className="text-[11px] text-slate-500">Streak Kini</p>
            </div>
            <div className="bg-white border border-[#DCE7EE] rounded-xl px-4 py-3 text-center">
              <Trophy className="w-4 h-4 text-amber-600 mx-auto mb-1" />
              <p className="text-xl font-bold text-[#0F2740] tabular-nums">{longestStreakValue}</p>
              <p className="text-[11px] text-slate-500">Terpanjang</p>
            </div>
            <div className="bg-white border border-[#DCE7EE] rounded-xl px-4 py-3 text-center">
              <CalendarDays className="w-4 h-4 text-[#0284C7] mx-auto mb-1" />
              <p className="text-xl font-bold text-[#0F2740] tabular-nums">
                {streak?.totalClaims || claims.filter((c) => c.status === 'claimed').length}
              </p>
              <p className="text-[11px] text-slate-500">Total Klaim</p>
            </div>
          </div>
        </div>
      </div>

      {/* Program Inactive Notice */}
      {!settings.isActive && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Program Daily Rewards sedang dinonaktifkan sementara oleh administrator. Riwayat klaim
          dan streak Anda tetap aman tersimpan.
        </div>
      )}

      {/* Celebratory Claim Confirmation */}
      {justClaimed && (
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-[#EFF7FC] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-emerald-900">
                Hadiah Berhasil Diklaim: {justClaimed.title}
              </p>
              <p className="text-xs text-slate-700 mt-0.5">
                +{justClaimed.xp} XP
                {justClaimed.extra ? ` • ${justClaimed.extra}` : ''} • Streak aktif menjadi{' '}
                <strong>{justClaimed.streak} hari</strong>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setJustClaimed(null)}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-300 text-emerald-800 hover:bg-emerald-100 self-start sm:self-center"
          >
            Tutup
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {/* Today's Highlight Card */}
      {todayReward && (
        <div className="bg-white border border-[#CBE0EE] rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-xs">
          <div className="flex items-start gap-4">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border ${
                todayReward.isSpecial
                  ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                  : 'bg-[#EFF7FC] border-[#CBE0EE] text-[#0369A1]'
              }`}
            >
              <Gift className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#0369A1]">
                  Hadiah Hari Ini • Hari ke-{streakProjection.dayNumber}
                </span>
                {todayReward.isSpecial && (
                  <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-red-50 text-[#B91C1C] border border-red-200">
                    Spesial
                  </span>
                )}
              </div>
              <h2 className="text-lg font-semibold text-[#0F2740]">{todayReward.title}</h2>
              <p className="text-xs text-slate-600 max-w-xl">{todayReward.description}</p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-medium">
                {todayReward.rewardXp > 0 && (
                  <span className="inline-flex items-center gap-1 text-[#0369A1]">
                    <Zap className="w-3.5 h-3.5" />+{todayReward.rewardXp} XP
                  </span>
                )}
                {todayReward.rewardDecorationId && (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <Armchair className="w-3.5 h-3.5" />
                    {decorById.get(todayReward.rewardDecorationId)?.name || 'Dekorasi Room'}
                  </span>
                )}
                {todayReward.rewardBadgeId && (
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <Shield className="w-3.5 h-3.5" />
                    {badgeById.get(todayReward.rewardBadgeId)?.name || 'Badge Khusus'}
                  </span>
                )}
                {todayReward.collectibleLabel && (
                  <span className="inline-flex items-center gap-1 text-[#0284C7]">
                    <Star className="w-3.5 h-3.5" />
                    {todayReward.collectibleLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={
              claiming ||
              alreadyClaimedToday ||
              !settings.isActive ||
              isSuspended
            }
            onClick={handleClaimClick}
            className={`px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shrink-0 ${
              alreadyClaimedToday
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                : !settings.isActive || isSuspended
                  ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                  : 'bg-[#0284C7] text-white hover:bg-[#0369A1] cursor-pointer shadow-xs'
            }`}
          >
            {alreadyClaimedToday ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Claimed
              </>
            ) : claiming ? (
              'Memproses...'
            ) : !isSignedIn ? (
              'Masuk untuk Klaim'
            ) : (
              <>
                <Gift className="w-4 h-4" />
                Claim Reward
              </>
            )}
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#DCE7EE] pb-3">
        {[
          { id: 'calendar' as const, label: 'Kalender Hadiah', icon: CalendarDays },
          { id: 'streak' as const, label: 'Progres Streak', icon: Flame },
          { id: 'history' as const, label: 'Riwayat Klaim', icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0284C7] text-white'
                  : 'bg-white border border-[#DCE7EE] text-[#0F2740] hover:bg-[#EFF7FC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Calendar Grid */}
      {activeTab === 'calendar' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {cycleDays.map(({ dayNumber, def }) => {
            const isToday = dayNumber === streakProjection.dayNumber;
            const claimedThisDay =
              (isToday && alreadyClaimedToday) ||
              (!alreadyClaimedToday && dayNumber < streakProjection.dayNumber) ||
              (alreadyClaimedToday && dayNumber <= streakProjection.dayNumber);
            const isMissedNote =
              currentStreakValue === 0 &&
              streak &&
              streak.totalClaims > 0 &&
              dayNumber === 1 &&
              !alreadyClaimedToday;
            const typeMeta = def ? TYPE_META[def.rewardType] : TYPE_META.xp;
            const Icon = typeMeta.icon;

            return (
              <div
                key={dayNumber}
                className={`relative rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                  isToday
                    ? 'bg-gradient-to-b from-[#EFF7FC] to-white border-[#0284C7] ring-2 ring-[#0284C7]/20 shadow-sm'
                    : claimedThisDay
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : def?.isSpecial
                        ? 'bg-[#FAF6EE] border-red-200'
                        : 'bg-white border-[#DCE7EE]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-mono font-semibold text-slate-600">
                    Hari {dayNumber}
                  </span>
                  {claimedThisDay ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : isToday ? (
                    <span className="w-2 h-2 rounded-full bg-[#B91C1C]" aria-label="Hari ini" />
                  ) : def?.isSpecial ? (
                    <Star className="w-3.5 h-3.5 text-[#B91C1C] fill-[#B91C1C]/20 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                  )}
                </div>

                <div className="space-y-1.5 text-center py-1">
                  <div
                    className={`w-10 h-10 mx-auto rounded-xl flex items-center justify-center border ${
                      def?.isSpecial
                        ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                        : claimedThisDay
                          ? 'bg-emerald-100 border-emerald-200 text-emerald-700'
                          : 'bg-[#EFF7FC] border-[#CBE0EE] text-[#0369A1]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-semibold text-[#0F2740] line-clamp-2">
                    {def?.title || `Hadiah Hari ${dayNumber}`}
                  </p>
                  <p className="text-[11px] font-mono text-[#0369A1]">
                    {def?.rewardXp ? `+${def.rewardXp} XP` : typeMeta.label}
                  </p>
                </div>

                <div className="text-center">
                  <span
                    className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      claimedThisDay
                        ? 'bg-emerald-100 text-emerald-800'
                        : isToday
                          ? 'bg-[#0284C7] text-white'
                          : isMissedNote
                            ? 'bg-amber-100 text-amber-800'
                            : def?.isSpecial
                              ? 'bg-red-50 text-[#B91C1C]'
                              : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {claimedThisDay
                      ? 'Diklaim'
                      : isToday
                        ? 'Hari Ini'
                        : isMissedNote
                          ? 'Mulai Ulang'
                          : def?.isSpecial
                            ? 'Spesial'
                            : 'Akan Datang'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Streak Progress Tab */}
      {activeTab === 'streak' && (
        <div className="bg-white border border-[#DCE7EE] rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#0F2740]">Konsistensi Kunjungan</h3>
              <p className="text-xs text-slate-500">
                Catatan streak harian Anda (tersimpan permanen pada akun).
              </p>
            </div>
            <span className="text-xs font-mono text-[#0369A1]">
              Terakhir klaim: {streak?.lastClaimDate || 'Belum ada'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: 'Streak 3 Hari', target: 3, reward: 'Achievement Rutin Tiga Hari' },
              { label: 'Streak 7 Hari', target: 7, reward: 'Hadiah Spesial + Achievement' },
              { label: 'Streak 14 Hari', target: 14, reward: 'Konsistensi Pembaca Teladan' },
            ].map((milestone) => {
              const val = Math.min(milestone.target, longestStreakValue);
              const pct = Math.round((val / milestone.target) * 100);
              const done = longestStreakValue >= milestone.target;
              return (
                <div
                  key={milestone.target}
                  className={`rounded-xl border p-4 space-y-2 ${
                    done ? 'bg-emerald-50/60 border-emerald-200' : 'bg-[#FAF6EE]/60 border-[#DCE7EE]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-[#0F2740]">{milestone.label}</p>
                    {done ? (
                      <Award className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <span className="text-[11px] font-mono text-slate-500">
                        {val}/{milestone.target}
                      </span>
                    )}
                  </div>
                  <div className="h-2 bg-white rounded-full overflow-hidden border border-[#DCE7EE]">
                    <div
                      className={`h-full transition-all ${done ? 'bg-emerald-500' : 'bg-[#0284C7]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-600">{milestone.reward}</p>
                </div>
              );
            })}
          </div>

          {(streak?.streakHistory || []).length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F2740]">Riwayat Streak Terbaru</p>
              <div className="flex flex-wrap gap-2">
                {(streak?.streakHistory || []).slice(-14).reverse().map((h) => (
                  <div
                    key={h.date}
                    className="px-3 py-1.5 rounded-lg bg-[#EFF7FC] border border-[#CBE0EE] text-xs font-mono text-[#0F2740]"
                  >
                    {h.date} • Hari {h.dayNumber} • 🔥 {h.streak}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <div className="bg-white border border-[#DCE7EE] rounded-2xl overflow-hidden">
          {sortedClaims.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada riwayat klaim Daily Rewards. Klaim hadiah hari pertama Anda sekarang!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#EFF7FC] text-[#0F2740] text-xs uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-4 py-3">Tanggal (WIB)</th>
                    <th className="text-left px-4 py-3">Hadiah</th>
                    <th className="text-left px-4 py-3">Hari Siklus</th>
                    <th className="text-left px-4 py-3">Streak</th>
                    <th className="text-left px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F7]">
                  {sortedClaims.map((c) => (
                    <tr key={c.id} className="hover:bg-[#FAF6EE]/50">
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {c.jakartaDate}
                        {c.claimedAt && (
                          <span className="block text-[10px] text-slate-400">
                            {formatTanggalId(c.claimedAt)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#0F2740]">{c.rewardTitle}</p>
                        <p className="text-xs text-[#0369A1]">
                          {c.rewardXp > 0 ? `+${c.rewardXp} XP` : ''}
                          {c.collectibleLabel ? ` • ${c.collectibleLabel}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">Hari ke-{c.dayNumber}</td>
                      <td className="px-4 py-3 text-xs font-semibold text-[#B91C1C]">
                        🔥 {c.streakAfterClaim} hari
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border ${
                            c.status === 'claimed'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-red-50 text-[#B91C1C] border-red-200'
                          }`}
                        >
                          {c.status === 'claimed' ? 'Berhasil' : 'Gagal'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
