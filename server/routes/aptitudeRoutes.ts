import { Router } from 'express';
import { db } from '../db/store.ts';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import { generateAptitudeQuestionsWithGemini } from '../services/geminiService.ts';
import type { AptitudeCategory, AptitudeDifficulty, AptitudeQuestion } from '../types.ts';
import { scoreAptitudeAttempt } from '../utils/scoring.ts';

const CATEGORIES: AptitudeCategory[] = ['Quantitative Aptitude', 'Logical Reasoning', 'Verbal Ability'];
const DIFFICULTIES: AptitudeDifficulty[] = ['Easy', 'Medium', 'Hard'];

export const aptitudeRouter = Router();

aptitudeRouter.post('/aptitude/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { category, difficulty, topic, count } = req.body ?? {};

    if (!CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Invalid aptitude category.' });
      return;
    }
    if (!DIFFICULTIES.includes(difficulty)) {
      res.status(400).json({ error: 'Invalid difficulty level.' });
      return;
    }

    const questionCount = Math.min(10, Math.max(3, Number(count) || 5));
    const focusTopic = typeof topic === 'string' && topic.trim() ? topic.trim() : 'Mixed Campus Placement Concepts';
    const roleLabel = user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

    const questions = await generateAptitudeQuestionsWithGemini({
      category,
      difficulty,
      topic: focusTopic,
      targetRole: roleLabel,
      count: questionCount,
    });

    res.json({
      category,
      difficulty,
      topic: focusTopic,
      targetRole: roleLabel,
      durationSeconds: questionCount * 60,
      questions,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate aptitude questions.' });
  }
});

aptitudeRouter.post('/aptitude/submit', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { category, difficulty, topic, durationSeconds, timeSpentSeconds, questions, answers } = req.body ?? {};

    if (!Array.isArray(questions) || questions.length === 0) {
      res.status(400).json({ error: 'Questions payload is required.' });
      return;
    }

    const scored = scoreAptitudeAttempt(questions as AptitudeQuestion[], answers ?? {});
    const roleLabel = user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

    const record = await db.createAptitudeTest({
      id: `apt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: user.id,
      targetRole: roleLabel,
      category: CATEGORIES.includes(category) ? category : 'Quantitative Aptitude',
      difficulty: DIFFICULTIES.includes(difficulty) ? difficulty : 'Medium',
      topic: String(topic || 'General'),
      durationSeconds: Number(durationSeconds) || questions.length * 60,
      timeSpentSeconds: Math.max(1, Number(timeSpentSeconds) || 30),
      questions: scored.scoredQuestions,
      scorePercent: scored.scorePercent,
      correctCount: scored.correctCount,
      totalQuestions: scored.totalQuestions,
      weakTopics: scored.weakTopics,
      createdAt: new Date().toISOString(),
    });

    await db.addNotification({
      id: `notif_${Date.now()}`,
      userId: user.id,
      title: 'Aptitude Assessment Completed',
      message: `${record.category} (${record.difficulty}): Scored ${record.scorePercent}% (${record.correctCount}/${record.totalQuestions}).`,
      module: 'aptitude',
      read: false,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ test: record });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to submit aptitude test.' });
  }
});

aptitudeRouter.get('/aptitude/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  const tests = await db.getAptitudeTestsByUser(req.user!.id);
  res.json({ tests });
});

aptitudeRouter.get('/aptitude/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const test = await db.getAptitudeTestById(String(req.params.id));
  if (!test || test.userId !== req.user!.id) {
    res.status(404).json({ error: 'Aptitude test not found.' });
    return;
  }
  res.json({ test });
});
