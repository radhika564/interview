import { ArrowUpRight, CheckCircle2, Lightbulb, TrendingUp } from 'lucide-react';
import type { InterviewEvaluationRecord, PerformanceReportRecord, SkillBreakdownScores } from '../types';
import { getScoreLabel } from '../utils/formatters';
import { SkillBreakdownDoughnut } from './ChartWidgets';

interface AIScoreBreakdownProps {
  scores: SkillBreakdownScores;
  latestEvaluation?: InterviewEvaluationRecord | null;
  latestReport?: PerformanceReportRecord | null;
  onStartInterview?: () => void;
}

export function AIScoreBreakdown({
  scores,
  latestEvaluation,
  latestReport,
  onStartInterview,
}: AIScoreBreakdownProps) {
  const skillRows: Array<{ label: string; score: number; color: string }> = [
    { label: 'Technical Skills', score: scores.technicalSkills, color: 'bg-indigo-900' },
    { label: 'Communication Skills', score: scores.communicationSkills, color: 'bg-indigo-600' },
    { label: 'Confidence', score: scores.confidence, color: 'bg-indigo-500' },
    { label: 'Answer Clarity', score: scores.clarity, color: 'bg-indigo-400' },
    { label: 'Presentation and Delivery', score: scores.presentationAndDelivery, color: 'bg-slate-900' },
  ];

  const strengthInsight =
    latestEvaluation?.strengths[0] ||
    latestReport?.strengthInsight ||
    'Complete a mock interview or group discussion to surface verified AI strength patterns.';
  const improvementInsight =
    latestEvaluation?.weaknesses[0] ||
    latestReport?.improvementInsight ||
    'Submit interview responses to identify clarity or depth improvement areas.';
  const actionRecommendation =
    latestEvaluation?.recommendations[0] ||
    latestReport?.actionableRecommendations[0] ||
    'Take a 3-question Technical or Behavioral Mock Interview to calibrate your score profile.';

  return (
    <section
      aria-label="AI Score Breakdown"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">AI Score Breakdown</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Calibrated across completed mock interviews, group discussions, and assessments
          </p>
        </div>
        {onStartInterview && (
          <button
            type="button"
            onClick={onStartInterview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Calibrate with Mock Interview
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6 items-center">
        <div className="lg:col-span-4 flex flex-col items-center">
          <SkillBreakdownDoughnut scores={scores} />
          <p className="text-xs text-slate-500 mt-3 text-center">
            {latestEvaluation
              ? `Latest evaluation: ${latestEvaluation.category} · ${latestEvaluation.overallScore}%`
              : 'Baseline derived from active preparation records'}
          </p>
        </div>

        <div className="lg:col-span-4 space-y-4">
          {skillRows.map((item) => {
            const rating = getScoreLabel(item.score);
            return (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800">{item.label}</span>
                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {item.score}% <span className={`font-sans font-medium ${rating.toneClass}`}>· {rating.label}</span>
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${item.color} rounded-full transition-all duration-300`}
                    style={{ width: `${Math.max(0, Math.min(100, item.score))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-4 space-y-4 border-t lg:border-t-0 lg:border-l border-slate-100 pt-5 lg:pt-0 lg:pl-6">
          <h3 className="text-sm font-semibold text-slate-900">AI Insights Panel</h3>

          <div className="space-y-3.5">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Strength Insight</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{strengthInsight}</p>
            </div>

            <div className="space-y-1 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Improvement Insight</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{improvementInsight}</p>
            </div>

            <div className="space-y-1 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                <Lightbulb className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Actionable Recommendation</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{actionRecommendation}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
