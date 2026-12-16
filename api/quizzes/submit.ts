import { FieldValue } from 'firebase-admin/firestore';
import { getAdminState } from '../../server/lib/firebaseAdmin.ts';
import { authenticateRequest, requireActiveAccount } from '../../server/lib/auth.ts';
import {
  applyCors,
  readJsonBody,
  requireMethod,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../../server/lib/http.ts';

interface SubmitBody {
  quizId?: string;
  answers?: Record<string, string>;
  durationSeconds?: number;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (!requireMethod(req, res, ['POST'])) return;

  const authCtx = await authenticateRequest(req, res);
  if (!authCtx || !requireActiveAccount(res, authCtx)) return;
  const decoded = authCtx.authUser;

  const body = (await readJsonBody(req)) as SubmitBody;
  const quizId = typeof body?.quizId === 'string' ? body.quizId.trim() : '';
  const answers = body?.answers && typeof body.answers === 'object' ? body.answers : {};
  const durationSeconds =
    typeof body?.durationSeconds === 'number' && Number.isFinite(body.durationSeconds)
      ? Math.max(0, Math.min(7200, Math.round(body.durationSeconds)))
      : 0;

  if (!quizId || !/^[a-zA-Z0-9_-]+$/.test(quizId)) {
    sendJson(res, 400, { error: 'ID kuis tidak valid.' });
    return;
  }

  const state = getAdminState();
  if (!state.adminDb) {
    // Graceful signal for environments without FIREBASE_SERVICE_ACCOUNT_KEY
    sendJson(res, 200, { serverGraded: false, reason: 'no_admin_db_credentials' });
    return;
  }

  try {
    const db = state.adminDb;
    const quizSnap = await db.collection('quizzes').doc(quizId).get();
    const keySnap = await db.collection('quizAnswerKeys').doc(quizId).get();
    if (!quizSnap.exists || !keySnap.exists) {
      sendJson(res, 404, { error: 'Data kuis atau kunci jawaban tidak ditemukan.' });
      return;
    }

    const quiz = quizSnap.data() as {
      id: string;
      bookId: string;
      bookTitle: string;
      title: string;
      maxAttempts: number;
      passingPercent: number;
      rewardXp: number;
      isActive: boolean;
      questions: Array<{ id: string; type: string; options: string[] }>;
    };
    if (!quiz.isActive) {
      sendJson(res, 403, { error: 'Kuis ini sedang dinonaktifkan oleh administrator.' });
      return;
    }

    const existingAttemptsSnap = await db
      .collection('quizAttempts')
      .where('userId', '==', decoded.uid)
      .where('quizId', '==', quizId)
      .get();

    if (quiz.maxAttempts > 0 && existingAttemptsSnap.size >= quiz.maxAttempts) {
      sendJson(res, 409, { error: 'Batas percobaan pengulangan kuis telah tercapai.' });
      return;
    }

    const keyDoc = keySnap.data() as {
      answers: Array<{ questionId: string; correctAnswer: string; explanation: string }>;
    };
    const keyMap = new Map((keyDoc.answers || []).map((a) => [a.questionId, a]));

    let correctCount = 0;
    const results = (quiz.questions || []).map((q) => {
      const k = keyMap.get(q.id);
      const rawUser = String(answers[q.id] ?? '').trim();
      const rawCorrect = String(k?.correctAnswer ?? '').trim();
      let isCorrect = false;
      if (q.type === 'short_answer') {
        const accepted = rawCorrect.toLowerCase().split('|').map((s) => s.trim()).filter(Boolean);
        isCorrect = Boolean(rawUser) && accepted.some((acc) => rawUser.toLowerCase().includes(acc));
      } else {
        isCorrect = Boolean(rawUser) && rawUser.toLowerCase() === rawCorrect.toLowerCase();
      }
      if (isCorrect) correctCount += 1;

      let readableCorrect = rawCorrect;
      let readableUser = rawUser || '(Tidak dijawab)';
      if (q.type === 'multiple_choice') {
        const ci = Number(rawCorrect);
        if (Number.isInteger(ci) && q.options[ci] !== undefined) readableCorrect = q.options[ci];
        const ui = Number(rawUser);
        if (rawUser !== '' && Number.isInteger(ui) && q.options[ui] !== undefined) readableUser = q.options[ui];
      } else if (q.type === 'short_answer') {
        readableCorrect = rawCorrect.split('|').map((s) => s.trim()).join(' / ');
      }

      return {
        questionId: q.id,
        userAnswer: readableUser,
        correctAnswer: readableCorrect,
        isCorrect,
        explanation: k?.explanation || 'Tidak ada pembahasan tambahan.',
      };
    });

    const totalQuestions = Math.max(1, (quiz.questions || []).length);
    const scorePercent = Math.round((correctCount / totalQuestions) * 100);
    const passed = scorePercent >= (quiz.passingPercent || 60);

    const xpId = `xp_quiz_completed_${decoded.uid}_${quizId}`.slice(0, 128);
    const xpRef = db.collection('xpTransactions').doc(xpId);
    const xpExists = (await xpRef.get()).exists;
    const xpAwarded = passed && !xpExists ? Math.max(0, Number(quiz.rewardXp) || 0) : 0;

    const attemptId = `qa_${decoded.uid}_${quizId}_${Date.now().toString(36)}`.slice(0, 128);
    const userName = (decoded.name || decoded.email || 'Anggota').slice(0, 120);

    const attemptData = {
      id: attemptId,
      quizId,
      quizTitle: quiz.title,
      bookId: quiz.bookId,
      bookTitle: quiz.bookTitle,
      userId: decoded.uid,
      userName,
      answers,
      results,
      correctCount,
      totalQuestions: (quiz.questions || []).length,
      scorePercent,
      passed,
      xpAwarded,
      gradedBy: 'server',
      durationSeconds,
      submittedAt: FieldValue.serverTimestamp(),
    };

    const batch = db.batch();
    batch.set(db.collection('quizAttempts').doc(attemptId), attemptData);
    if (xpAwarded > 0) {
      batch.set(xpRef, {
        id: xpId,
        userId: decoded.uid,
        userName,
        sourceType: 'quiz_completed',
        refId: quizId,
        amount: xpAwarded,
        reason: `Lulus Kuis Literasi: ${quiz.title}`.slice(0, 200),
        createdBy: 'system',
        createdAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();

    sendJson(res, 200, {
      serverGraded: true,
      attempt: { ...attemptData, submittedAt: undefined },
    });
  } catch (err) {
    console.error('Quiz submit error:', err instanceof Error ? err.message : err);
    sendJson(res, 500, { error: 'Gagal memproses penilaian kuis di server.' });
  }
}
