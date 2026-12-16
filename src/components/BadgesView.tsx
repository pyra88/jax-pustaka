import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Compass,
  Crown,
  Flame,
  Lock,
  PenTool,
  Shield,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import type {
  BadgeCategory,
  BadgeDefinition,
  BadgeIconName,
  UserBadge,
} from '../types';
import { formatTanggalId } from '../utils/formatters';
import {
  BADGE_CATEGORY_LABELS,
  BADGE_RULE_LABELS,
  computeBadgeProgress,
  safeImageUrl,
  type BadgeProgressContext,
} from '../utils/phaseTwo';

interface BadgesViewProps {
  isSignedIn: boolean;
  badges: BadgeDefinition[];
  myUserBadges: UserBadge[];
  progressContext: BadgeProgressContext;
  onSignIn: () => void;
}

export function BadgeGlyph({
  iconName,
  className,
}: {
  iconName: BadgeIconName;
  className?: string;
}) {
  switch (iconName) {
    case 'book':
      return <BookOpen className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'pen':
      return <PenTool className={className} />;
    default:
      return <Award className={className} />;
  }
}

const TONE_CLASSES: Record<string, string> = {
  blue: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]',
  cream: 'bg-[#FAF6EE] text-[#0F2740] border-[#D6CBB7]',
  red: 'bg-red-50 text-[#B91C1C] border-red-200',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
};

