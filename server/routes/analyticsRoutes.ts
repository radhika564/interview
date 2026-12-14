import { Router } from 'express';
import { db } from '../db/store.ts';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import { generateAnalyticsInsightsWithGemini } from '../services/geminiService.ts';
import { generateFullReportPdf, generateModuleReportPdf } from '../services/pdfService.ts';
import { aggregateUserMetrics } from '../utils/scoring.ts';

export const analyticsRouter = Router();

async function getUserAggregatedData(userId: string) {
  const [resumes, aptitudeTests, gdSessions, gdParticipants, interviews, evaluations, latestReport] =
    await Promise.all([
      db.getResumesByUser(userId),
      db.getAptitudeTestsByUser(userId),
      db.listGDSessions(),
      db.getGDParticipantsByUser(userId),
      db.getInterviewsByUser(userId),
      db.getEvaluationsByUser(userId),
      db.getLatestPerformanceReport(userId),
    ]);

  const metrics = aggregateUserMetrics({
    resumes,
    aptitudeTests,
    gdSessions,
    gdParticipants,
    interviews,
    evaluations,
  });

  return {
    metrics,
    resumes,
    aptitudeTests,
    gdSessions,
    gdParticipants,
    interviews,
    evaluations,
    latestReport,
  };
}

analyticsRouter.get('/analytics/dashboard', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const data = await getUserAggregatedData(user.id);
  const roleLabel = user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

  const recommendations: Array<{ title: string; reason: string; route: string }> = [];
  if (data.resumes.length === 0) {
    recommendations.push({
      title: `Analyze Resume for ${roleLabel}`,
      reason: 'Unlock missing role skill checks and resume-tailored mock interview questions.',
      route: 'resume',
    });
  } else if (data.resumes[0].missingSkills.length > 0) {
    recommendations.push({
      title: `Close Skill Gaps: ${data.resumes[0].missingSkills.slice(0, 2).join(', ')}`,
      reason: `Your latest resume scored ${data.resumes[0].compatibilityScore}% for ${roleLabel}.`,
      route: 'resume',
    });
  }

  if (data.aptitudeTests.length === 0 || data.metrics.aptitudeScore < 75) {
    recommendations.push({
      title: 'Run Quantitative & Logical Aptitude Sprint',
      reason:
        data.aptitudeTests.length === 0
          ? 'Establish your baseline placement test score.'
          : `Current aptitude average is ${data.metrics.aptitudeScore}%.`,
      route: 'aptitude',
    });
  }

  if (data.gdParticipants.filter((p) => p.evaluation).length === 0) {
    recommendations.push({
      title: 'Join a Live Collaborative GD Room',
      reason: 'Practice real-time audio/video communication and receive 8-point AI GD scoring.',
      route: 'gd',
    });
  }

  recommendations.push({
    title: `Take a ${roleLabel} Mock Interview`,
    reason: 'Calibrate Technical, Communication, Confidence, and Clarity metrics.',
    route: 'interview',
  });

  res.json({
    metrics: data.metrics,
    latestEvaluation: data.evaluations[0] ?? null,
    latestResume: data.resumes[0] ?? null,
    latestReport: data.latestReport,
    recommendations: recommendations.slice(0, 4),
  });
});

analyticsRouter.get('/analytics/overview', requireAuth, async (req: AuthenticatedRequest, res) => {
  const data = await getUserAggregatedData(req.user!.id);
  res.json({
    metrics: data.metrics,
    latestReport: data.latestReport,
    latestEvaluation: data.evaluations[0] ?? null,
  });
});

analyticsRouter.post('/analytics/insights', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const roleLabel = user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;
    const data = await getUserAggregatedData(user.id);

    const insights = await generateAnalyticsInsightsWithGemini({
      targetRole: roleLabel,
      metricsJson: JSON.stringify({
        totalInterviews: data.metrics.totalInterviews,
        averageInterviewScore: data.metrics.averageInterviewScore,
        aptitudeScore: data.metrics.aptitudeScore,
        gdScore: data.metrics.gdScore,
        resumeScore: data.metrics.resumeScore,
        overallPreparationProgress: data.metrics.overallPreparationProgress,
        skillBreakdown: data.metrics.skillBreakdown,
        aptitudeByCategory: data.metrics.aptitudeByCategory,
        recentStrengths: data.evaluations[0]?.strengths ?? [],
        recentWeaknesses: data.evaluations[0]?.weaknesses ?? [],
      }),
    });

    const report = await db.savePerformanceReport({
      id: `rep_${Date.now()}`,
      userId: user.id,
      targetRole: roleLabel,
      overallPreparationScore: data.metrics.overallPreparationProgress,
      ...insights,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ report });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate AI analytics insights.' });
  }
});

