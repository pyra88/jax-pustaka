import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  History,
  PlayCircle,
  RotateCcw,
  Send,
  XCircle,
  Zap,
} from 'lucide-react';
import type { Book, LiteracyQuiz, QuizAttempt } from '../types';
import { formatTanggalId } from '../utils/formatters';
import { BookCoverImage } from './BookCoverImage';

interface QuizViewProps {
  quizzes: LiteracyQuiz[];
  books: Book[];
  myAttempts: QuizAttempt[];
  isSignedIn: boolean;
  isSuspended: boolean;
  onRequireLogin: () => void;
  onSubmitQuiz: (
    quiz: LiteracyQuiz,
    answers: Record<string, string>,
    durationSeconds: number
  ) => Promise<QuizAttempt>;
  onOpenBookDetail: (book: Book) => void;
}

const DRAFT_KEY_PREFIX = 'tatanglib_quiz_draft_';

const DIFFICULTY_META = {
  mudah: { label: 'Mudah', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  sedang: { label: 'Sedang', cls: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]' },
  sulit: { label: 'Sulit', cls: 'bg-red-50 text-[#B91C1C] border-red-200' },
} as const;

export function QuizView({
  quizzes,
  books,
  myAttempts,
  isSignedIn,
  isSuspended,
  onRequireLogin,
  onSubmitQuiz,
  onOpenBookDetail,
}: QuizViewProps) {
  const [subTab, setSubTab] = useState<'daftar' | 'riwayat'>('daftar');
  const [activeQuiz, setActiveQuiz] = useState<LiteracyQuiz | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [startedAtMs, setStartedAtMs] = useState<number>(0);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [viewResult, setViewResult] = useState<QuizAttempt | null>(null);

  const bookById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const activeQuizzes = useMemo(() => quizzes.filter((q) => q.isActive), [quizzes]);

  const attemptsByQuiz = useMemo(() => {
    const m = new Map<string, QuizAttempt[]>();
    myAttempts.forEach((a) => {
      const list = m.get(a.quizId) || [];
      list.push(a);
      m.set(a.quizId, list);
    });
    return m;
  }, [myAttempts]);

  // Persist draft answers in sessionStorage so accidental refresh won't lose progress
  useEffect(() => {
    if (!activeQuiz) return;
    try {
      sessionStorage.setItem(
        `${DRAFT_KEY_PREFIX}${activeQuiz.id}`,
        JSON.stringify({ answers, currentIdx, startedAtMs })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [activeQuiz, answers, currentIdx, startedAtMs]);

  // Live countdown timer when quiz has durationMinutes > 0
  useEffect(() => {
    if (!activeQuiz || activeQuiz.durationMinutes <= 0 || submitting) return;
    const totalSec = activeQuiz.durationMinutes * 60;
    const tick = () => {
      const elapsed = Math.floor((Date.now() - startedAtMs) / 1000);
      const left = Math.max(0, totalSec - elapsed);
      setRemainingSec(left);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [activeQuiz, startedAtMs, submitting]);

  const startQuiz = (quiz: LiteracyQuiz) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setSubmitError(null);
    setViewResult(null);
    setConfirmOpen(false);
    let restored: { answers?: Record<string, string>; currentIdx?: number; startedAtMs?: number } | null = null;
    try {
      const raw = sessionStorage.getItem(`${DRAFT_KEY_PREFIX}${quiz.id}`);
      if (raw) restored = JSON.parse(raw);
    } catch {
      restored = null;
    }
    setActiveQuiz(quiz);
    setAnswers(restored?.answers || {});
    setCurrentIdx(
      typeof restored?.currentIdx === 'number'
        ? Math.min(Math.max(0, restored.currentIdx), Math.max(0, quiz.questions.length - 1))
        : 0
    );
    setStartedAtMs(restored?.startedAtMs || Date.now());
  };

  const handleExitQuiz = () => {
    setActiveQuiz(null);
    setConfirmOpen(false);
    setSubmitError(null);
  };

  const handleConfirmSubmit = async () => {
    if (!activeQuiz) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const elapsed = Math.max(1, Math.floor((Date.now() - startedAtMs) / 1000));
      const attempt = await onSubmitQuiz(activeQuiz, answers, elapsed);
      try {
        sessionStorage.removeItem(`${DRAFT_KEY_PREFIX}${activeQuiz.id}`);
      } catch {
        // ignore
      }
      setConfirmOpen(false);
      setActiveQuiz(null);
      setViewResult(attempt);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengirim jawaban kuis.');
    } finally {
      setSubmitting(false);
    }
  };

  // Auto-submit when timer hits zero
  useEffect(() => {
    if (activeQuiz && remainingSec === 0 && !submitting && activeQuiz.durationMinutes > 0) {
      void handleConfirmSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSec]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // RESULT VIEW
  if (viewResult) {
    const quizRef = quizzes.find((q) => q.id === viewResult.quizId);
    const wrongCount = viewResult.totalQuestions - viewResult.correctCount;
    return (
      <section className="space-y-6">
        <button
          type="button"
          onClick={() => setViewResult(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0369A1] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Daftar Kuis
        </button>

        <div className="bg-white border border-[#CBE0EE] rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DCE7EE] pb-5">
            <div className="space-y-1">
              <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
                Hasil Kuis Literasi
              </p>
              <h2 className="text-2xl font-semibold text-[#0F2740]">{viewResult.quizTitle}</h2>
              <p className="text-xs text-slate-500">
                Buku: {viewResult.bookTitle} · Durasi: {viewResult.durationSeconds} detik ·{' '}
                {viewResult.gradedBy === 'server'
                  ? 'Dinilai server'
                  : 'Mode pratinjau lokal'}
              </p>
            </div>
            <div
              className={`px-4 py-2 rounded-xl border text-center shrink-0 ${
                viewResult.passed
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-[#B91C1C]'
              }`}
            >
              <p className="text-[11px] font-mono uppercase">Skor Akhir</p>
              <p className="text-3xl font-bold font-mono tabular-nums">{viewResult.scorePercent}%</p>
              <p className="text-[11px] font-semibold">
                {viewResult.passed ? 'Lulus' : 'Belum Lulus'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-[#FAF6EE] border border-[#DCE7EE] rounded-xl p-4">
              <p className="text-xs text-slate-500">Jawaban Benar</p>
              <p className="text-2xl font-semibold font-mono text-emerald-700 tabular-nums">
                {viewResult.correctCount}
              </p>
            </div>
            <div className="bg-[#FAF6EE] border border-[#DCE7EE] rounded-xl p-4">
              <p className="text-xs text-slate-500">Jawaban Salah</p>
              <p className="text-2xl font-semibold font-mono text-[#B91C1C] tabular-nums">
                {wrongCount}
              </p>
            </div>
            <div className="bg-[#FAF6EE] border border-[#DCE7EE] rounded-xl p-4">
              <p className="text-xs text-slate-500">Total Soal</p>
              <p className="text-2xl font-semibold font-mono text-[#0F2740] tabular-nums">
                {viewResult.totalQuestions}
              </p>
            </div>
            <div className="bg-[#EFF7FC] border border-[#CBE0EE] rounded-xl p-4">
              <p className="text-xs text-[#0369A1]">XP Diperoleh</p>
              <p className="text-2xl font-semibold font-mono text-[#0369A1] tabular-nums inline-flex items-center gap-1">
                <Zap className="w-4 h-4" />+{viewResult.xpAwarded}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-semibold text-[#0F2740]">Pembahasan Setiap Soal</h3>
            {viewResult.results.map((r, idx) => {
              const q = quizRef?.questions.find((item) => item.id === r.questionId);
              return (
                <div
                  key={r.questionId}
                  className={`rounded-xl border p-4 space-y-2 ${
                    r.isCorrect ? 'bg-emerald-50/40 border-emerald-200' : 'bg-red-50/40 border-red-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-[#0F2740]">
                      {idx + 1}. {q?.prompt || `Soal ${idx + 1}`}
                    </p>
                    {r.isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-[#B91C1C] shrink-0" />
                    )}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2 text-xs">
                    <p className="text-slate-700">
                      <span className="font-semibold">Jawaban Anda:</span> {r.userAnswer}
                    </p>
                    <p className="text-emerald-800">
                      <span className="font-semibold">Jawaban Benar:</span> {r.correctAnswer}
                    </p>
                  </div>
                  <p className="text-xs text-slate-600 bg-white/80 rounded-lg px-3 py-2 border border-black/5">
                    <span className="font-semibold text-[#0F2740]">Pembahasan:</span> {r.explanation}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  // QUIZ TAKING VIEW (Never reveals answer keys before submission)
  if (activeQuiz) {
    const q = activeQuiz.questions[currentIdx];
    const answeredCount = activeQuiz.questions.filter((item) => Boolean((answers[item.id] ?? '').trim())).length;
    const progressPct = Math.round((answeredCount / Math.max(1, activeQuiz.questions.length)) * 100);

    return (
      <section className="space-y-6 max-w-3xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CBE0EE] pb-4">
          <button
            type="button"
            onClick={handleExitQuiz}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F2740]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Simpan Sementara &amp; Keluar
          </button>
          {activeQuiz.durationMinutes > 0 && remainingSec !== null && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-mono text-xs font-semibold border ${
                remainingSec < 60
                  ? 'bg-red-50 text-[#B91C1C] border-red-200'
                  : 'bg-[#EFF7FC] text-[#0369A1] border-[#CBE0EE]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {formatTimer(remainingSec)}
            </span>
          )}
        </div>

        <div className="bg-white border border-[#CBE0EE] rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
              <span className="font-semibold text-[#0F2740]">{activeQuiz.title}</span>
              <span className="font-mono tabular-nums">
                {answeredCount}/{activeQuiz.questions.length} terjawab ({progressPct}%)
              </span>
            </div>
            <div className="h-2 bg-[#E0F2FE] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0284C7] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {activeQuiz.questions.map((item, idx) => {
                const isDone = Boolean((answers[item.id] ?? '').trim());
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`w-8 h-8 rounded-lg text-xs font-mono font-semibold border transition-colors ${
                      idx === currentIdx
                        ? 'bg-[#0369A1] text-white border-[#0369A1]'
                        : isDone
                          ? 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]'
                          : 'bg-[#FAF6EE] text-slate-600 border-[#DCE7EE] hover:border-[#0284C7]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {q && (
            <div className="space-y-4 pt-2 border-t border-[#DCE7EE]">
              <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
                Soal {currentIdx + 1} dari {activeQuiz.questions.length} ·{' '}
                {q.type === 'multiple_choice'
                  ? 'Pilihan Ganda'
                  : q.type === 'true_false'
                    ? 'Benar / Salah'
                    : 'Jawaban Singkat'}
              </p>
              <h3 className="text-lg font-semibold text-[#0F2740] leading-snug">{q.prompt}</h3>

              {q.type === 'short_answer' ? (
                <input
                  type="text"
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Ketik jawaban singkat Anda..."
                  className="w-full px-4 py-3 text-sm bg-[#FAF6EE] border border-[#CBE0EE] rounded-xl focus:border-[#0284C7]"
                />
              ) : (
                <div className="space-y-2.5">
                  {q.options.map((opt, oIdx) => {
                    const val = q.type === 'multiple_choice' ? String(oIdx) : opt;
                    const selected = (answers[q.id] ?? '') === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: val }))}
                        className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-colors flex items-center gap-3 ${
                          selected
                            ? 'bg-[#EFF7FC] border-[#0284C7] text-[#0F2740] font-medium'
                            : 'bg-[#FAF6EE]/60 border-[#DCE7EE] text-slate-700 hover:border-[#0284C7]'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 text-[10px] font-bold ${
                            selected ? 'border-[#0284C7] bg-[#0284C7] text-white' : 'border-slate-300'
                          }`}
                        >
                          {q.type === 'multiple_choice' ? String.fromCharCode(65 + oIdx) : ''}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {submitError && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-[#B91C1C] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {submitError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#DCE7EE]">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-[#CBE0EE] text-[#0F2740] bg-white disabled:opacity-40 hover:bg-[#EFF7FC]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Sebelumnya
            </button>
            <div className="flex items-center gap-2">
              {currentIdx < activeQuiz.questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIdx((i) => Math.min(activeQuiz.questions.length - 1, i + 1))
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
                >
                  Berikutnya
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#B91C1C] text-white hover:bg-[#991B1B]"
                >
                  <Send className="w-3.5 h-3.5" />
                  Kirim Jawaban
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Confirm Modal */}
        {confirmOpen && (
          <div className="fixed inset-0 z-50 bg-[#0F2740]/50 flex items-center justify-center p-4">
            <div className="bg-[#FAF6EE] border border-[#CBE0EE] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
              <h3 className="text-lg font-semibold text-[#0F2740]">Kirim Jawaban Kuis?</h3>
              <p className="text-sm text-slate-600">
                Anda telah menjawab <strong className="text-[#0F2740]">{answeredCount}</strong> dari{' '}
                <strong className="text-[#0F2740]">{activeQuiz.questions.length}</strong> soal.
                Setelah dikirim, jawaban tidak dapat diubah dan skor akan langsung dihitung.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#CBE0EE] bg-white text-[#0F2740]"
                >
                  Periksa Lagi
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmSubmit()}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] disabled:opacity-60"
                >
                  {submitting ? 'Menilai...' : 'Ya, Kirim Sekarang'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="space-y-8">
      <div className="border-b border-[#CBE0EE] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Evaluasi Pemahaman Bacaan
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740]">
            Kuis Literasi
          </h2>
          <p className="text-sm text-slate-600">
            Uji pemahaman setelah membaca koleksi Tatang Lib dan raih XP tambahan setiap lulus kuis.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#E0F2FE] border border-[#CBE0EE] rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setSubTab('daftar')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              subTab === 'daftar' ? 'bg-white text-[#0F2740] shadow-xs' : 'text-slate-600'
            }`}
          >
            Daftar Kuis ({activeQuizzes.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('riwayat')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              subTab === 'riwayat' ? 'bg-white text-[#0F2740] shadow-xs' : 'text-slate-600'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Riwayat ({myAttempts.length})
          </button>
        </div>
      </div>

      {subTab === 'daftar' ? (
        activeQuizzes.length === 0 ? (
          <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center space-y-2">
            <Award className="w-8 h-8 text-[#0284C7] mx-auto" />
            <p className="text-sm font-medium text-[#0F2740]">Belum ada kuis literasi aktif.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeQuizzes.map((quiz) => {
              const book = bookById.get(quiz.bookId);
              const tries = attemptsByQuiz.get(quiz.id) || [];
              const best = tries.reduce((m, a) => Math.max(m, a.scorePercent), 0);
              const hasDraft = (() => {
                try {
                  return Boolean(sessionStorage.getItem(`${DRAFT_KEY_PREFIX}${quiz.id}`));
                } catch {
                  return false;
                }
              })();
              const statusLabel =
                tries.length > 0
                  ? 'Sudah Selesai'
                  : hasDraft
                    ? 'Sedang Dikerjakan'
                    : 'Belum Dikerjakan';
              const maxedOut = quiz.maxAttempts > 0 && tries.length >= quiz.maxAttempts;
              const diff = DIFFICULTY_META[quiz.difficulty] || DIFFICULTY_META.sedang;

              return (
                <article
                  key={quiz.id}
                  className="bg-white border border-[#DCE7EE] rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#0284C7] transition-colors shadow-xs"
                >
                  <div className="p-5 space-y-4">
                    <div className="flex gap-4">
                      <div className="w-16 h-24 rounded-lg overflow-hidden border border-[#DCE7EE] shrink-0 bg-[#EFF7FC]">
                        <BookCoverImage
                          src={book?.coverUrl || quiz.bookCoverUrl || ''}
                          title={quiz.bookTitle}
                          author={book?.author || 'Tatang Lib'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="space-y-1.5 min-w-0">
                        <span
                          className={`inline-block px-2 py-0.5 text-[10px] font-semibold rounded border ${diff.cls}`}
                        >
                          {diff.label}
                        </span>
                        <h3 className="text-base font-semibold text-[#0F2740] line-clamp-2">
                          {quiz.title}
                        </h3>
                        <p className="text-xs text-slate-500 truncate">{quiz.bookTitle}</p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2">{quiz.description}</p>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F3ECDE] text-[11px]">
                      <div>
                        <p className="text-slate-400">Soal</p>
                        <p className="font-mono font-semibold text-[#0F2740]">
                          {quiz.questions.length} soal
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Durasi</p>
                        <p className="font-mono font-semibold text-[#0F2740]">
                          {quiz.durationMinutes > 0 ? `${quiz.durationMinutes} mnt` : 'Bebas'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Hadiah</p>
                        <p className="font-mono font-semibold text-[#0369A1]">+{quiz.rewardXp} XP</p>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 bg-[#EFF7FC]/70 border-t border-[#DCE7EE] flex items-center justify-between gap-2">
                    <div className="text-[11px]">
                      <p
                        className={`font-semibold ${
                          tries.length > 0
                            ? 'text-emerald-700'
                            : hasDraft
                              ? 'text-amber-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {statusLabel}
                      </p>
                      {tries.length > 0 && (
                        <p className="text-slate-500 font-mono">
                          Terbaik: {best}% ({tries.length}
                          {quiz.maxAttempts > 0 ? `/${quiz.maxAttempts}` : ''}x)
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {book && (
                        <button
                          type="button"
                          onClick={() => onOpenBookDetail(book)}
                          className="p-2 rounded-lg border border-[#CBE0EE] bg-white text-[#0369A1] hover:bg-[#E0F2FE]"
                          title="Lihat detail buku"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isSuspended || maxedOut}
                        onClick={() => startQuiz(quiz)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] disabled:opacity-45"
                      >
                        {tries.length > 0 ? (
                          <RotateCcw className="w-3.5 h-3.5" />
                        ) : (
                          <PlayCircle className="w-3.5 h-3.5" />
                        )}
                        {maxedOut ? 'Batas Habis' : hasDraft ? 'Lanjutkan' : tries.length > 0 ? 'Ulangi' : 'Mulai Kuis'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : myAttempts.length === 0 ? (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-12 text-center space-y-2">
          <History className="w-8 h-8 text-[#0284C7] mx-auto" />
          <p className="text-sm font-medium text-[#0F2740]">Belum ada riwayat pengerjaan kuis.</p>
          <p className="text-xs text-slate-500">Mulai kuis dari daftar untuk melihat perkembangan nilai Anda.</p>
        </div>
      ) : (
        <div className="bg-white border border-[#DCE7EE] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#EFF7FC] border-b border-[#CBE0EE] text-slate-600 uppercase font-mono">
                <tr>
                  <th className="py-3 px-4">Kuis / Buku</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Skor</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">XP</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3ECDE]">
                {myAttempts.map((a) => (
                  <tr key={a.id} className="hover:bg-[#FAF6EE]/60">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0F2740]">{a.quizTitle}</p>
                      <p className="text-slate-500">{a.bookTitle}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {formatTanggalId(a.submittedAt, true)}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-[#0F2740]">
                      {a.scorePercent}% ({a.correctCount}/{a.totalQuestions})
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          a.passed
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-red-50 text-[#B91C1C] border border-red-200'
                        }`}
                      >
                        {a.passed ? 'Lulus' : 'Belum Lulus'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#0369A1]">+{a.xpAwarded}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setViewResult(a)}
                        className="text-[#0369A1] font-semibold hover:underline"
                      >
                        Pembahasan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
