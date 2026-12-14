import PDFDocument from 'pdfkit';
import type {
  AptitudeTestRecord,
  GDParticipantRecord,
  GDSessionRecord,
  InterviewEvaluationRecord,
  PerformanceReportRecord,
  ResumeAnalysisRecord,
  SafeUser,
} from '../types.ts';
import type { AggregatedMetrics } from '../utils/scoring.ts';

function renderPdfBuffer(build: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    build(doc);
    doc.end();
  });
}

function drawHeader(doc: PDFKit.PDFDocument, title: string, subtitle: string) {
  doc.rect(0, 0, doc.page.width, 86).fill('#0F172A');
  doc.fillColor('#FFFFFF').fontSize(20).font('Helvetica-Bold').text('InterviewPro', 48, 26);
  doc.fillColor('#A5B4FC').fontSize(10).font('Helvetica').text(title.toUpperCase(), 48, 52);
  doc
    .fillColor('#CBD5E1')
    .fontSize(9)
    .text(`Generated ${new Date().toLocaleDateString('en-US', { dateStyle: 'medium' })}`, 48, 52, {
      align: 'right',
    });
  doc.moveDown(3);
  doc.fillColor('#0F172A').fontSize(13).font('Helvetica-Bold').text(subtitle, 48, 106);
  doc.moveTo(48, 126).lineTo(doc.page.width - 48, 126).strokeColor('#E2E8F0').stroke();
  doc.y = 140;
}

function drawSectionTitle(doc: PDFKit.PDFDocument, title: string) {
  if (doc.y > 700) doc.addPage();
  doc.moveDown(0.8);
  doc.fillColor('#312E81').fontSize(12).font('Helvetica-Bold').text(title);
  doc.moveDown(0.3);
  doc.fillColor('#1E293B').fontSize(10).font('Helvetica');
}

function drawBulletList(doc: PDFKit.PDFDocument, items: string[], emptyFallback = 'No records recorded.') {
  if (!items || items.length === 0) {
    doc.fillColor('#64748B').text(`• ${emptyFallback}`);
    return;
  }
  for (const item of items) {
    if (doc.y > 740) doc.addPage();
    doc.fillColor('#1E293B').text(`• ${item}`, { indent: 8, lineGap: 2 });
  }
}