export function BadgesView({
  isSignedIn,
  badges,
  myUserBadges,
  progressContext,
  onSignIn,
}: BadgesViewProps) {
  const [catFilter, setCatFilter] = useState<'all' | BadgeCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'earned' | 'locked'>('all');
  const [selected, setSelected] = useState<BadgeDefinition | null>(null);

  const earnedMap = useMemo(
    () => new Map(myUserBadges.map((ub) => [ub.badgeId, ub])),
    [myUserBadges]
  );

  const enriched = useMemo(() => {
    return badges
      .filter((b) => b.isActive)
      .map((badge) => {
        const earned = earnedMap.get(badge.id) || null;
        const progress = isSignedIn ? computeBadgeProgress(badge, progressContext) : 0;
        const pct = Math.min(100, Math.round((progress / Math.max(1, badge.targetValue)) * 100));
        return { badge, earned, progress, pct };
      });
  }, [badges, earnedMap, isSignedIn, progressContext]);

  const filtered = useMemo(() => {
    return enriched.filter((item) => {
      if (catFilter !== 'all' && item.badge.category !== catFilter) return false;
      if (statusFilter === 'earned' && !item.earned) return false;
      if (statusFilter === 'locked' && item.earned) return false;
      return true;
    });
  }, [enriched, catFilter, statusFilter]);

  const totalBadgeXp = useMemo(
    () => myUserBadges.reduce((sum, ub) => sum + (ub.rewardXp || 0), 0),
    [myUserBadges]
  );

  const selectedItem = useMemo(
    () => (selected ? enriched.find((e) => e.badge.id === selected.id) || null : null),
    [selected, enriched]
  );

  return (
    <section className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#CBE0EE] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Penghargaan &amp; Pencapaian Anggota
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
            Badge Collection
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            Setiap badge terbuka otomatis saat syarat aktivitas nyata Anda terpenuhi. Badge yang telah diraih tidak dapat diklaim ganda.
          </p>
        </div>

        {!isSignedIn && (
          <button
            type="button"
            onClick={onSignIn}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] rounded-lg hover:bg-[#075985] shrink-0"
          >
            Masuk untuk Mengumpulkan Badge
          </button>
        )}
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Badge Diperoleh</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0369A1] mt-1">
            {myUserBadges.length} / {enriched.length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Masih Terkunci</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740] mt-1">
            {Math.max(0, enriched.length - myUserBadges.length)}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Total XP Badge</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#B91C1C] mt-1">
            {totalBadgeXp} XP
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E0F2FE]/80 border border-[#CBE0EE] rounded-lg">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md ${
              catFilter === 'all' ? 'bg-white text-[#0F2740] shadow-xs' : 'text-slate-600'
            }`}
          >
            Semua
          </button>
          {(Object.keys(BADGE_CATEGORY_LABELS) as BadgeCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                catFilter === cat ? 'bg-white text-[#0F2740] shadow-xs' : 'text-slate-600'
              }`}
            >
              {BADGE_CATEGORY_LABELS[cat].replace(' Badge', '')}
            </button>
          ))}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'earned' | 'locked')}
          className="px-3 py-2 text-xs font-medium bg-white border border-[#CBE0EE] rounded-lg text-[#0F2740]"
        >
          <option value="all">Semua Status</option>
          <option value="earned">Sudah Diperoleh</option>
          <option value="locked">Masih Terkunci</option>
        </select>
      </div>

      {/* Badge Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map(({ badge, earned, progress, pct }) => {
          const iconImg = safeImageUrl(badge.iconUrl);
          const tone = TONE_CLASSES[badge.colorTone] || TONE_CLASSES.blue;
          return (
            <button
              key={badge.id}
              type="button"
              onClick={() => setSelected(badge)}
              className={`text-left rounded-xl border p-5 transition-all hover:shadow-sm flex flex-col justify-between gap-4 ${
                earned
                  ? 'bg-white border-[#0284C7] ring-1 ring-[#BAE6FD]'
                  : 'bg-[#FAF6EE]/70 border-[#DCE7EE] opacity-85 hover:opacity-100'
              }`}
            >
              <div className="flex items-start gap-4">
                <div
                  className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 transition-transform ${
                    earned ? `${tone} scale-105` : 'bg-slate-100 border-slate-200 text-slate-400 grayscale'
                  }`}
                >
                  {iconImg ? (
                    <img
                      src={iconImg}
                      alt={badge.name}
                      className="w-10 h-10 object-cover rounded-lg"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <BadgeGlyph iconName={badge.iconName} className="w-7 h-7" />
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider">
                    <span className={earned ? 'text-[#0369A1]' : 'text-slate-500'}>
                      {BADGE_CATEGORY_LABELS[badge.category]}
                    </span>
                    {!earned && <Lock className="w-3 h-3 text-slate-400" />}
                  </div>
                  <h3 className="text-base font-semibold text-[#0F2740]">{badge.name}</h3>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {badge.description}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-[#EBF2F7] pt-3">
                {earned ? (
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-800">
                      Diperoleh {formatTanggalId(earned.earnedAt)}
                    </span>
                    <span className="font-mono font-semibold text-[#B91C1C]">
                      +{earned.rewardXp} XP
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                      <span>
                        {progress} / {badge.targetValue}
                      </span>
                      <span>+{badge.rewardXp} XP</span>
                    </div>
                    <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0284C7] rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Badge Detail Modal */}
      {selected && selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2740]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FAF6EE] border border-[#CBE0EE] rounded-xl max-w-md w-full overflow-hidden shadow-lg">
            <div className="bg-[#EFF7FC] border-b border-[#CBE0EE] px-6 py-4 flex items-center justify-between">
              <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
                Detail Badge
              </p>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg hover:bg-white text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-5 text-center">
              <div
                className={`w-20 h-20 mx-auto rounded-2xl border flex items-center justify-center ${
                  selectedItem.earned
                    ? TONE_CLASSES[selected.colorTone] || TONE_CLASSES.blue
                    : 'bg-slate-100 border-slate-200 text-slate-400 grayscale'
                }`}
              >
                <BadgeGlyph iconName={selected.iconName} className="w-10 h-10" />
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                  {BADGE_CATEGORY_LABELS[selected.category]}
                </p>
                <h3 className="text-xl font-semibold text-[#0F2740]">{selected.name}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{selected.description}</p>
              </div>
              <div className="bg-white border border-[#DCE7EE] rounded-xl p-4 text-left text-xs space-y-2">
                <p>
                  <span className="text-slate-500">Syarat:</span>{' '}
                  <strong className="text-[#0F2740]">
                    {selected.targetValue} {BADGE_RULE_LABELS[selected.ruleType]}
                  </strong>
                </p>
                <p>
                  <span className="text-slate-500">Hadiah XP:</span>{' '}
                  <strong className="text-[#B91C1C] font-mono">+{selected.rewardXp} XP</strong>
                </p>
                <p>
                  <span className="text-slate-500">Status:</span>{' '}
                  {selectedItem.earned ? (
                    <strong className="text-emerald-800">
                      Diperoleh pada {formatTanggalId(selectedItem.earned.earnedAt, true)}
                    </strong>
                  ) : (
                    <strong className="text-slate-700 font-mono">
                      Terkunci ({selectedItem.progress} / {selected.targetValue})
                    </strong>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="w-full py-2.5 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
