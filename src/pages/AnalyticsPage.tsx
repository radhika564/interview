import { CheckCircle2, Lightbulb, RefreshCw, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CompetencyRadarChart,
  ModuleBarChart,
  ProgressLineChart,
  SkillBreakdownDoughnut,
} from '../components/ChartWidgets';
import { api } from '../services/api';
import type { AggregatedMetrics, PerformanceReportRecord, SafeUser } from '../types';

interface AnalyticsPageProps {
  user: SafeUser;
}

export function AnalyticsPage({ user }: AnalyticsPageProps) {
  const [metrics, setMetrics] = useState<AggregatedMetrics | null>(null);
  const [report, setReport] = useState<PerformanceReportRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingInsights, setGeneratingInsights] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const roleLabel =
    user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

  useEffect(() => {
    api
      .getAnalyticsOverview()
      .then((res) => {
        setMetrics(res.metrics);
        setReport(res.latestReport);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load analytics.'))
      .finally(() => setLoading(false));
  }, []);

  const handleRefreshInsights = async () => {
    setGeneratingInsights(true);
    setError(null);
    try {
      const res = await api.generateAnalyticsInsights();
      setReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate AI insights.');
    } finally {
      setGeneratingInsights(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" aria-busy="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="bg-white border border-rose-200 rounded-xl p-6 text-sm text-rose-700">
        {error || 'Unable to load analytics.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* Top Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ['Overall Preparation Score', `${metrics.overallPreparationProgress}%`],
          ['Interview Performance', `${metrics.averageInterviewScore}%`],
          ['Aptitude Performance', `${metrics.aptitudeScore}%`],
          ['GD Performance', `${metrics.gdScore}%`],
        ].map(([label, val]) => (
          <div key={label} className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs font-medium text-slate-500">{label}</div>
            <div className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">{val}</div>
          </div>
        ))}
      </section>

      {/* Chart.js 4-Chart Suite: Bar, Line, Doughnut, Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900">Module Comparison (Bar Chart)</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Score distribution across Resume, Aptitude, GD, and Mock Interview
          </p>
          <ModuleBarChart metrics={metrics} />
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900">Progress Over Time (Line Chart)</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Chronological trajectory across recent scored sessions
          </p>
          <ProgressLineChart timeline={metrics.progressTimeline} />
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900">Skill Composition (Doughnut Chart)</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Technical, Communication, Confidence, Clarity, and Delivery balance
          </p>
          <SkillBreakdownDoughnut scores={metrics.skillBreakdown} />
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900">Competency Matrix (Radar Chart)</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Your competency profile vs 85% campus placement target benchmark
          </p>
          <CompetencyRadarChart scores={metrics.skillBreakdown} />
        </section>
      </div>

      {/* AI Insights Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">AI Performance Insights</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Generated strictly from your verified activity records for {roleLabel}
            </p>
          </div>
          <button
            type="button"
            disabled={generatingInsights}
            onClick={handleRefreshInsights}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${generatingInsights ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{generatingInsights ? 'Analyzing Records...' : 'Refresh AI Insights'}</span>
          </button>
        </div>

        {!report ? (
          <div className="py-8 text-center">
            <p className="text-sm text-slate-600">
              Click "Refresh AI Insights" to synthesize your recorded scores into personalized coaching takeaways.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Strength Insights</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{report.strengthInsight}</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                <TrendingUp className="w-4 h-4" aria-hidden="true" />
                <span>Improvement Insights</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{report.improvementInsight}</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                <Lightbulb className="w-4 h-4" aria-hidden="true" />
                <span>Actionable Recommendations</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                {report.actionableRecommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