export async function generateFullReportPdf(params: {
  user: SafeUser;
  metrics: AggregatedMetrics;
  latestResume: ResumeAnalysisRecord | null;
  latestEval: InterviewEvaluationRecord | null;
  latestReport: PerformanceReportRecord | null;
}): Promise<Buffer> {
  const { user, metrics, latestResume, latestEval, latestReport } = params;
  const roleLabel = user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

  return renderPdfBuffer((doc) => {
    drawHeader(
      doc,
      'Comprehensive Placement Preparation Report',
      `${user.name} — Target Role: ${roleLabel}`,
    );

    doc.fillColor('#475569').fontSize(10).font('Helvetica');
    doc.text(`Email: ${user.email}`);
    if (user.college) doc.text(`Institution: ${user.college} ${user.graduationYear ? `(Class of ${user.graduationYear})` : ''}`);

    drawSectionTitle(doc, '1. Executive Readiness Summary');
    const summaryRows: Array<[string, string]> = [
      ['Overall Preparation Score', `${metrics.overallPreparationProgress}%`],
      ['Resume Compatibility Score', `${metrics.resumeScore}%`],
      ['Aptitude Performance', `${metrics.aptitudeScore}%`],
      ['Group Discussion (GD) Performance', `${metrics.gdScore}%`],
      ['AI Mock Interview Performance', `${metrics.averageInterviewScore}% (${metrics.totalInterviews} completed)`],
    ];
    for (const [label, val] of summaryRows) {
      doc.fillColor('#0F172A').font('Helvetica-Bold').text(`${label}: `, { continued: true });
      doc.fillColor('#4338CA').font('Helvetica').text(val);
    }

    drawSectionTitle(doc, '2. Skill Breakdown Profile');
    const skills: Array<[string, number]> = [
      ['Technical Skills', metrics.skillBreakdown.technicalSkills],
      ['Communication Skills', metrics.skillBreakdown.communicationSkills],
      ['Confidence', metrics.skillBreakdown.confidence],
      ['Answer Clarity', metrics.skillBreakdown.clarity],
      ['Presentation and Delivery', metrics.skillBreakdown.presentationAndDelivery],
    ];
    for (const [name, score] of skills) {
      doc.fillColor('#1E293B').font('Helvetica').text(`${name}: ${score}/100`);
      const barY = doc.y + 2;
      doc.rect(48, barY, 240, 6).fill('#E2E8F0');
      doc.rect(48, barY, Math.max(4, (240 * score) / 100), 6).fill('#4F46E5');
      doc.moveDown(0.7);
    }

    drawSectionTitle(doc, '3. Verified Strengths');
    const strengths = [
      ...(latestEval?.strengths ?? []),
      ...(latestResume?.strengths ?? []),
      ...(latestReport ? [latestReport.strengthInsight] : []),
    ].slice(0, 6);
    drawBulletList(doc, strengths, 'Complete a Resume Check or Mock Interview to capture strengths.');

    drawSectionTitle(doc, '4. Key Weaknesses & Skill Gaps');
    const weaknesses = [
      ...(latestEval?.weaknesses ?? []),
      ...(latestResume?.weaknesses ?? []),
      ...(latestResume?.missingSkills.slice(0, 3).map((s) => `Missing role skill: ${s}`) ?? []),
    ].slice(0, 6);
    drawBulletList(doc, weaknesses, 'No critical skill gaps recorded yet.');

    drawSectionTitle(doc, '5. AI Recommendations');
    const recs = [
      ...(latestReport?.actionableRecommendations ?? []),
      ...(latestEval?.recommendations ?? []),
      ...(latestResume?.suggestions ?? []),
    ].slice(0, 6);
    drawBulletList(doc, recs, 'Run Performance Analytics AI Insights to generate personalized recommendations.');
  });
}

