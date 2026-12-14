import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  RadialLinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line, Radar } from 'react-chartjs-2';
import type { AggregatedMetrics, SkillBreakdownScores } from '../types';

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  RadialLinearScale,
  Filler,
  Tooltip,
  Legend,
);

const FONT_FAMILY = "'DM Sans', sans-serif";

export function SkillBreakdownDoughnut({ scores }: { scores: SkillBreakdownScores }) {
  const values = [
    scores.technicalSkills,
    scores.communicationSkills,
    scores.confidence,
    scores.clarity,
    scores.presentationAndDelivery,
  ];
  const hasData = values.some((v) => v > 0);
  const average = hasData ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;

  const data = {
    labels: [
      'Technical Skills',
      'Communication Skills',
      'Confidence',
      'Answer Clarity',
      'Presentation & Delivery',
    ],
    datasets: [
      {
        data: hasData ? values : [1, 1, 1, 1, 1],
        backgroundColor: hasData
          ? ['#312E81', '#4F46E5', '#6366F1', '#818CF8', '#0F172A']
          : ['#E2E8F0', '#E2E8F0', '#E2E8F0', '#E2E8F0', '#E2E8F0'],
        borderWidth: 2,
        borderColor: '#FFFFFF',
        hoverOffset: 4,
      },
    ],
  };

  return (
    <div className="relative h-56 w-56 mx-auto">
      <Doughnut
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          cutout: '72%',
          plugins: {
            legend: { display: false },
            tooltip: {
              enabled: hasData,
              backgroundColor: '#0F172A',
              titleFont: { family: FONT_FAMILY, size: 12 },
              bodyFont: { family: FONT_FAMILY, size: 12 },
              callbacks: {
                label: (ctx) => `${ctx.label}: ${ctx.parsed}/100`,
              },
            },
          },
        }}
      />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-slate-900 tabular-nums">{average}%</span>
        <span className="text-xs font-medium text-slate-500">Composite</span>
      </div>
    </div>
  );
}

export function ModuleBarChart({ metrics }: { metrics: AggregatedMetrics }) {
  const data = {
    labels: ['Resume Match', 'Aptitude', 'Group Discussion', 'Mock Interview', 'Overall'],
    datasets: [
      {
        label: 'Score (%)',
        data: [
          metrics.resumeScore,
          metrics.aptitudeScore,
          metrics.gdScore,
          metrics.averageInterviewScore,
          metrics.overallPreparationProgress,
        ],
        backgroundColor: ['#4F46E5', '#6366F1', '#312E81', '#0F172A', '#4338CA'],
        borderRadius: 6,
        barThickness: 32,
      },
    ],
  };

  return (
    <div className="h-64">
      <Bar
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              min: 0,
              max: 100,
              grid: { color: '#F1F5F9' },
              ticks: { font: { family: FONT_FAMILY, size: 11 }, color: '#64748B' },
            },
            x: {
              grid: { display: false },
              ticks: { font: { family: FONT_FAMILY, size: 11 }, color: '#475569' },
            },
          },
          plugins: {
            legend: { display: false },
            tooltip: { backgroundColor: '#0F172A' },
          },
        }}
      />
    </div>
  );
}

export function ProgressLineChart({
  timeline,
}: {
  timeline: AggregatedMetrics['progressTimeline'];
}) {
  const labels = timeline.length > 0 ? timeline.map((t) => t.label) : ['No sessions yet'];
  const values = timeline.length > 0 ? timeline.map((t) => t.score) : [0];

  const data = {
    labels,
    datasets: [
      {
        label: 'Performance Trajectory (%)',
        data: values,
        borderColor: '#4F46E5',
        backgroundColor: 'rgba(79, 70, 229, 0.1)',
        borderWidth: 2.5,
        pointBackgroundColor: '#0F172A',
        pointRadius: 4,
        tension: 0.25,
        fill: true,
      },
    ],
  };

  return (
    <div className="h-64">
      <Line
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              min: 0,
              max: 100,
              grid: { color: '#F1F5F9' },
              ticks: { font: { family: FONT_FAMILY, size: 11 }, color: '#64748B' },
            },
            x: {
              grid: { display: false },
              ticks: { font: { family: FONT_FAMILY, size: 11 }, color: '#475569' },
            },
          },
          plugins: {
            legend: { display: false },
            tooltip: { backgroundColor: '#0F172A' },
          },
        }}
      />
    </div>
  );
}

export function CompetencyRadarChart({ scores }: { scores: SkillBreakdownScores }) {
  const data = {
    labels: [
      'Technical Skills',
      'Communication',
      'Confidence',
      'Answer Clarity',
      'Presentation',
    ],
    datasets: [
      {
        label: 'Your Profile',
        data: [
          scores.technicalSkills,
          scores.communicationSkills,
          scores.confidence,
          scores.clarity,
          scores.presentationAndDelivery,
        ],
        backgroundColor: 'rgba(79, 70, 229, 0.18)',
        borderColor: '#4F46E5',
        borderWidth: 2,
        pointBackgroundColor: '#312E81',
      },
      {
        label: 'Placement Target (85%)',
        data: [85, 85, 85, 85, 85],
        backgroundColor: 'rgba(15, 23, 42, 0.04)',
        borderColor: '#94A3B8',
        borderDash: [4, 4],
        borderWidth: 1.5,
        pointRadius: 0,
      },
    ],
  };

  return (
    <div className="h-72">
      <Radar
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            r: {
              min: 0,
              max: 100,
              ticks: { display: false, stepSize: 25 },
              grid: { color: '#E2E8F0' },
              angleLines: { color: '#E2E8F0' },
              pointLabels: { font: { family: FONT_FAMILY, size: 11 }, color: '#334155' },
            },
          },
          plugins: {
            legend: {
              position: 'bottom',
              labels: { font: { family: FONT_FAMILY, size: 11 }, boxWidth: 12 },
            },
          },
        }}
      />
    </div>
  );
}
