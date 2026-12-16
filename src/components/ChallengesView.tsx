import { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Gift,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import type {
  ChallengeParticipant,
  ReadingChallenge,
  ReadingListEntry,
  ReadingLog,
} from '../types';
import {
  CHALLENGE_TYPE_LABELS,
  computeChallengeProgress,
  getChallengeTimeStatus,
  safeImageUrl,
} from '../utils/phaseTwo';
import { todayIsoDate } from '../utils/readingStats';

interface ChallengesViewProps {
  isSignedIn: boolean;
  isSuspended: boolean;
  challenges: ReadingChallenge[];
  myParticipants: ChallengeParticipant[];
  readingList: ReadingListEntry[];
  readingLogs: ReadingLog[];
  participantCounts: Map<string, number>;
  onSignIn: () => void;
  onJoinChallenge: (challenge: ReadingChallenge) => Promise<void>;
  onClaimReward: (challenge: ReadingChallenge, participant: ChallengeParticipant) => Promise<void>;
  onGoToStats: () => void;
}

type ChallengeTab = 'active' | 'joined' | 'completed' | 'upcoming' | 'history';

export function ChallengesView({
  isSignedIn,
  isSuspended,
  challenges,
  myParticipants,
  readingList,
  readingLogs,
  participantCounts,
  onSignIn,
  onJoinChallenge,
  onClaimReward,
  onGoToStats,
}: ChallengesViewProps) {
  const today = todayIsoDate();
  const [tab, setTab] = useState<ChallengeTab>('active');
  const [selected, setSelected] = useState<ReadingChallenge | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const partMap = useMemo(
    () => new Map(myParticipants.map((p) => [p.challengeId, p])),
    [myParticipants]
  );

  const enriched = useMemo(() => {
    return challenges
      .filter((c) => !c.isArchived)
      .map((challenge) => {
        const timeStatus = getChallengeTimeStatus(challenge, today);
        const participant = partMap.get(challenge.id) || null;
        const realProgress = isSignedIn
          ? computeChallengeProgress(challenge, readingList, readingLogs)
          : 0;
        const effectiveProgress = Math.max(realProgress, participant?.progressValue || 0);
        const pct = Math.min(100, Math.round((effectiveProgress / Math.max(1, challenge.targetValue)) * 100));
        const isDone =
          participant?.status === 'completed' ||
          participant?.status === 'claimed' ||
          (Boolean(participant) && effectiveProgress >= challenge.targetValue);
        const canClaim =
          Boolean(participant) &&
          challenge.requiresClaim &&
          isDone &&
          participant?.status !== 'claimed';
        return {
          challenge,
          timeStatus,
          participant,
          progress: effectiveProgress,
          pct,
          isDone,
          canClaim,
          totalParticipants: participantCounts.get(challenge.id) || 0,
        };
      });
  }, [challenges, today, partMap, isSignedIn, readingList, readingLogs, participantCounts]);

  const filtered = useMemo(() => {
    switch (tab) {
      case 'active':
        return enriched.filter((e) => e.challenge.isActive && e.timeStatus === 'active');
      case 'joined':
        return enriched.filter((e) => Boolean(e.participant) && !e.isDone);
      case 'completed':
        return enriched.filter((e) => e.isDone);
      case 'upcoming':
        return enriched.filter((e) => e.challenge.isActive && e.timeStatus === 'upcoming');
      case 'history':
        return enriched.filter(
          (e) => e.timeStatus === 'ended' || e.participant?.status === 'claimed' || e.isDone
        );
      default:
        return enriched;
    }
  }, [enriched, tab]);

  const totalXpEarned = useMemo(
    () => myParticipants.reduce((sum, p) => sum + (p.rewardXpClaimed || 0), 0),
    [myParticipants]
  );

  const selectedData = useMemo(
    () => (selected ? enriched.find((e) => e.challenge.id === selected.id) || null : null),
    [selected, enriched]
  );

  const handleJoin = async (challenge: ReadingChallenge) => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setBusyId(challenge.id);
    try {
      await onJoinChallenge(challenge);
    } finally {
      setBusyId(null);
    }
  };

  const handleClaim = async (challenge: ReadingChallenge, participant: ChallengeParticipant) => {
    setBusyId(challenge.id);
    try {
      await onClaimReward(challenge, participant);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#CBE0EE] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Tantangan Literasi Tatang Lib
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
            Reading Challenge
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            Ikuti tantangan membaca berkala. Seluruh progres dihitung otomatis dari aktivitas membaca nyata pada daftar baca dan log sesi Anda.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToStats}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F2740] bg-white border border-[#CBE0EE] rounded-lg hover:bg-[#EFF7FC] whitespace-nowrap shrink-0"
        >
          <Target className="w-3.5 h-3.5 text-[#0284C7]" />
          Catat Sesi Membaca
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Tantangan Aktif</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F2740] mt-1">
            {enriched.filter((e) => e.challenge.isActive && e.timeStatus === 'active').length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Sedang Diikuti</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0369A1] mt-1">
            {enriched.filter((e) => Boolean(e.participant) && !e.isDone).length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Tantangan Selesai</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
            {enriched.filter((e) => e.isDone).length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">XP Challenge Diklaim</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#B91C1C] mt-1">
            {totalXpEarned} XP
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E0F2FE]/80 border border-[#CBE0EE] rounded-lg w-fit">
        {(
          [
            { id: 'active', label: 'Aktif' },
            { id: 'joined', label: 'Diikuti' },
            { id: 'completed', label: 'Selesai' },
            { id: 'upcoming', label: 'Akan Datang' },
            { id: 'history', label: 'Riwayat' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-white text-[#0F2740] shadow-xs'
                : 'text-slate-600 hover:text-[#0F2740]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Challenge Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center space-y-2">
          <Trophy className="w-8 h-8 text-[#7DD3FC] mx-auto" />
          <p className="text-base font-medium text-[#0F2740]">
            Belum ada tantangan pada kategori ini
          </p>
          <p className="text-sm text-slate-500">
            Pilih tab Aktif untuk mulai mengikuti Reading Challenge yang sedang berlangsung.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => {
            const { challenge, timeStatus, participant, progress, pct, isDone, canClaim, totalParticipants } = item;
            const safeCover = safeImageUrl(challenge.coverUrl);

            return (
              <article
                key={challenge.id}
                className="bg-white border border-[#DCE7EE] rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-36 bg-gradient-to-br from-[#0369A1] to-[#0F2740] overflow-hidden">
                    {safeCover && (
                      <img
                        src={safeCover}
                        alt={challenge.title}
                        className="w-full h-full object-cover opacity-85"
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0F2740]/85 via-[#0F2740]/30 to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#E0F2FE]">
                        {CHALLENGE_TYPE_LABELS[challenge.challengeType]}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          participant?.status === 'claimed'
                            ? 'bg-emerald-600 text-white'
                            : isDone
                              ? 'bg-amber-500 text-white'
                              : timeStatus === 'upcoming'
                                ? 'bg-[#EFF7FC] text-[#0369A1]'
                                : timeStatus === 'ended'
                                  ? 'bg-slate-600 text-white'
                                  : 'bg-[#B91C1C] text-white'
                        }`}
                      >
                        {participant?.status === 'claimed'
                          ? 'Hadiah Diklaim'
                          : isDone
                            ? 'Target Tercapai'
                            : participant
                              ? 'Diikuti'
                              : timeStatus === 'upcoming'
                                ? 'Akan Datang'
                                : timeStatus === 'ended'
                                  ? 'Berakhir'
                                  : 'Aktif'}
                      </span>
                    </div>
                  </div>

                  <div className="p-5 space-y-3">
                    <h3 className="text-lg font-semibold text-[#0F2740] leading-snug">
                      {challenge.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                      {challenge.description}
                    </p>

                    <div className="space-y-1.5 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5 font-mono tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-[#0284C7]" />
                        {challenge.startDate} s.d. {challenge.endDate}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Gift className="w-3.5 h-3.5 text-[#B91C1C]" />
                        <span>{challenge.rewardLabel}</span>
                      </p>
                      {totalParticipants > 0 && (
                        <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {totalParticipants} peserta mengikuti
                        </p>
                      )}
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-slate-600">
                          Progres nyata: <strong>{progress}</strong> / {challenge.targetValue}
                        </span>
                        <span className={isDone ? 'text-emerald-700 font-semibold' : 'text-[#0369A1]'}>
                          {pct}%
                        </span>
                      </div>
                      <div className="h-2 bg-[#E0F2FE] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isDone ? 'bg-emerald-600' : 'bg-[#0284C7]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-2 flex items-center gap-2 border-t border-[#EBF2F7]">
                  <button
                    type="button"
                    onClick={() => setSelected(challenge)}
                    className="px-3 py-2 text-xs font-medium text-[#0F2740] bg-[#FAF6EE] border border-[#CBE0EE] hover:bg-[#EFF7FC] rounded-lg"
                  >
                    Detail
                  </button>
                  {canClaim && participant ? (
                    <button
                      type="button"
                      disabled={busyId === challenge.id}
                      onClick={() => handleClaim(challenge, participant)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
                    >
                      <Award className="w-3.5 h-3.5" />
                      {busyId === challenge.id ? 'Mengklaim...' : 'Klaim Hadiah'}
                    </button>
                  ) : participant ? (
                    <div className="flex-1 text-center text-xs font-semibold text-emerald-800 inline-flex items-center justify-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {participant.status === 'claimed'
                        ? `Selesai (+${participant.rewardXpClaimed} XP)`
                        : isDone
                          ? 'Target Selesai'
                          : 'Sedang Berjalan'}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === challenge.id || timeStatus !== 'active' || isSuspended}
                      onClick={() => handleJoin(challenge)}
                      className="flex-1 px-3 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 rounded-lg"
                    >
                      {busyId === challenge.id
                        ? 'Bergabung...'
                        : timeStatus === 'upcoming'
                          ? 'Belum Dimulai'
                          : timeStatus === 'ended'
                            ? 'Sudah Berakhir'
                            : isSuspended
                              ? 'Akun Ditangguhkan'
                              : 'Ikuti Challenge'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {selected && selectedData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2740]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FAF6EE] border border-[#CBE0EE] rounded-xl max-w-lg w-full overflow-hidden shadow-lg">
            <div className="bg-[#EFF7FC] border-b border-[#CBE0EE] px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#0369A1]">
                  {CHALLENGE_TYPE_LABELS[selected.challengeType]}
                </p>
                <h3 className="text-lg font-semibold text-[#0F2740]">{selected.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg hover:bg-white text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm text-slate-700">
              <p className="leading-relaxed">{selected.description}</p>
              <dl className="grid grid-cols-2 gap-3 text-xs border-y border-[#DCE7EE] py-3">
                <div>
                  <dt className="text-slate-500">Periode</dt>
                  <dd className="font-mono text-[#0F2740] font-medium">
                    {selected.startDate} – {selected.endDate}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Target</dt>
                  <dd className="font-mono text-[#0F2740] font-medium">
                    {selected.targetValue}{' '}
                    {selected.targetCategory ? `(${selected.targetCategory})` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Hadiah</dt>
                  <dd className="text-[#B91C1C] font-semibold">{selected.rewardLabel}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Sisa Target Anda</dt>
                  <dd className="font-mono text-[#0F2740] font-medium">
                    {Math.max(0, selected.targetValue - selectedData.progress)} lagi
                  </dd>
                </div>
              </dl>
              {selected.eligibilityNote && (
                <p className="text-xs text-slate-600 bg-white border border-[#DCE7EE] rounded-lg p-3">
                  <strong>Syarat keikutsertaan:</strong> {selected.eligibilityNote}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-[#CBE0EE] rounded-lg"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(null);
                    onGoToStats();
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg"
                >
                  Catat Aktivitas Membaca
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
