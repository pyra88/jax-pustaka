import { useMemo, useState } from 'react';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import {
  Activity,
  Award,
  Bell,
  Edit3,
  FileText,
  Flame,
  Paintbrush,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { storage } from '../firebase';
import type {
  AdminActivityLog,
  Book,
  LevelConfig,
  LibraryNotification,
  LiteracyQuiz,
  MemberReadingRoom,
  QuestActionType,
  QuestParticipant,
  QuestRewardType,
  QuestType,
  QuizAnswerEntry,
  QuizAttempt,
  QuizDifficulty,
  QuizQuestionPublic,
  QuizQuestionType,
  ReadingListEntry,
  ReadingQuest,
  RoomDecorationCategory,
  RoomDecorationItem,
  RoomTheme,
  RoomUnlockSource,
  ShelfConfig,
  UserProfile,
  XpRuleConfig,
  XpTransaction,
} from '../types';
import { formatTanggalId } from '../utils/formatters';
import { computeLevelInfo, QUEST_ACTION_LABELS, XP_SOURCE_LABELS } from '../utils/phaseThree';
import { todayIsoDate } from '../utils/readingStats';
import { RoomDecorationSvg } from './RoomDecorationSvg';

/* =====================================================================
 * 11. ADMIN: QUIZ MANAGEMENT
 * ===================================================================== */
export function AdminQuizzesTab({
  books,
  quizzes,
  attempts,
  onSaveQuiz,
  onDeleteQuiz,
  onToggleQuiz,
  onSeedDefaults,
}: {
  books: Book[];
  quizzes: LiteracyQuiz[];
  attempts: QuizAttempt[];
  onSaveQuiz: (
    quiz: Omit<LiteracyQuiz, 'createdBy' | 'createdAt' | 'updatedAt'>,
    answers: QuizAnswerEntry[]
  ) => Promise<void>;
  onDeleteQuiz: (id: string) => Promise<void>;
  onToggleQuiz: (quiz: LiteracyQuiz) => Promise<void>;
  onSeedDefaults: () => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bookId, setBookId] = useState(books[0]?.id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('mudah');
  const [durationMinutes, setDurationMinutes] = useState(10);
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [passingPercent, setPassingPercent] = useState(60);
  const [rewardXp, setRewardXp] = useState(60);
  const [isActive, setIsActive] = useState(true);
  const [qDrafts, setQDrafts] = useState<
    Array<{
      id: string;
      type: QuizQuestionType;
      prompt: string;
      optionsText: string;
      correctAnswer: string;
      explanation: string;
    }>
  >([
    {
      id: 'q1',
      type: 'multiple_choice',
      prompt: '',
      optionsText: 'Pilihan A\nPilihan B\nPilihan C\nPilihan D',
      correctAnswer: '0',
      explanation: '',
    },
  ]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = attempts.length;
    const uniqueUsers = new Set(attempts.map((a) => a.userId)).size;
    const avgScore =
      total > 0 ? Math.round(attempts.reduce((s, a) => s + a.scorePercent, 0) / total) : 0;
    const passed = attempts.filter((a) => a.passed).length;
    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;

    const wrongMap = new Map<string, number>();
    attempts.forEach((a) => {
      (a.results || []).forEach((r) => {
        if (!r.isCorrect) {
          const key = `${a.quizTitle} · ${r.questionId}`;
          wrongMap.set(key, (wrongMap.get(key) || 0) + 1);
        }
      });
    });
    const hardest = Array.from(wrongMap.entries()).sort((a, b) => b[1] - a[1])[0];

    const dist = {
      low: attempts.filter((a) => a.scorePercent < 50).length,
      mid: attempts.filter((a) => a.scorePercent >= 50 && a.scorePercent < 80).length,
      high: attempts.filter((a) => a.scorePercent >= 80).length,
    };

    return { total, uniqueUsers, avgScore, passRate, hardest, dist };
  }, [attempts]);

  const reset = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setDifficulty('mudah');
    setDurationMinutes(10);
    setMaxAttempts(3);
    setPassingPercent(60);
    setRewardXp(60);
    setIsActive(true);
    setQDrafts([
      {
        id: 'q1',
        type: 'multiple_choice',
        prompt: '',
        optionsText: 'Pilihan A\nPilihan B\nPilihan C\nPilihan D',
        correctAnswer: '0',
        explanation: '',
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const book = books.find((b) => b.id === bookId);
    if (!book || !title.trim()) return;
    setSaving(true);
    setMsg(null);
    try {
      const id = editingId || `quiz_${Date.now().toString(36)}`;
      const questions: QuizQuestionPublic[] = qDrafts
        .filter((d) => d.prompt.trim())
        .map((d, i) => ({
          id: d.id || `q${i + 1}`,
          type: d.type,
          prompt: d.prompt.trim(),
          options:
            d.type === 'true_false'
              ? ['Benar', 'Salah']
              : d.type === 'multiple_choice'
                ? d.optionsText
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .slice(0, 6)
                : [],
          points: 1,
        }));
      const answerEntries: QuizAnswerEntry[] = qDrafts
        .filter((d) => d.prompt.trim())
        .map((d, i) => ({
          questionId: d.id || `q${i + 1}`,
          correctAnswer: d.correctAnswer.trim() || (d.type === 'true_false' ? 'Benar' : '0'),
          explanation: d.explanation.trim() || 'Pelajari kembali bagian relevan di dalam buku.',
        }));
      if (questions.length === 0) {
        setMsg('Tambahkan minimal 1 soal.');
        return;
      }
      await onSaveQuiz(
        {
          id,
          bookId: book.id,
          bookTitle: book.title,
          bookCoverUrl: book.coverUrl,
          title: title.trim(),
          description: description.trim() || `Kuis pemahaman untuk buku ${book.title}`,
          difficulty,
          durationMinutes: Math.max(0, Number(durationMinutes) || 0),
          maxAttempts: Math.max(0, Number(maxAttempts) || 0),
          passingPercent: Math.min(100, Math.max(10, Number(passingPercent) || 60)),
          rewardXp: Math.max(0, Number(rewardXp) || 0),
          questions,
          isActive,
        },
        answerEntries
      );
      setMsg(editingId ? 'Kuis berhasil diperbarui.' : 'Kuis baru berhasil dibuat.');
      reset();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Peserta Unik</p>
          <p className="text-2xl font-semibold font-mono text-[#0F2740]">{stats.uniqueUsers}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Rata-rata Skor</p>
          <p className="text-2xl font-semibold font-mono text-[#0369A1]">{stats.avgScore}%</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Tingkat Kelulusan</p>
          <p className="text-2xl font-semibold font-mono text-emerald-700">{stats.passRate}%</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Distribusi Nilai</p>
          <p className="text-[11px] font-mono text-[#0F2740] mt-1">
            &lt;50: {stats.dist.low} · 50–79: {stats.dist.mid} · ≥80: {stats.dist.high}
          </p>
          {stats.hardest && (
            <p className="text-[10px] text-[#B91C1C] truncate mt-0.5">
              Tersulit: {stats.hardest[0]} ({stats.hardest[1]}x salah)
            </p>
          )}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#CBE0EE] rounded-2xl p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#0F2740] flex items-center gap-2">
            <Award className="w-4 h-4 text-[#0284C7]" />
            {editingId ? 'Edit Kuis Literasi' : 'Buat Kuis Literasi Baru'}
          </h3>
          <div className="flex items-center gap-2">
            {quizzes.length === 0 && (
              <button
                type="button"
                onClick={() => void onSeedDefaults()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0369A1] hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Muat 3 Kuis Awal
              </button>
            )}
            {editingId && (
              <button type="button" onClick={reset} className="text-xs text-slate-600 hover:underline">
                Batal Edit
              </button>
            )}
          </div>
        </div>

        {msg && <p className="text-xs font-medium text-emerald-700">{msg}</p>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <select
            value={bookId}
            onChange={(e) => setBookId(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Judul kuis..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
        </div>

        <textarea
          rows={2}
          placeholder="Deskripsi singkat kuis..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
        />

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as QuizDifficulty)}
            className="px-2.5 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            <option value="mudah">Mudah</option>
            <option value="sedang">Sedang</option>
            <option value="sulit">Sulit</option>
          </select>
          <input
            type="number"
            min={0}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            placeholder="Durasi (mnt)"
            title="Durasi menit (0 = bebas)"
            className="px-2.5 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <input
            type="number"
            min={0}
            value={maxAttempts}
            onChange={(e) => setMaxAttempts(Number(e.target.value))}
            placeholder="Batas ulang"
            title="Maks percobaan (0 = bebas)"
            className="px-2.5 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <input
            type="number"
            min={10}
            max={100}
            value={passingPercent}
            onChange={(e) => setPassingPercent(Number(e.target.value))}
            placeholder="Lulus (%)"
            className="px-2.5 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <input
            type="number"
            min={0}
            value={rewardXp}
            onChange={(e) => setRewardXp(Number(e.target.value))}
            placeholder="Hadiah XP"
            className="px-2.5 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
        </div>

        {/* Question Builder */}
        <div className="space-y-3 border-t border-[#DCE7EE] pt-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#0F2740]">Daftar Soal ({qDrafts.length})</p>
            <button
              type="button"
              onClick={() =>
                setQDrafts((prev) => [
                  ...prev,
                  {
                    id: `q${prev.length + 1}_${Date.now().toString(36).slice(-3)}`,
                    type: 'multiple_choice',
                    prompt: '',
                    optionsText: 'Pilihan A\nPilihan B\nPilihan C\nPilihan D',
                    correctAnswer: '0',
                    explanation: '',
                  },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0369A1] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Soal
            </button>
          </div>
          {qDrafts.map((q, idx) => (
            <div
              key={q.id}
              className="p-3.5 rounded-xl bg-[#FAF6EE] border border-[#DCE7EE] space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-[#0369A1]">Soal #{idx + 1}</span>
                <div className="flex items-center gap-2">
                  <select
                    value={q.type}
                    onChange={(e) => {
                      const t = e.target.value as QuizQuestionType;
                      setQDrafts((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                type: t,
                                correctAnswer: t === 'true_false' ? 'Benar' : t === 'short_answer' ? '' : '0',
                              }
                            : item
                        )
                      );
                    }}
                    className="px-2 py-1 bg-white border border-[#CBE0EE] rounded"
                  >
                    <option value="multiple_choice">Pilihan Ganda</option>
                    <option value="true_false">Benar / Salah</option>
                    <option value="short_answer">Jawaban Singkat</option>
                  </select>
                  {qDrafts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setQDrafts((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[#B91C1C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <input
                required
                placeholder="Pertanyaan..."
                value={q.prompt}
                onChange={(e) =>
                  setQDrafts((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, prompt: e.target.value } : item))
                  )
                }
                className="w-full px-3 py-1.5 bg-white border border-[#CBE0EE] rounded"
              />
              {q.type === 'multiple_choice' && (
                <textarea
                  rows={3}
                  placeholder="Satu pilihan per baris..."
                  value={q.optionsText}
                  onChange={(e) =>
                    setQDrafts((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, optionsText: e.target.value } : item
                      )
                    )
                  }
                  className="w-full px-3 py-1.5 bg-white border border-[#CBE0EE] rounded"
                />
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <input
                  required
                  placeholder={
                    q.type === 'multiple_choice'
                      ? 'Indeks kunci benar (0=A, 1=B, dst.)'
                      : q.type === 'true_false'
                        ? 'Benar atau Salah'
                        : 'Kata kunci jawaban (pisahkan dengan |)'
                  }
                  value={q.correctAnswer}
                  onChange={(e) =>
                    setQDrafts((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, correctAnswer: e.target.value } : item
                      )
                    )
                  }
                  className="px-3 py-1.5 bg-white border border-[#CBE0EE] rounded"
                />
                <input
                  placeholder="Pembahasan..."
                  value={q.explanation}
                  onChange={(e) =>
                    setQDrafts((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, explanation: e.target.value } : item
                      )
                    )
                  }
                  className="px-3 py-1.5 bg-white border border-[#CBE0EE] rounded"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2">
          <label className="inline-flex items-center gap-2 text-xs text-[#0F2740]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Aktifkan kuis
          </label>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
          >
            {saving ? 'Menyimpan...' : editingId ? 'Perbarui Kuis' : 'Simpan Kuis'}
          </button>
        </div>
      </form>

      {/* Existing Quiz List */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#EFF7FC] border-b border-[#CBE0EE] font-semibold text-sm text-[#0F2740]">
          Daftar Kuis ({quizzes.length})
        </div>
        <div className="divide-y divide-[#F3ECDE]">
          {quizzes.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">Belum ada kuis tersimpan.</p>
          ) : (
            quizzes.map((q) => (
              <div key={q.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#0F2740]">{q.title}</p>
                  <p className="text-slate-500">
                    {q.bookTitle} · {q.questions.length} soal · {q.difficulty} · +{q.rewardXp} XP
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onToggleQuiz(q)}
                    className={`px-2 py-1 rounded font-semibold ${
                      q.isActive ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {q.isActive ? 'Aktif' : 'Nonaktif'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteQuiz(q.id)}
                    className="p-1.5 text-[#B91C1C] hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * 13. ADMIN: QUEST MANAGEMENT
 * ===================================================================== */
export function AdminQuestsTab({
  quests,
  participants,
  onSaveQuest,
  onDeleteQuest,
  onToggleQuest,
  onSeedDefaults,
}: {
  quests: ReadingQuest[];
  participants: QuestParticipant[];
  onSaveQuest: (q: Omit<ReadingQuest, 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteQuest: (id: string) => Promise<void>;
  onToggleQuest: (q: ReadingQuest) => Promise<void>;
  onSeedDefaults: () => Promise<void>;
}) {
  const today = todayIsoDate();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [questType, setQuestType] = useState<QuestType>('daily');
  const [actionType, setActionType] = useState<QuestActionType>('add_to_shelf');
  const [targetValue, setTargetValue] = useState(1);
  const [rewardType, setRewardType] = useState<QuestRewardType>('xp');
  const [rewardLabel, setRewardLabel] = useState('+45 XP Literasi');
  const [rewardXp, setRewardXp] = useState(45);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSaveQuest({
        id: editingId || `quest_${Date.now().toString(36)}`,
        title: title.trim(),
        description: description.trim() || title.trim(),
        questType,
        actionType,
        iconName: 'flame',
        targetValue: Math.max(1, Number(targetValue) || 1),
        rewardType,
        rewardLabel: rewardLabel.trim() || `+${rewardXp} XP`,
        rewardXp: Math.max(0, Number(rewardXp) || 0),
        startDate,
        endDate: endDate >= startDate ? endDate : startDate,
        maxClaims: 1,
        isActive,
        isArchived: false,
      });
      setEditingId(null);
      setTitle('');
      setDescription('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-[#CBE0EE] rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#0F2740] flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#0284C7]" />
              {editingId ? 'Edit Quest' : 'Buat Quest Baru'}
            </h3>
            {quests.length === 0 && (
              <button
                type="button"
                onClick={() => void onSeedDefaults()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0369A1] hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Muat 5 Quest Awal
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input
              required
              placeholder="Nama Quest"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
            <select
              value={questType}
              onChange={(e) => setQuestType(e.target.value as QuestType)}
              className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            >
              <option value="daily">Daily Quest</option>
              <option value="weekly">Weekly Quest</option>
              <option value="special">Special Quest</option>
            </select>
          </div>
          <textarea
            rows={2}
            placeholder="Deskripsi misi..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <select
              value={actionType}
              onChange={(e) => setActionType(e.target.value as QuestActionType)}
              className="col-span-2 px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            >
              {(Object.keys(QUEST_ACTION_LABELS) as QuestActionType[]).map((a) => (
                <option key={a} value={a}>
                  {QUEST_ACTION_LABELS[a]}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={targetValue}
              onChange={(e) => setTargetValue(Number(e.target.value))}
              placeholder="Target"
              className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
            <input
              type="number"
              min={0}
              value={rewardXp}
              onChange={(e) => setRewardXp(Number(e.target.value))}
              placeholder="XP"
              className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <select
              value={rewardType}
              onChange={(e) => setRewardType(e.target.value as QuestRewardType)}
              className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            >
              <option value="xp">Hadiah XP</option>
              <option value="badge">Hadiah Badge</option>
              <option value="decoration">Item Dekorasi</option>
            </select>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
          </div>
          <input
            placeholder="Label Hadiah (mis. +45 XP Literasi)"
            value={rewardLabel}
            onChange={(e) => setRewardLabel(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Aktifkan quest
            </label>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
            >
              {saving ? 'Menyimpan...' : 'Simpan Quest'}
            </button>
          </div>
        </form>

        {/* Live Preview */}
        <div className="lg:col-span-5 bg-[#EFF7FC] border border-[#CBE0EE] rounded-2xl p-6 space-y-3">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#0369A1]">
            Pratinjau Kartu Quest
          </p>
          <div className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-3 shadow-xs">
            <span className="inline-block px-2 py-0.5 text-[10px] font-semibold rounded bg-[#E0F2FE] text-[#0369A1] uppercase">
              {questType} Quest
            </span>
            <h4 className="text-base font-semibold text-[#0F2740]">
              {title || 'Judul Quest Anda'}
            </h4>
            <p className="text-xs text-slate-600">
              {description || 'Deskripsi misi akan tampil di sini.'}
            </p>
            <p className="text-[11px] font-semibold text-[#0369A1]">
              Target: {targetValue} · Hadiah: {rewardLabel || `+${rewardXp} XP`}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#DCE7EE] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#EFF7FC] border-b border-[#CBE0EE] text-sm font-semibold text-[#0F2740]">
          Daftar Quest ({quests.length}) · Total Partisipan ({participants.length})
        </div>
        <div className="divide-y divide-[#F3ECDE]">
          {quests.map((q) => {
            const qParts = participants.filter((p) => p.questId === q.id);
            const claimed = qParts.filter((p) => p.status === 'claimed').length;
            return (
              <div key={q.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#0F2740]">
                    {q.title}{' '}
                    <span className="font-mono text-[10px] uppercase text-[#0369A1]">
                      ({q.questType})
                    </span>
                  </p>
                  <p className="text-slate-500">
                    {qParts.length} peserta · {claimed} selesai · {q.startDate} s.d. {q.endDate}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onToggleQuest(q)}
                    className={`px-2 py-1 rounded font-semibold ${
                      q.isActive ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {q.isActive ? 'Aktif' : 'Nonaktif'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(q.id);
                      setTitle(q.title);
                      setDescription(q.description);
                      setQuestType(q.questType);
                      setActionType(q.actionType);
                      setTargetValue(q.targetValue);
                      setRewardType(q.rewardType);
                      setRewardLabel(q.rewardLabel);
                      setRewardXp(q.rewardXp);
                      setStartDate(q.startDate);
                      setEndDate(q.endDate);
                      setIsActive(q.isActive);
                    }}
                    className="p-1.5 text-[#0369A1] hover:bg-[#EFF7FC] rounded"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteQuest(q.id)}
                    className="p-1.5 text-[#B91C1C] hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * 14. ADMIN: LEVEL & XP MANAGEMENT
 * ===================================================================== */
export function AdminLevelXpTab({
  members,
  levels,
  xpRules,
  transactions,
  onSaveLevel,
  onSaveXpRule,
  onAdjustMemberXp,
}: {
  members: UserProfile[];
  levels: LevelConfig[];
  xpRules: XpRuleConfig[];
  transactions: XpTransaction[];
  onSaveLevel: (lvl: Omit<LevelConfig, 'updatedAt'>) => Promise<void>;
  onSaveXpRule: (rule: Omit<XpRuleConfig, 'updatedAt'>) => Promise<void>;
  onAdjustMemberXp: (userId: string, userName: string, amount: number, reason: string) => Promise<void>;
}) {
  const [targetUid, setTargetUid] = useState(members[0]?.uid || '');
  const [adjustAmount, setAdjustAmount] = useState(50);
  const [adjustReason, setAdjustReason] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const memberXpDist = useMemo(() => {
    const xpMap = new Map<string, number>();
    transactions.forEach((tx) => {
      xpMap.set(tx.userId, (xpMap.get(tx.userId) || 0) + tx.amount);
    });
    const counts = new Map<number, number>();
    members.forEach((m) => {
      const info = computeLevelInfo(xpMap.get(m.uid) || 0, levels);
      counts.set(info.currentLevel.level, (counts.get(info.currentLevel.level) || 0) + 1);
    });
    return counts;
  }, [members, transactions, levels]);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    const member = members.find((m) => m.uid === targetUid);
    if (!member || !adjustReason.trim() || adjustAmount === 0) return;
    await onAdjustMemberXp(member.uid, member.displayName, adjustAmount, adjustReason.trim());
    setAdjustReason('');
    setMsg(`Koreksi ${adjustAmount > 0 ? `+${adjustAmount}` : adjustAmount} XP untuk ${member.displayName} tercatat.`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-3">
        <h3 className="text-base font-semibold text-[#0F2740] flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#0284C7]" />
          Distribusi Level Anggota
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[...levels]
            .sort((a, b) => a.level - b.level)
            .map((lvl) => (
              <div key={lvl.id} className="bg-[#FAF6EE] border border-[#DCE7EE] rounded-xl p-3 text-center">
                <p className="text-[11px] font-mono text-[#0369A1]">LVL {lvl.level}</p>
                <p className="text-xs font-semibold text-[#0F2740] truncate">{lvl.name}</p>
                <p className="text-xl font-bold font-mono text-[#0F2740] mt-1">
                  {memberXpDist.get(lvl.level) || 0}
                </p>
              </div>
            ))}
        </div>
      </div>

      {/* XP Rules Editor */}
      <div className="bg-white border border-[#CBE0EE] rounded-2xl p-5 space-y-3">
        <h3 className="text-base font-semibold text-[#0F2740]">Aturan Nilai XP per Aktivitas</h3>
        <div className="divide-y divide-[#F3ECDE]">
          {xpRules.map((rule) => (
            <div key={rule.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-medium text-[#0F2740]">{rule.label}</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  defaultValue={rule.points}
                  onBlur={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    if (val !== rule.points) void onSaveXpRule({ ...rule, points: val });
                  }}
                  className="w-20 px-2 py-1 bg-[#FAF6EE] border border-[#CBE0EE] rounded font-mono text-right"
                />
                <span className="text-slate-500">XP</span>
                <button
                  type="button"
                  onClick={() => void onSaveXpRule({ ...rule, isActive: !rule.isActive })}
                  className={`px-2 py-1 rounded font-semibold ${
                    rule.isActive ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {rule.isActive ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Level Names Editor */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-3">
        <h3 className="text-base font-semibold text-[#0F2740]">Konfigurasi Nama &amp; Syarat Level</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[...levels]
            .sort((a, b) => a.level - b.level)
            .map((lvl) => (
              <div key={lvl.id} className="p-3 bg-[#FAF6EE] border border-[#DCE7EE] rounded-xl flex items-center gap-2 text-xs">
                <span className="font-mono font-bold text-[#0369A1] w-10">L{lvl.level}</span>
                <input
                  defaultValue={lvl.name}
                  onBlur={(e) => {
                    if (e.target.value.trim() && e.target.value.trim() !== lvl.name) {
                      void onSaveLevel({ ...lvl, name: e.target.value.trim() });
                    }
                  }}
                  className="flex-1 px-2 py-1 bg-white border border-[#CBE0EE] rounded"
                />
                <input
                  type="number"
                  min={0}
                  defaultValue={lvl.minXp}
                  onBlur={(e) => {
                    const v = Math.max(0, Number(e.target.value) || 0);
                    if (v !== lvl.minXp) void onSaveLevel({ ...lvl, minXp: v });
                  }}
                  className="w-20 px-2 py-1 bg-white border border-[#CBE0EE] rounded font-mono text-right"
                />
                <span className="text-slate-500">XP</span>
              </div>
            ))}
        </div>
      </div>

      {/* Manual XP Adjustment (logged to Activity Log) */}
      <form
        onSubmit={handleAdjust}
        className="bg-white border border-[#CBE0EE] rounded-2xl p-5 space-y-3"
      >
        <h3 className="text-base font-semibold text-[#0F2740]">
          Koreksi XP Anggota (Tercatat di Activity Log)
        </h3>
        {msg && <p className="text-xs font-medium text-emerald-700">{msg}</p>}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <select
            value={targetUid}
            onChange={(e) => setTargetUid(e.target.value)}
            className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            {members.map((m) => (
              <option key={m.uid} value={m.uid}>
                {m.displayName} ({m.email})
              </option>
            ))}
          </select>
          <input
            type="number"
            value={adjustAmount}
            onChange={(e) => setAdjustAmount(Number(e.target.value))}
            placeholder="+/- XP"
            className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg font-mono"
          />
          <input
            required
            placeholder="Alasan koreksi wajib diisi..."
            value={adjustReason}
            onChange={(e) => setAdjustReason(e.target.value)}
            className="md:col-span-2 px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
        >
          Terapkan Koreksi XP
        </button>
      </form>

      {/* Transaction Audit History */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#EFF7FC] border-b border-[#CBE0EE] text-sm font-semibold text-[#0F2740]">
          Riwayat Transaksi XP Terbaru ({transactions.length})
        </div>
        <div className="divide-y divide-[#F3ECDE] max-h-72 overflow-y-auto">
          {transactions.slice(0, 40).map((tx) => (
            <div key={tx.id} className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-medium text-[#0F2740]">
                  {tx.userName} · {tx.reason}
                </p>
                <p className="text-[11px] text-slate-500">
                  {XP_SOURCE_LABELS[tx.sourceType]} · {formatTanggalId(tx.createdAt, true)}
                </p>
              </div>
              <span
                className={`font-mono font-semibold ${
                  tx.amount >= 0 ? 'text-emerald-700' : 'text-[#B91C1C]'
                }`}
              >
                {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} XP
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * 15. ADMIN: READING ROOM & DECORATIONS
 * ===================================================================== */
export function AdminRoomDecorationsTab({
  decorations,
  themes,
  rooms,
  onSaveDecoration,
  onDeleteDecoration,
  onToggleDecoration,
  onSaveTheme,
}: {
  decorations: RoomDecorationItem[];
  themes: RoomTheme[];
  rooms: MemberReadingRoom[];
  onSaveDecoration: (item: Omit<RoomDecorationItem, 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteDecoration: (id: string) => Promise<void>;
  onToggleDecoration: (item: RoomDecorationItem) => Promise<void>;
  onSaveTheme: (theme: Omit<RoomTheme, 'updatedAt'>) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<RoomDecorationCategory>('ornamen');
  const [artworkKey, setArtworkKey] = useState('ornament_books');
  const [imageUrl, setImageUrl] = useState('');
  const [colorAccent, setColorAccent] = useState('#0284C7');
  const [unlockSource, setUnlockSource] = useState<RoomUnlockSource>('free');
  const [unlockLevel, setUnlockLevel] = useState(2);
  const [uploading, setUploading] = useState(false);

  const usageCounts = useMemo(() => {
    const m = new Map<string, number>();
    rooms.forEach((r) => {
      (r.placements || []).forEach((p) => {
        m.set(p.decorationId, (m.get(p.decorationId) || 0) + 1);
      });
    });
    return m;
  }, [rooms]);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const ref = storageRef(storage, `decorations/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
      await uploadBytes(ref, file);
      const url = await getDownloadURL(ref);
      setImageUrl(url);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSaveDecoration({
      id: `deco_${Date.now().toString(36)}`,
      name: name.trim(),
      description: description.trim() || name.trim(),
      category,
      artworkKey,
      imageUrl: imageUrl.trim() || undefined,
      colorAccent,
      unlockSource,
      unlockLevel: unlockSource === 'level' ? unlockLevel : undefined,
      isActive: true,
      defaultScale: 1,
    });
    setName('');
    setDescription('');
    setImageUrl('');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Item Dekorasi</p>
          <p className="text-2xl font-semibold font-mono text-[#0F2740]">{decorations.length}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Tema Ruangan</p>
          <p className="text-2xl font-semibold font-mono text-[#0369A1]">{themes.length}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Ruang Anggota Tersimpan</p>
          <p className="text-2xl font-semibold font-mono text-emerald-700">{rooms.length}</p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#CBE0EE] rounded-2xl p-6 space-y-4"
      >
        <h3 className="text-base font-semibold text-[#0F2740] flex items-center gap-2">
          <Paintbrush className="w-4 h-4 text-[#0284C7]" />
          Tambah Item Dekorasi Baru
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <input
            required
            placeholder="Nama dekorasi..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as RoomDecorationCategory)}
            className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            {(['meja', 'kursi', 'rak', 'lampu', 'karpet', 'tanaman', 'lukisan', 'jam', 'jendela', 'tirai', 'ornamen'] as const).map(
              (c) => (
                <option key={c} value={c}>
                  Kategori: {c}
                </option>
              )
            )}
          </select>
          <select
            value={unlockSource}
            onChange={(e) => setUnlockSource(e.target.value as RoomUnlockSource)}
            className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            <option value="free">Gratis</option>
            <option value="level">Syarat Level</option>
            <option value="quest">Hadiah Quest</option>
            <option value="badge">Hadiah Badge</option>
            <option value="admin">Hadiah Khusus Admin</option>
          </select>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <input
            placeholder="Deskripsi singkat..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <select
            value={artworkKey}
            onChange={(e) => setArtworkKey(e.target.value)}
            className="px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            {[
              'desk_oak',
              'chair_blue',
              'shelf_tall',
              'window_arch',
              'curtain_cream',
              'plant_monstera',
              'plant_bonsai',
              'rug_sky',
              'rug_cream',
              'lamp_warm',
              'lamp_ceiling',
              'painting_sky',
              'clock_classic',
              'ornament_books',
            ].map((k) => (
              <option key={k} value={k}>
                Ilustrasi: {k}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={colorAccent}
              onChange={(e) => setColorAccent(e.target.value)}
              className="w-10 h-9 rounded border border-[#CBE0EE]"
            />
            {unlockSource === 'level' && (
              <input
                type="number"
                min={1}
                value={unlockLevel}
                onChange={(e) => setUnlockLevel(Number(e.target.value))}
                placeholder="Level"
                className="w-20 px-2 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
              />
            )}
            <label className="inline-flex items-center gap-1 px-2.5 py-2 bg-[#EFF7FC] border border-[#CBE0EE] rounded-lg cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? '...' : 'Unggah'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUpload(f);
                }}
              />
            </label>
          </div>
        </div>
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
        >
          Simpan Item Dekorasi
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {decorations.map((d) => (
          <div key={d.id} className="bg-white border border-[#DCE7EE] rounded-xl p-4 flex gap-3 items-center">
            <div className="w-16 h-16 shrink-0 flex items-center justify-center bg-[#FAF6EE] rounded-lg border border-[#DCE7EE]">
              <RoomDecorationSvg artworkKey={d.artworkKey} colorAccent={d.colorAccent} className="w-14 h-14" />
            </div>
            <div className="flex-1 min-w-0 text-xs space-y-1">
              <p className="font-semibold text-[#0F2740] truncate">{d.name}</p>
              <p className="text-slate-500">
                {d.category} · {d.unlockSource}
                {d.unlockLevel ? ` L${d.unlockLevel}` : ''} · Dipakai {usageCounts.get(d.id) || 0}x
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void onToggleDecoration(d)}
                  className={`px-2 py-0.5 rounded font-semibold ${
                    d.isActive ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {d.isActive ? 'Aktif' : 'Nonaktif'}
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteDecoration(d.id)}
                  className="text-[#B91C1C]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Themes Toggle List */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-3">
        <h3 className="text-base font-semibold text-[#0F2740]">Kelola Tema Ruangan</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {themes.map((t) => (
            <div key={t.id} className="p-3 rounded-xl border border-[#DCE7EE] flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-[#0F2740]">{t.name}</p>
                <p className="text-slate-500">{t.description}</p>
              </div>
              <button
                type="button"
                onClick={() => void onSaveTheme({ ...t, isActive: !t.isActive })}
                className={`px-2.5 py-1 rounded font-semibold shrink-0 ${
                  t.isActive ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {t.isActive ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * SYSTEM PANELS: REPORTS, ACTIVITY LOG, NOTIFICATIONS, SETTINGS
 * ===================================================================== */
export function AdminShelfAndSystemPanel({
  mode,
  readingList,
  shelfConfig,
  notifications,
  activityLogs,
  booksCount,
  membersCount,
  quizzesCount,
  questsCount,
  onSaveShelfConfig,
}: {
  mode: 'laporan' | 'activity-log' | 'notifikasi' | 'pengaturan-sistem';
  readingList: ReadingListEntry[];
  shelfConfig: ShelfConfig;
  notifications: LibraryNotification[];
  activityLogs: AdminActivityLog[];
  booksCount: number;
  membersCount: number;
  quizzesCount: number;
  questsCount: number;
  onSaveShelfConfig: (cfg: Omit<ShelfConfig, 'updatedAt'>) => Promise<void>;
}) {
  const [maxBooks, setMaxBooks] = useState(shelfConfig.maxBooksPerShelf);
  const [allowNotes, setAllowNotes] = useState(shelfConfig.allowPersonalNotes);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  if (mode === 'activity-log') {
    return (
      <div className="bg-white border border-[#DCE7EE] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#EFF7FC] border-b border-[#CBE0EE] font-semibold text-sm text-[#0F2740] flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#0284C7]" />
          Activity Log Sistem ({activityLogs.length})
        </div>
        <div className="divide-y divide-[#F3ECDE] max-h-[520px] overflow-y-auto">
          {activityLogs.length === 0 ? (
            <p className="p-8 text-xs text-slate-500 text-center">
              Belum ada catatan aktivitas administratif.
            </p>
          ) : (
            activityLogs.map((log) => (
              <div key={log.id} className="p-4 text-xs flex flex-wrap justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#0F2740]">{log.summary}</p>
                  <p className="text-slate-500">
                    Oleh {log.actorName} · {log.action} ({log.targetType})
                    {log.reason ? ` · Alasan: ${log.reason}` : ''}
                  </p>
                </div>
                <span className="text-slate-400 font-mono">
                  {formatTanggalId(log.createdAt, true)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (mode === 'notifikasi') {
    return (
      <div className="bg-white border border-[#DCE7EE] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#EFF7FC] border-b border-[#CBE0EE] font-semibold text-sm text-[#0F2740] flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#0284C7]" />
          Seluruh Notifikasi Sistem ({notifications.length})
        </div>
        <div className="divide-y divide-[#F3ECDE] max-h-[520px] overflow-y-auto">
          {notifications.slice(0, 60).map((n) => (
            <div key={n.id} className="p-4 text-xs flex justify-between gap-3">
              <div>
                <p className="font-semibold text-[#0F2740]">{n.title}</p>
                <p className="text-slate-600">{n.message}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Penerima: {n.userName}</p>
              </div>
              <span className="text-slate-400 shrink-0">{formatTanggalId(n.createdAt, true)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'pengaturan-sistem') {
    return (
      <div className="bg-white border border-[#CBE0EE] rounded-2xl p-6 space-y-4 max-w-xl">
        <h3 className="text-base font-semibold text-[#0F2740] flex items-center gap-2">
          <Settings className="w-4 h-4 text-[#0284C7]" />
          Pengaturan Sistem Rak Personal &amp; Platform
        </h3>
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-medium text-[#0F2740]">Batas Maksimal Buku per Rak Anggota</span>
            <input
              type="number"
              min={10}
              max={1000}
              value={maxBooks}
              onChange={(e) => setMaxBooks(Number(e.target.value))}
              className="w-36 px-3 py-2 bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg font-mono"
            />
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={allowNotes}
              onChange={(e) => setAllowNotes(e.target.checked)}
            />
            Izinkan anggota menyimpan catatan pribadi di Rak Buku Personal
          </label>
          <p className="text-[11px] text-slate-500">
            Catatan pribadi anggota dilindungi aturan Firestore sehingga administrator tidak membaca isi catatan personal.
          </p>
          {savedMsg && <p className="text-emerald-700 font-medium">{savedMsg}</p>}
          <button
            type="button"
            onClick={async () => {
              await onSaveShelfConfig({
                ...shelfConfig,
                maxBooksPerShelf: Math.max(10, Number(maxBooks) || 200),
                allowPersonalNotes: allowNotes,
              });
              setSavedMsg('Pengaturan sistem berhasil disimpan.');
            }}
            className="px-4 py-2 font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
          >
            Simpan Pengaturan
          </button>
        </div>
      </div>
    );
  }

  // Laporan (Aggregate Shelf & Platform Summary)
  const shelfCounts = {
    want_to_read: readingList.filter((r) => r.status === 'want_to_read').length,
    reading: readingList.filter((r) => r.status === 'reading').length,
    completed: readingList.filter((r) => r.status === 'completed').length,
    paused: readingList.filter((r) => r.status === 'paused').length,
  };
  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-semibold text-[#0F2740] flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#0284C7]" />
          Ringkasan Laporan Platform &amp; Rak Buku Personal (Agregat)
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-[#FAF6EE] border border-[#DCE7EE]">
            <p className="text-slate-500">Total Katalog</p>
            <p className="text-2xl font-bold font-mono text-[#0F2740]">{booksCount}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#FAF6EE] border border-[#DCE7EE]">
            <p className="text-slate-500">Total Anggota</p>
            <p className="text-2xl font-bold font-mono text-[#0F2740]">{membersCount}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#EFF7FC] border border-[#CBE0EE]">
            <p className="text-[#0369A1]">Total Kuis Aktif</p>
            <p className="text-2xl font-bold font-mono text-[#0369A1]">{quizzesCount}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#EFF7FC] border border-[#CBE0EE]">
            <p className="text-[#0369A1]">Total Quest</p>
            <p className="text-2xl font-bold font-mono text-[#0369A1]">{questsCount}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs pt-2">
          <div className="p-4 rounded-xl border border-[#DCE7EE]">
            <p className="text-slate-500">Ingin Dibaca</p>
            <p className="text-xl font-semibold font-mono">{shelfCounts.want_to_read}</p>
          </div>
          <div className="p-4 rounded-xl border border-[#DCE7EE]">
            <p className="text-slate-500">Sedang Dibaca</p>
            <p className="text-xl font-semibold font-mono">{shelfCounts.reading}</p>
          </div>
          <div className="p-4 rounded-xl border border-[#DCE7EE]">
            <p className="text-slate-500">Selesai Dibaca</p>
            <p className="text-xl font-semibold font-mono text-emerald-700">
              {shelfCounts.completed}
            </p>
          </div>
          <div className="p-4 rounded-xl border border-[#DCE7EE]">
            <p className="text-slate-500">Ditunda</p>
            <p className="text-xl font-semibold font-mono">{shelfCounts.paused}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