export async function generateModuleReportPdf(params: {
  module: 'resume' | 'aptitude' | 'gd' | 'interview';
  user: SafeUser;
  resume?: ResumeAnalysisRecord | null;
  aptitude?: AptitudeTestRecord | null;
  gdSession?: GDSessionRecord | null;
  gdParticipant?: GDParticipantRecord | null;
  evaluation?: InterviewEvaluationRecord | null;
}): Promise<Buffer> {
  const { module, user, resume, aptitude, gdSession, gdParticipant, evaluation } = params;
  const roleLabel = user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

  return renderPdfBuffer((doc) => {
    if (module === 'resume' && resume) {
      drawHeader(doc, 'Resume Compatibility Analysis Report', `${user.name} — ${resume.fileName}`);
      doc.text(`Target Role: ${resume.targetRole || roleLabel}`);
      doc.text(`Compatibility Score: ${resume.compatibilityScore}%`);
      drawSectionTitle(doc, 'Identified Technical Skills');
      doc.text(resume.technicalSkills.join(', ') || 'None detected');
      drawSectionTitle(doc, 'Missing Role Skills');
      doc.text(resume.missingSkills.join(', ') || 'None identified');
      drawSectionTitle(doc, 'Strengths');
      drawBulletList(doc, resume.strengths);
      drawSectionTitle(doc, 'Weaknesses');
      drawBulletList(doc, resume.weaknesses);
      drawSectionTitle(doc, 'Improvement Suggestions');
      drawBulletList(doc, resume.suggestions);
      return;
    }

    if (module === 'aptitude' && aptitude) {
      drawHeader(doc, 'Aptitude Assessment Report', `${aptitude.category} (${aptitude.difficulty})`);
      doc.text(`Candidate: ${user.name} | Role: ${aptitude.targetRole}`);
      doc.text(`Score: ${aptitude.scorePercent}% (${aptitude.correctCount}/${aptitude.totalQuestions} correct)`);
      doc.text(`Weak Topics: ${aptitude.weakTopics.join(', ') || 'None'}`);
      drawSectionTitle(doc, 'Question-by-Question Review');
      aptitude.questions.forEach((q, idx) => {
        if (doc.y > 680) doc.addPage();
        const isRight = q.selectedIndex === q.correctIndex;
        doc.fillColor('#0F172A').font('Helvetica-Bold').text(`Q${idx + 1}. ${q.question}`);
        doc
          .fillColor(isRight ? '#15803D' : '#B91C1C')
          .font('Helvetica')
          .text(`Your Answer: ${q.selectedIndex !== undefined && q.selectedIndex >= 0 ? q.options[q.selectedIndex] : 'Unanswered'} | Correct: ${q.options[q.correctIndex]}`);
        doc.fillColor('#475569').text(`Explanation: ${q.explanation}`);
        doc.moveDown(0.5);
      });
      return;
    }

    if (module === 'gd' && gdSession && gdParticipant) {
      drawHeader(doc, 'Collaborative Group Discussion Report', gdSession.topicTitle);
      doc.text(`Candidate: ${user.name} | Room Code: ${gdSession.roomCode}`);
      const ev = gdParticipant.evaluation;
      if (ev) {
        doc.text(`Overall GD Score: ${ev.overallScore}%`);
        drawSectionTitle(doc, '8-Criteria Assessment');
        const rows: Array<[string, number]> = [
          ['Communication Skills', ev.communicationSkills],
          ['Confidence', ev.confidence],
          ['Clarity of Thoughts', ev.clarityOfThoughts],
          ['Relevance to Topic', ev.relevanceToTopic],
          ['Participation', ev.participation],
          ['Listening Skills', ev.listeningSkills],
          ['Collaboration', ev.collaboration],
          ['Leadership Qualities', ev.leadershipQualities],
        ];
        rows.forEach(([k, v]) => doc.text(`${k}: ${v}/100`));
        drawSectionTitle(doc, 'Strengths');
        drawBulletList(doc, ev.strengths);
        drawSectionTitle(doc, 'Weaknesses');
        drawBulletList(doc, ev.weaknesses);
        drawSectionTitle(doc, 'Improvement Suggestions');
        drawBulletList(doc, ev.improvementSuggestions);
      } else {
        doc.text('GD evaluation pending completion.');
      }
      return;
    }

    if (module === 'interview' && evaluation) {
      drawHeader(doc, 'AI Mock Interview Evaluation Report', `${evaluation.category} — ${evaluation.targetRole}`);
      doc.text(`Candidate: ${user.name} | Overall Score: ${evaluation.overallScore}%`);
      drawSectionTitle(doc, 'Skill Breakdown');
      doc.text(`Technical Skills: ${evaluation.skillBreakdown.technicalSkills}%`);
      doc.text(`Communication Skills: ${evaluation.skillBreakdown.communicationSkills}%`);
      doc.text(`Confidence: ${evaluation.skillBreakdown.confidence}%`);
      doc.text(`Clarity: ${evaluation.skillBreakdown.clarity}%`);
      doc.text(`Presentation & Delivery: ${evaluation.skillBreakdown.presentationAndDelivery}%`);
      drawSectionTitle(doc, 'Question Feedback');
      evaluation.questionFeedback.forEach((qf, idx) => {
        if (doc.y > 670) doc.addPage();
        doc.fillColor('#0F172A').font('Helvetica-Bold').text(`Q${idx + 1} (${qf.score}%): ${qf.question}`);
        doc.fillColor('#334155').font('Helvetica').text(`Answer: ${qf.userAnswer}`);
        doc.fillColor('#1E293B').text(`Feedback: ${qf.feedback}`);
        doc.fillColor('#312E81').text(`Suggested Better Answer: ${qf.suggestedBetterAnswer}`);
        doc.moveDown(0.5);
      });
      drawSectionTitle(doc, 'Strengths & Recommendations');
      drawBulletList(doc, [...evaluation.strengths, ...evaluation.recommendations]);
      return;
    }

    drawHeader(doc, 'InterviewPro Module Report', `Report requested by ${user.name}`);
    doc.text('The requested record could not be found.');
  });
}