analyticsRouter.get('/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const [resumes, aptitudeTests, gdSessions, gdParticipants, interviews, evaluations] = await Promise.all([
    db.getResumesByUser(user.id),
    db.getAptitudeTestsByUser(user.id),
    db.listGDSessions(),
    db.getGDParticipantsByUser(user.id),
    db.getInterviewsByUser(user.id),
    db.getEvaluationsByUser(user.id),
  ]);

  const items = [
    ...resumes.map((r) => ({
      id: r.id,
      module: 'resume' as const,
      category: 'Resume Analysis',
      title: r.fileName,
      subtitle: `Target: ${r.targetRole}`,
      date: r.createdAt,
      score: r.compatibilityScore,
      status: 'Analyzed',
      detail: r,
    })),
    ...aptitudeTests.map((t) => ({
      id: t.id,
      module: 'aptitude' as const,
      category: 'Aptitude Test',
      title: `${t.category} (${t.difficulty})`,
      subtitle: `${t.correctCount}/${t.totalQuestions} correct · ${t.topic}`,
      date: t.createdAt,
      score: t.scorePercent,
      status: 'Completed',
      detail: t,
    })),
    ...gdParticipants.map((p) => {
      const sess = gdSessions.find((s) => s.id === p.sessionId);
      return {
        id: p.sessionId,
        module: 'gd' as const,
        category: 'Group Discussion',
        title: sess?.topicTitle || 'Collaborative GD Room',
        subtitle: `Room ${sess?.roomCode || 'GD'} · ${p.contributions.length} logged points`,
        date: sess?.createdAt || p.joinedAt,
        score: p.evaluation?.overallScore ?? 0,
        status: p.evaluation ? 'Evaluated' : 'In Progress',
        detail: { session: sess, participant: p },
      };
    }),
    ...interviews.map((i) => {
      const evaluation = evaluations.find((e) => e.interviewId === i.id) ?? null;
      return {
        id: i.id,
        module: 'interview' as const,
        category: i.category,
        title: `${i.category} — ${i.targetRole}`,
        subtitle: `${i.questions.length} questions${i.resumeBased ? ' · Resume-tailored' : ''}`,
        date: i.completedAt || i.createdAt,
        score: evaluation?.overallScore ?? i.overallScore ?? 0,
        status: i.status === 'completed' ? 'Evaluated' : 'In Progress',
        detail: { interview: i, evaluation },
      };
    }),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  res.json({ items });
});

analyticsRouter.get('/reports/pdf/full', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const data = await getUserAggregatedData(user.id);
    const buffer = await generateFullReportPdf({
      user,
      metrics: data.metrics,
      latestResume: data.resumes[0] ?? null,
      latestEval: data.evaluations[0] ?? null,
      latestReport: data.latestReport,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="InterviewPro_Report_${user.name.replace(/\s+/g, '_')}.pdf"`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'PDF generation failed.' });
  }
});

analyticsRouter.get('/reports/pdf/:module/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const mod = String(req.params.module) as 'resume' | 'aptitude' | 'gd' | 'interview';
    const id = String(req.params.id);

    if (!['resume', 'aptitude', 'gd', 'interview'].includes(mod)) {
      res.status(400).json({ error: 'Invalid report module type.' });
      return;
    }

    const resume = mod === 'resume' ? await db.getResumeById(id) : null;
    const aptitude = mod === 'aptitude' ? await db.getAptitudeTestById(id) : null;
    const gdSession = mod === 'gd' ? await db.getGDSessionById(id) : null;
    const gdParticipant =
      mod === 'gd'
        ? (await db.getGDParticipantsBySession(id)).find((p) => p.userId === user.id) ?? null
        : null;
    const evaluation = mod === 'interview' ? await db.getEvaluationByInterviewId(id) : null;

    const buffer = await generateModuleReportPdf({
      module: mod,
      user,
      resume,
      aptitude,
      gdSession,
      gdParticipant,
      evaluation,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="InterviewPro_${mod}_${id}.pdf"`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Module PDF generation failed.' });
  }
});
