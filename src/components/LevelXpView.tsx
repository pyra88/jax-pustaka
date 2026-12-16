import { Award, CheckCircle2, Lock, Sparkles, Trophy, Zap } from 'lucide-react';
import type { LevelConfig, XpRuleConfig, XpTransaction } from '../types';
import { formatTanggalId } from '../utils/formatters';
import { computeLevelInfo, XP_SOURCE_LABELS } from '../utils/phaseThree';

interface LevelXpViewProps {
  totalXp: number;
  levels: LevelConfig[];
  xpRules: XpRuleConfig[];
  transactions: XpTransaction[];
  isSignedIn: boolean;
  onRequireLogin: () => void;
  onGoToRoom: () => void;
}

export function LevelXpView({
  totalXp,
  levels,
  xpRules,
  transactions,
  isSignedIn,
  onRequireLogin,
  onGoToRoom,
}: LevelXpViewProps) {
  const info = computeLevelInfo(totalXp, levels);
  const sortedLevels = [...levels].sort((a, b) => a.level - b.level);

  if (!isSignedIn) {
    return (
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-12 text-center space-y-4">
        <Zap className="w-9 h-9 text-[#0284C7] mx-auto" />
        <h2 className="text-xl font-semibold text-[#0F2740]">Masuk untuk Melihat Level &amp; XP</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Kumpulkan XP dari buku selesai, kuis literasi, quest, dan ulasan untuk membuka dekorasi eksklusif My Reading Room.
        </p>
        <button
          type="button"
          onClick={onRequireLogin}
          className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#0369A1] text-white"
        >
          Masuk Sekarang
        </button>
      </div>
    );
  }

  return (
    <section className="space-y-8">
      <div className="border-b border-[#CBE0EE] pb-5 space-y-1">
        <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
          Perkembangan Pembaca
        </p>
        <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">Level dan XP</h2>
        <p className="text-sm text-slate-600">
          Pantau pencapaian literasi, riwayat transaksi XP, dan hadiah setiap kenaikan level.
        </p>
      </div>

      {/* Hero Level Card */}
      <div className="bg-gradient-to-br from-[#EFF7FC] via-[#FAF6EE] to-[#E0F2FE] border border-[#CBE0EE] rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-2xl bg-[#0369A1] text-white flex flex-col items-center justify-center shadow-md shrink-0">
            <span className="text-[10px] font-mono uppercase opacity-80">LVL</span>
            <span className="text-3xl font-bold font-mono tabular-nums">
              {info.currentLevel.level}
            </span>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
              {info.totalXp.toLocaleString('id-ID')} Total XP
            </p>
            <h3 className="text-2xl font-semibold text-[#0F2740]">{info.currentLevel.name}</h3>
            <p className="text-sm text-slate-600 max-w-xl">{info.currentLevel.description}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoToRoom}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-white border border-[#CBE0EE] text-[#0369A1] hover:bg-[#EFF7FC] shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          Lihat Hadiah di Reading Room
        </button>
      </div>

      {/* Progress Bar */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-[#0F2740]">
            {info.nextLevel
              ? `Menuju Level ${info.nextLevel.level}: ${info.nextLevel.name}`
              : 'Anda berada di Level Tertinggi!'}
          </span>
          <span className="font-mono text-xs text-[#0369A1] font-semibold">
            {info.nextLevel
              ? `Kurang ${info.xpNeededForNext.toLocaleString('id-ID')} XP lagi (${info.progressPercent}%)`
              : '100% Maksimal'}
          </span>
        </div>
        <div className="h-3.5 bg-[#E0F2FE] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0284C7] transition-all duration-500 rounded-full"
            style={{ width: `${info.progressPercent}%` }}
          />
        </div>
      </div>

      {/* Level Roadmap */}
      <div className="space-y-3">
        <h3 className="text-lg font-semibold text-[#0F2740] flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#0284C7]" />
          Jenjang Level Tatang Lib
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedLevels.map((lvl) => {
            const reached = info.totalXp >= lvl.minXp;
            return (
              <div
                key={lvl.id}
                className={`rounded-xl border p-4 space-y-2 ${
                  reached
                    ? 'bg-white border-[#0284C7]'
                    : 'bg-[#FAF6EE]/60 border-[#DCE7EE] opacity-80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#0369A1]">
                    Level {lvl.level}
                  </span>
                  {reached ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <Lock className="w-4 h-4 text-slate-400" />
                  )}
                </div>
                <p className="text-base font-semibold text-[#0F2740]">{lvl.name}</p>
                <p className="text-xs text-slate-600">{lvl.description}</p>
                <div className="pt-2 border-t border-[#F3ECDE] flex items-center justify-between text-[11px]">
                  <span className="font-mono font-semibold text-[#0F2740]">
                    {lvl.minXp.toLocaleString('id-ID')} XP
                  </span>
                  {lvl.rewardLabel && (
                    <span className="text-[#0369A1] font-medium truncate max-w-[160px]">
                      {lvl.rewardLabel}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* XP Activities + Transaction History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-3">
          <h3 className="text-base font-semibold text-[#0F2740] flex items-center gap-2">
            <Award className="w-4 h-4 text-[#0284C7]" />
            Aktivitas Penghasil XP
          </h3>
          <div className="divide-y divide-[#F3ECDE]">
            {xpRules
              .filter((r) => r.isActive)
              .map((rule) => (
                <div key={rule.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="text-[#0F2740]">{rule.label}</span>
                  <span className="font-mono font-semibold text-[#0369A1]">+{rule.points} XP</span>
                </div>
              ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-3">
          <h3 className="text-base font-semibold text-[#0F2740]">
            Riwayat Transaksi XP ({transactions.length})
          </h3>
          {transactions.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Belum ada perolehan XP. Selesaikan kuis, baca buku, atau ikuti quest untuk mulai mengumpulkan XP!
            </p>
          ) : (
            <div className="divide-y divide-[#F3ECDE] max-h-80 overflow-y-auto">
              {transactions.map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[#0F2740] truncate">{tx.reason}</p>
                    <p className="text-[11px] text-slate-500">
                      {XP_SOURCE_LABELS[tx.sourceType]} · {formatTanggalId(tx.createdAt, true)}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-semibold shrink-0 ${
                      tx.amount >= 0 ? 'text-emerald-700' : 'text-[#B91C1C]'
                    }`}
                  >
                    {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
