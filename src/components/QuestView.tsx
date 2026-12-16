import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  Gift,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { QuestParticipant, QuestType, ReadingQuest } from '../types';
import {
  computeQuestProgress,
  getQuestPeriodKey,
  getQuestStatus,
  QUEST_ACTION_LABELS,
  type QuestProgressContext,
} from '../utils/phaseThree';
import { todayIsoDate } from '../utils/readingStats';

interface QuestViewProps {
  quests: ReadingQuest[];
  myParticipants: QuestParticipant[];
  progressCtx: QuestProgressContext;
  isSignedIn: boolean;
  isSuspended: boolean;
  onRequireLogin: () => void;
  onJoinQuest: (quest: ReadingQuest) => Promise<void>;
  onClaimQuest: (quest: ReadingQuest, participant: QuestParticipant) => Promise<void>;
}

const QUEST_TYPE_META: Record<QuestType, { label: string; cls: string }> = {
  daily: { label: 'Daily Quest', cls: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]' },
  weekly: { label: 'Weekly Quest', cls: 'bg-[#FAF6EE] text-[#0F2740] border-[#DECBB1]' },
  special: { label: 'Special Quest', cls: 'bg-red-50 text-[#B91C1C] border-red-200' },
};

export function QuestView({
  quests,
  myParticipants,
  progressCtx,
  isSignedIn,
  isSuspended,
  onRequireLogin,
  onJoinQuest,
  onClaimQuest,
}: QuestViewProps) {
  const [filterType, setFilterType] = useState<'all' | QuestType | 'history'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const today = todayIsoDate();

  const participantByKey = useMemo(() => {
    const m = new Map<string, QuestParticipant>();
    myParticipants.forEach((p) => m.set(`${p.questId}::${p.periodKey}`, p));
    return m;
  }, [myParticipants]);

  const displayedQuests = useMemo(() => {
    if (filterType === 'history') return [];
    return quests.filter((q) => {
      if (q.isArchived) return false;
      if (filterType !== 'all' && q.questType !== filterType) return false;
      return true;
    });
  }, [quests, filterType]);

  const completedHistory = useMemo(
    () => myParticipants.filter((p) => p.status === 'claimed'),
    [myParticipants]
  );

  return (
    <section className="space-y-6">
      <div className="border-b border-[#CBE0EE] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Misi Literasi Berbatas Waktu
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">Quest Tatang Lib</h2>
          <p className="text-sm text-slate-600">
            Ikuti misi harian, mingguan, dan spesial untuk memperoleh XP serta item dekorasi My Reading Room.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E0F2FE] border border-[#CBE0EE] rounded-lg w-fit">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'daily', label: 'Harian' },
              { id: 'weekly', label: 'Mingguan' },
              { id: 'special', label: 'Spesial' },
              { id: 'history', label: `Riwayat (${completedHistory.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterType(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                filterType === t.id ? 'bg-white text-[#0F2740] shadow-xs' : 'text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {filterType === 'history' ? (
        completedHistory.length === 0 ? (
          <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center text-sm text-slate-600">
            Belum ada quest yang selesai diklaim.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {completedHistory.map((p) => {
              const q = quests.find((item) => item.id === p.questId);
              return (
                <div
                  key={p.id}
                  className="bg-white border border-emerald-200 rounded-xl p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0F2740]">{q?.title || p.questId}</p>
                    <p className="text-xs text-slate-500">Periode: {p.periodKey}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5" />+{p.rewardXpClaimed} XP
                  </span>
                </div>
              );
            })}
          </div>
        )
      ) : displayedQuests.length === 0 ? (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center text-sm text-slate-600">
          Tidak ada quest aktif pada kategori ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {displayedQuests.map((quest) => {
            const periodKey = getQuestPeriodKey(quest, today);
            const participant = participantByKey.get(`${quest.id}::${periodKey}`);
            const progress = computeQuestProgress(quest, progressCtx);
            const status = getQuestStatus(quest, participant, progress, today);
            const pct = Math.min(100, Math.round((progress / Math.max(1, quest.targetValue)) * 100));
            const typeMeta = QUEST_TYPE_META[quest.questType];

            const statusLabel =
              status === 'completed'
                ? 'Selesai'
                : status === 'claimable'
                  ? 'Hadiah Dapat Diklaim'
                  : status === 'in_progress'
                    ? 'Sedang Berlangsung'
                    : status === 'expired'
                      ? 'Kedaluwarsa'
                      : 'Tersedia';

            return (
              <article
                key={quest.id}
                className={`bg-white rounded-2xl border p-5 flex flex-col justify-between gap-4 shadow-xs ${
                  status === 'claimable'
                    ? 'border-[#0284C7] ring-1 ring-[#BAE6FD]'
                    : 'border-[#DCE7EE]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-semibold rounded border ${typeMeta.cls}`}
                    >
                      <Flame className="w-3 h-3" />
                      {typeMeta.label}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        status === 'completed'
                          ? 'bg-emerald-50 text-emerald-800'
                          : status === 'claimable'
                            ? 'bg-[#0284C7] text-white'
                            : status === 'expired'
                              ? 'bg-slate-100 text-slate-500'
                              : 'bg-[#FAF6EE] text-[#0F2740]'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-[#0F2740]">{quest.title}</h3>
                    <p className="text-xs text-slate-600 mt-1">{quest.description}</p>
                    <p className="text-[11px] text-[#0369A1] mt-1.5 font-medium">
                      Aksi: {QUEST_ACTION_LABELS[quest.actionType]}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-mono text-slate-600">
                      <span>Progress</span>
                      <span className="tabular-nums">
                        {Math.min(progress, quest.targetValue)} / {quest.targetValue} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-[#E0F2FE] rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          status === 'completed' || status === 'claimable'
                            ? 'bg-emerald-600'
                            : 'bg-[#0284C7]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F3ECDE]">
                  <div className="text-xs space-y-0.5">
                    <p className="inline-flex items-center gap-1 font-semibold text-[#0369A1]">
                      <Gift className="w-3.5 h-3.5" />
                      {quest.rewardLabel}
                    </p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      s.d. {quest.endDate}
                    </p>
                  </div>

                  {status === 'available' && (
                    <button
                      type="button"
                      disabled={isSuspended || busyId === quest.id}
                      onClick={async () => {
                        if (!isSignedIn) {
                          onRequireLogin();
                          return;
                        }
                        setBusyId(quest.id);
                        try {
                          await onJoinQuest(quest);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Ikuti Quest
                    </button>
                  )}
                  {status === 'claimable' && participant && (
                    <button
                      type="button"
                      disabled={isSuspended || busyId === quest.id}
                      onClick={async () => {
                        setBusyId(quest.id);
                        try {
                          await onClaimQuest(quest, participant);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      Klaim Hadiah
                    </button>
                  )}
                  {status === 'in_progress' && (
                    <span className="text-xs font-medium text-slate-500">Selesaikan target</span>
                  )}
                  {status === 'completed' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      Diklaim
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
