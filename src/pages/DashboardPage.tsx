import {
  ArrowRight,
  BarChart3,
  FileText,
  GraduationCap,
  Mic,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AIScoreBreakdown } from '../components/AIScoreBreakdown';
import { ModuleBarChart } from '../components/ChartWidgets';
import { api } from '../services/api';
import type { DashboardPayload, NavRoute, SafeUser } from '../types';
import { formatShortDate } from '../utils/formatters';

interface DashboardPageProps {
  user: SafeUser;
  onNavigate: (route: NavRoute) => void;
}

export function DashboardPage({ user, onNavigate }: DashboardPageProps) {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [user.targetRole, user.customRole]);

  const roleLabel =
    user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-rose-200 rounded-xl p-6 text-center space-y-3">
        <p className="text-sm font-medium text-rose-700">{error || 'Unable to load dashboard.'}</p>
        <button
          type="button"
          onClick={loadDashboard}
          className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
        >
          Retry
        </button>
      </div>
    );
  }

  const { metrics, latestEvaluation, latestReport, recommendations } = data;

  const kpis = [
    { label: 'Total Interviews', value: String(metrics.totalInterviews), sub: 'Completed sessions' },
    { label: 'Average Interview Score', value: `${metrics.averageInterviewScore}%`, sub: 'AI calibrated' },
    { label: 'Aptitude Score', value: `${metrics.aptitudeScore}%`, sub: 'Quant · Logic · Verbal' },
    { label: 'GD Score', value: `${metrics.gdScore}%`, sub: 'Live peer discussions' },
    {
      label: 'Overall Preparation',
      value: `${metrics.overallPreparationProgress}%`,
      sub: `Role: ${roleLabel}`,
    },
  ];

  const quickActions: Array<{
    route: NavRoute;
    title: string;
    desc: string;
    icon: typeof FileText;
  }> = [
    {
      route: 'resume',
      title: 'Analyze Resume PDF',
      desc: `Scan skills & gaps for ${roleLabel}`,
      icon: FileText,
    },
    {
      route: 'aptitude',
      title: 'Aptitude Practice',
      desc: 'Timed Quant, Logic & Verbal MCQs',
      icon: GraduationCap,
    },
    {
      route: 'gd',
      title: 'Join Live GD Room',
      desc: 'Real-time WebRTC audio/video discussion',
      icon: Users,
    },
    {
      route: 'interview',
      title: 'Start AI Mock Interview',
      desc: 'HR, Technical & Behavioral evaluation',
      icon: Mic,
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Statistics Row */}
      <section aria-label="Placement Readiness KPIs" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
            <div className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {kpi.value}
            </div>
            <div className="mt-1 text-xs text-slate-400 truncate">{kpi.sub}</div>
          </div>
        ))}
      </section>

      {/* Dedicated AI Score Breakdown */}
      <AIScoreBreakdown
        scores={metrics.skillBreakdown}
        latestEvaluation={latestEvaluation}
        latestReport={latestReport}
        onStartInterview={() => onNavigate('interview')}
      />

      {/* Skill Overview Chart + Practice Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Skill Performance Overview</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Comparison across Resume, Aptitude, GD, and Mock Interview scores
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 whitespace-nowrap"
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              Full Analytics
            </button>
          </div>
          <ModuleBarChart metrics={metrics} />
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Practice Recommendations</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Prioritized next actions for {roleLabel}
            </p>
            <div className="mt-4 divide-y divide-slate-100">
              {recommendations.map((rec) => (
                <div key={rec.title} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">{rec.title}</div>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{rec.reason}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(rec.route)}
                    className="px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Quick Access Cards */}
      <section aria-label="Quick Access Modules">
        <h2 className="text-base font-semibold text-slate-900 mb-3">Quick Access</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickActions.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.route}
                type="button"
                onClick={() => onNavigate(card.route)}
                className="text-left bg-white border border-slate-200 hover:border-indigo-400 rounded-xl p-5 transition-colors group"
              >
                <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 group-hover:text-indigo-700">
                    {card.title}
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 shrink-0" aria-hidden="true" />
                </div>
                <p className="text-xs text-slate-500 mt-1">{card.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Activities & Interview History */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent Activities & History</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest recorded resume scans, tests, discussions, and mock interviews
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 whitespace-nowrap"
          >
            View All History
          </button>
        </div>

        {metrics.recentActivities.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg">
            <p className="text-sm font-medium text-slate-700">No preparation sessions recorded yet.</p>
            <p className="text-xs text-slate-500 mt-1">
              Upload a resume or start a timed aptitude test to populate your progress log.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('resume')}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
            >
              Analyze Your Resume
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 px-4">Module</th>
                  <th className="py-2.5 px-4">Activity</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 pl-4 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {metrics.recentActivities.map((item) => (
                  <tr key={`${item.module}-${item.id}`} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatShortDate(item.date)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {item.module}
                    </td>
                    <td className="py-3 px-4 text-sm text-slate-900">{item.title}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{item.status}</td>
                    <td className="py-3 pl-4 text-right font-mono text-sm font-semibold text-indigo-700 tabular-nums">
                      {item.score > 0 ? `${item.score}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
