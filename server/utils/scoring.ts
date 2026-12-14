import type {
  AptitudeQuestion,
  AptitudeTestRecord,
  GDParticipantRecord,
  GDSessionRecord,
  InterviewEvaluationRecord,
  InterviewRecord,
  ResumeAnalysisRecord,
  SkillBreakdownScores,
} from '../types.ts';

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validatePassword(password: string): { valid: boolean; message?: string } {
  if (!password || password.length < 6) {
    return { valid: false, message: 'Password must be at least 6 characters long.' };
  }
  return { valid: true };
}

export function clampScore(value: number): number {
  if (Number.isNaN(value) || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function averageScores(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return clampScore(sum / values.length);
}

export function scoreAptitudeAttempt(
  questions: AptitudeQuestion[],
  answers: Record<string, number>,
): {
  scoredQuestions: AptitudeQuestion[];
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
  weakTopics: string[];
} {
  const totalQuestions = questions.length;
  let correctCount = 0;
  const topicStats = new Map<string, { correct: number; total: number }>();

  const scoredQuestions = questions.map((q) => {
    const selectedIndex = typeof answers[q.id] === 'number' ? answers[q.id] : -1;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) correctCount += 1;

    const current = topicStats.get(q.topic) ?? { correct: 0, total: 0 };
    current.total += 1;
    if (isCorrect) current.correct += 1;
    topicStats.set(q.topic, current);

    return {
      ...q,
      selectedIndex,
    };
  });

  const weakTopics: string[] = [];
  for (const [topic, stat] of topicStats.entries()) {
    const pct = stat.total > 0 ? (stat.correct / stat.total) * 100 : 0;
    if (pct < 65) {
      weakTopics.push(topic);
    }
  }

  const scorePercent = totalQuestions > 0 ? clampScore((correctCount / totalQuestions) * 100) : 0;

  return {
    scoredQuestions,
    correctCount,
    totalQuestions,
    scorePercent,
    weakTopics,
  };
}

export function computeSkillBreakdown(
  evaluations: InterviewEvaluationRecord[],
  gdParticipants: GDParticipantRecord[],
  resumes: ResumeAnalysisRecord[],
  aptitudeTests: AptitudeTestRecord[],
): SkillBreakdownScores {
  if (evaluations.length > 0) {
    return {
      technicalSkills: averageScores(evaluations.map((e) => e.skillBreakdown.technicalSkills)),
      communicationSkills: averageScores(evaluations.map((e) => e.skillBreakdown.communicationSkills)),
      confidence: averageScores(evaluations.map((e) => e.skillBreakdown.confidence)),
      clarity: averageScores(evaluations.map((e) => e.skillBreakdown.clarity)),
      presentationAndDelivery: averageScores(evaluations.map((e) => e.skillBreakdown.presentationAndDelivery)),
    };
  }

  // When interviews haven't been taken yet, derive real baseline from completed GD/Resume/Aptitude records (or 0 if none)
  const gdEvalScores = gdParticipants
    .map((p) => p.evaluation)
    .filter((e): e is NonNullable<typeof e> => Boolean(e));

  const latestResume = resumes[0];
  const avgAptitude = averageScores(aptitudeTests.map((t) => t.scorePercent));

  const technicalSkills = latestResume
    ? clampScore(latestResume.compatibilityScore * 0.6 + avgAptitude * 0.4)
    : avgAptitude;

  const communicationSkills = averageScores(gdEvalScores.map((e) => e.communicationSkills));
  const confidence = averageScores(gdEvalScores.map((e) => e.confidence));
  const clarity = averageScores(gdEvalScores.map((e) => e.clarityOfThoughts));
  const presentationAndDelivery = averageScores(gdEvalScores.map((e) => e.leadershipQualities));

  return {
    technicalSkills,
    communicationSkills,
    confidence,
    clarity,
    presentationAndDelivery,
  };
}

export interface AggregatedMetrics {
  totalInterviews: number;
  averageInterviewScore: number;
  aptitudeScore: number;
  gdScore: number;
  resumeScore: number;
  overallPreparationProgress: number;
  skillBreakdown: SkillBreakdownScores;
  aptitudeByCategory: Record<string, { attempts: number; averageScore: number; weakTopics: string[] }>;
  progressTimeline: Array<{ label: string; score: number; module: string; date: string }>;
  recentActivities: Array<{
    id: string;
    date: string;
    module: string;
    title: string;
    score: number;
    status: string;
  }>;
}

export function aggregateUserMetrics(params: {
  resumes: ResumeAnalysisRecord[];
  aptitudeTests: AptitudeTestRecord[];
  gdSessions: GDSessionRecord[];
  gdParticipants: GDParticipantRecord[];
  interviews: InterviewRecord[];
  evaluations: InterviewEvaluationRecord[];
}): AggregatedMetrics {
  const { resumes, aptitudeTests, gdSessions, gdParticipants, interviews, evaluations } = params;

  const completedInterviews = interviews.filter((i) => i.status === 'completed');
  const totalInterviews = completedInterviews.length;
  const averageInterviewScore = averageScores(evaluations.map((e) => e.overallScore));
  const aptitudeScore = averageScores(aptitudeTests.map((t) => t.scorePercent));

  const evaluatedGD = gdParticipants.filter((p) => Boolean(p.evaluation));
  const gdScore = averageScores(evaluatedGD.map((p) => p.evaluation!.overallScore));
  const resumeScore = resumes.length > 0 ? resumes[0].compatibilityScore : 0;

  const activePillars = [
    resumeScore > 0 ? resumeScore : null,
    aptitudeTests.length > 0 ? aptitudeScore : null,
    evaluatedGD.length > 0 ? gdScore : null,
    evaluations.length > 0 ? averageInterviewScore : null,
  ].filter((v): v is number => v !== null);

  const overallPreparationProgress =
    activePillars.length > 0 ? averageScores(activePillars) : 0;

  const skillBreakdown = computeSkillBreakdown(evaluations, gdParticipants, resumes, aptitudeTests);

  const aptitudeByCategory: Record<string, { attempts: number; averageScore: number; weakTopics: string[] }> = {
    'Quantitative Aptitude': { attempts: 0, averageScore: 0, weakTopics: [] },
    'Logical Reasoning': { attempts: 0, averageScore: 0, weakTopics: [] },
    'Verbal Ability': { attempts: 0, averageScore: 0, weakTopics: [] },
  };

  for (const cat of Object.keys(aptitudeByCategory)) {
    const items = aptitudeTests.filter((t) => t.category === cat);
    const weakSet = new Set<string>();
    items.forEach((t) => t.weakTopics.forEach((w) => weakSet.add(w)));
    aptitudeByCategory[cat] = {
      attempts: items.length,
      averageScore: averageScores(items.map((t) => t.scorePercent)),
      weakTopics: Array.from(weakSet),
    };
  }

  const timelineEvents: Array<{ label: string; score: number; module: string; date: string }> = [];
  resumes.forEach((r) =>
    timelineEvents.push({
      label: 'Resume Check',
      score: r.compatibilityScore,
      module: 'Resume',
      date: r.createdAt,
    }),
  );
  aptitudeTests.forEach((t) =>
    timelineEvents.push({
      label: t.category.split(' ')[0],
      score: t.scorePercent,
      module: 'Aptitude',
      date: t.createdAt,
    }),
  );
  evaluatedGD.forEach((p) => {
    const sess = gdSessions.find((s) => s.id === p.sessionId);
    timelineEvents.push({
      label: sess ? `GD: ${sess.roomCode}` : 'GD Session',
      score: p.evaluation!.overallScore,
      module: 'GD',
      date: p.leftAt || sess?.createdAt || new Date().toISOString(),
    });
  });
  evaluations.forEach((e) =>
    timelineEvents.push({
      label: e.category.replace(' Interview', ''),
      score: e.overallScore,
      module: 'Interview',
      date: e.createdAt,
    }),
  );

  timelineEvents.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const recentActivities = [
    ...resumes.map((r) => ({
      id: r.id,
      date: r.createdAt,
      module: 'Resume Analysis',
      title: `${r.fileName} (${r.targetRole})`,
      score: r.compatibilityScore,
      status: 'Analyzed',
    })),
    ...aptitudeTests.map((t) => ({
      id: t.id,
      date: t.createdAt,
      module: 'Aptitude Test',
      title: `${t.category} · ${t.difficulty}`,
      score: t.scorePercent,
      status: 'Completed',
    })),
    ...gdParticipants.map((p) => {
      const sess = gdSessions.find((s) => s.id === p.sessionId);
      return {
        id: p.sessionId,
        date: sess?.createdAt || p.joinedAt,
        module: 'Group Discussion',
        title: sess?.topicTitle || 'Collaborative GD Session',
        score: p.evaluation?.overallScore ?? 0,
        status: p.evaluation ? 'Evaluated' : 'In Progress',
      };
    }),
    ...completedInterviews.map((i) => ({
      id: i.id,
      date: i.completedAt || i.createdAt,
      module: 'Mock Interview',
      title: `${i.category} (${i.targetRole})`,
      score: i.overallScore ?? 0,
      status: 'Evaluated',
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 10);

  return {
    totalInterviews,
    averageInterviewScore,
    aptitudeScore,
    gdScore,
    resumeScore,
    overallPreparationProgress,
    skillBreakdown,
    aptitudeByCategory,
    progressTimeline: timelineEvents.slice(-12),
    recentActivities,
  };
}
