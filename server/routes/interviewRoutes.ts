import { Router } from 'express';
import { db } from '../db/store.ts';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import { evaluateInterviewWithGemini, generateInterviewQuestionsWithGemini } from '../services/geminiService.ts';
import type { InterviewCategory } from '../types.ts';

const CATEGORIES: InterviewCategory[] = ['HR Interview', 'Technical Interview', 'Behavioral Interview'];

export const interviewRouter = Router();

interviewRouter.post('/interview/start', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { category, count, resumeBased } = req.body ?? {};
    const chosenCategory: InterviewCategory = CATEGORIES.includes(category) ? category : 'Technical Interview';
    const questionCount = Math.min(6, Math.max(2, Number(count) || 3));
    const roleLabel = user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

    let resumeSummary: string | undefined;
    if (resumeBased) {
      const resumes = await db.getResumesByUser(user.id);
      if (resumes.length > 0) {
        const latest = resumes[0];
        resumeSummary = `Skills: ${latest.technicalSkills.join(', ')}. Experience: ${latest.experienceSummary}. Excerpt: ${latest.extractedText.slice(0, 1500)}`;
      }
    }

    const questions = await generateInterviewQuestionsWithGemini({
      category: chosenCategory,
      targetRole: roleLabel,
      resumeSummary,
      count: questionCount,
    });

    const interview = await db.createInterview({
      id: `int_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: user.id,
      category: chosenCategory,
      targetRole: roleLabel,
      resumeBased: Boolean(resumeBased && resumeSummary),
      status: 'in_progress',
      durationSeconds: 0,
      questions,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ interview });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start mock interview.' });
  }
});

interviewRouter.post('/interview/:id/answer', requireAuth, async (req: AuthenticatedRequest, res) => {
  const interview = await db.getInterviewById(String(req.params.id));
  if (!interview || interview.userId !== req.user!.id) {
    res.status(404).json({ error: 'Interview session not found.' });
    return;
  }

  const { questionId, answer, timeSpentSeconds } = req.body ?? {};
  const updatedQuestions = interview.questions.map((q) =>
    q.id === questionId
      ? {
          ...q,
          userAnswer: typeof answer === 'string' ? answer.trim() : '',
          timeSpentSeconds: Number(timeSpentSeconds) || 0,
        }
      : q,
  );

  const updated = await db.updateInterview(interview.id, { questions: updatedQuestions });
  res.json({ interview: updated });
});

interviewRouter.post('/interview/:id/complete', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const interview = await db.getInterviewById(String(req.params.id));
    if (!interview || interview.userId !== user.id) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }

    const { answers, durationSeconds } = req.body ?? {};
    const mergedQuestions = interview.questions.map((q) => ({
      ...q,
      userAnswer:
        answers && typeof answers[q.id] === 'string'
          ? answers[q.id].trim()
          : q.userAnswer || '',
    }));

    const evalResult = await evaluateInterviewWithGemini({
      category: interview.category,
      targetRole: interview.targetRole,
      questions: mergedQuestions,
    });

    const evaluation = await db.createEvaluation({
      id: `eval_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      interviewId: interview.id,
      userId: user.id,
      category: interview.category,
      targetRole: interview.targetRole,
      ...evalResult,
      createdAt: new Date().toISOString(),
    });

    const updatedInterview = await db.updateInterview(interview.id, {
      status: 'completed',
      durationSeconds: Number(durationSeconds) || 0,
      questions: mergedQuestions,
      overallScore: evaluation.overallScore,
      evaluationId: evaluation.id,
      completedAt: new Date().toISOString(),
    });

    await db.addNotification({
      id: `notif_${Date.now()}`,
      userId: user.id,
      title: `${interview.category} Evaluated`,
      message: `Overall score: ${evaluation.overallScore}%. View question-by-question feedback and suggested answers.`,
      module: 'interview',
      read: false,
      createdAt: new Date().toISOString(),
    });

    res.json({ interview: updatedInterview, evaluation });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to evaluate interview.' });
  }
});

interviewRouter.get('/interview/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  const interviews = await db.getInterviewsByUser(req.user!.id);
  const evaluations = await db.getEvaluationsByUser(req.user!.id);
  res.json({ interviews, evaluations });
});

interviewRouter.get('/interview/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const interview = await db.getInterviewById(String(req.params.id));
  if (!interview || interview.userId !== req.user!.id) {
    res.status(404).json({ error: 'Interview not found.' });
    return;
  }
  const evaluation = await db.getEvaluationByInterviewId(interview.id);
  res.json({ interview, evaluation });
});
