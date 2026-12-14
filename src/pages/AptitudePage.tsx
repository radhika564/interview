import { CheckCircle2, Clock, FileDown, Play, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, downloadPdfReport } from '../services/api';
import type {
  AptitudeCategory,
  AptitudeDifficulty,
  AptitudeQuestion,
  AptitudeTestRecord,
  SafeUser,
} from '../types';
import { formatShortDate, formatTimeRemaining } from '../utils/formatters';

interface AptitudePageProps {
  user: SafeUser;
}

const CATEGORIES: AptitudeCategory[] = [
  'Quantitative Aptitude',
  'Logical Reasoning',
  'Verbal Ability',
];

const DIFFICULTIES: AptitudeDifficulty[] = ['Easy', 'Medium', 'Hard'];

const TOPIC_SUGGESTIONS: Record<AptitudeCategory, string[]> = {
  'Quantitative Aptitude': [
    'Time, Speed & Work',
    'Percentages & Profit/Loss',
    'Permutations & Probability',
    'Ratios & Proportions',
  ],
  'Logical Reasoning': [
    'Deductive Logic & Sequences',
    'Syllogisms & Seating',
    'Blood Relations & Coding',
    'Data Sufficiency',
  ],
  'Verbal Ability': [
    'Reading Comprehension',
    'Sentence Correction & Grammar',
    'Para Jumbles & Inference',
    'Vocabulary & Analogies',
  ],
};

export function AptitudePage({ user }: AptitudePageProps) {
  const [category, setCategory] = useState<AptitudeCategory>('Quantitative Aptitude');
  const [difficulty, setDifficulty] = useState<AptitudeDifficulty>('Medium');
  const [topic, setTopic] = useState(TOPIC_SUGGESTIONS['Quantitative Aptitude'][0]);
  const [count, setCount] = useState(5);

  const [activeQuestions, setActiveQuestions] = useState<AptitudeQuestion[] | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [durationSeconds, setDurationSeconds] = useState(300);
  const [remainingSeconds, setRemainingSeconds] = useState(300);

  const [completedResult, setCompletedResult] = useState<AptitudeTestRecord | null>(null);
  const [history, setHistory] = useState<AptitudeTestRecord[]>([]);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getAptitudeHistory()
      .then((res) => setHistory(res.tests))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setTopic(TOPIC_SUGGESTIONS[category][0]);
  }, [category]);

  useEffect(() => {
    if (!activeQuestions || completedResult) return;
    if (remainingSeconds <= 0) {
      handleSubmitTest();
      return;
    }
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuestions, completedResult, remainingSeconds]);

  const handleStartTest = async () => {
    setError(null);
    setCompletedResult(null);
    setGenerating(true);
    try {
      const res = await api.generateAptitudeTest({ category, difficulty, topic, count });
      setActiveQuestions(res.questions);
      setCurrentIdx(0);
      setAnswers({});
      setDurationSeconds(res.durationSeconds);
      setRemainingSeconds(res.durationSeconds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate aptitude questions.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitTest = async () => {
    if (!activeQuestions || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const spent = Math.max(1, durationSeconds - remainingSeconds);
      const res = await api.submitAptitudeTest({
        category,
        difficulty,
        topic,
        durationSeconds,
        timeSpentSeconds: spent,
        questions: activeQuestions,
        answers,
      });
      setCompletedResult(res.test);
      setActiveQuestions(null);
      setHistory((prev) => [res.test, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit test.');
    } finally {
      setSubmitting(false);
    }
  };

  // Compute category-wise stats from history
  const categoryStats = CATEGORIES.map((cat) => {
    const items = history.filter((t) => t.category === cat);
    const avg =
      items.length > 0
        ? Math.round(items.reduce((a, b) => a + b.scorePercent, 0) / items.length)
        : 0;
    const weakSet = new Set<string>();
    items.forEach((t) => t.weakTopics.forEach((w) => weakSet.add(w)));
    return { category: cat, attempts: items.length, average: avg, weakAreas: Array.from(weakSet) };
  });

  const roleLabel =
    user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* Active Timed Test Runner */}
      {activeQuestions ? (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="text-xs text-slate-500">
                {category} · {difficulty} · {topic}
              </div>
              <h2 className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums">
                Question {currentIdx + 1} of {activeQuestions.length}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-mono text-sm font-semibold tabular-nums">
                <Clock className="w-4 h-4 text-indigo-300" aria-hidden="true" />
                <span>{formatTimeRemaining(remainingSeconds)}</span>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitTest}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
              >
                {submitting ? 'Submitting...' : 'Submit Test'}
              </button>
            </div>
          </div>

          {/* Question Palette */}
          <div className="flex flex-wrap gap-2">
            {activeQuestions.map((q, idx) => {
              const answered = typeof answers[q.id] === 'number';
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`w-9 h-9 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                    isCurrent
                      ? 'bg-indigo-600 text-white'
                      : answered
                      ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {(() => {
            const q = activeQuestions[currentIdx];
            const selected = answers[q.id];
            return (
              <div className="space-y-4">
                <div className="text-xs font-medium text-indigo-700">Topic: {q.topic}</div>
                <p className="text-base font-medium text-slate-900 leading-relaxed">{q.question}</p>

                <div className="space-y-2.5 pt-2">
                  {q.options.map((opt, optIdx) => {
                    const isPicked = selected === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={`w-full text-left p-4 rounded-xl border text-sm transition-colors flex items-center gap-3 ${
                          isPicked
                            ? 'border-indigo-600 bg-indigo-50 text-slate-900 font-medium'
                            : 'border-slate-200 hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${
                            isPicked ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={currentIdx === activeQuestions.length - 1}
              onClick={() => setCurrentIdx((i) => Math.min(activeQuestions.length - 1, i + 1))}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-lg"
            >
              Next Question
            </button>
          </div>
        </section>
      ) : (
        /* Configuration Panel */
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Configure AI Aptitude Mock Test</h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Topic-wise adaptive questions generated via Gemini for {roleLabel} placements
              </p>
            </div>
            <button
              type="button"
              disabled={generating}
              onClick={handleStartTest}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>{generating ? 'Generating Questions...' : 'Start Timed Test'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-5">
            <div>
              <label htmlFor="apt-cat" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Category
              </label>
              <select
                id="apt-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as AptitudeCategory)}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="apt-topic" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Practice Topic
              </label>
              <select
                id="apt-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {TOPIC_SUGGESTIONS[category].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="apt-diff" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Difficulty Level
              </label>
              <select
                id="apt-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as AptitudeDifficulty)}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="apt-count" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Questions & Timer
              </label>
              <select
                id="apt-count"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value={3}>3 Questions (3 min)</option>
                <option value={5}>5 Questions (5 min)</option>
                <option value={8}>8 Questions (8 min)</option>
                <option value={10}>10 Questions (10 min)</option>
              </select>
            </div>
          </div>
        </section>
      )}

      {/* Completed Result & Explanations */}
      {completedResult && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Test Result: {completedResult.category} ({completedResult.difficulty})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Score: {completedResult.scorePercent}% · {completedResult.correctCount} of{' '}
                {completedResult.totalQuestions} correct · Weak areas:{' '}
                {completedResult.weakTopics.join(', ') || 'None identified'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                downloadPdfReport(
                  `/api/reports/pdf/aptitude/${completedResult.id}`,
                  `InterviewPro_Aptitude_${completedResult.id}.pdf`,
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              Download Test PDF
            </button>
          </div>

          <div className="space-y-4">
            {completedResult.questions.map((q, idx) => {
              const isCorrect = q.selectedIndex === q.correctIndex;
              return (
                <div key={q.id} className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-slate-900">
                      Q{idx + 1}. {q.question}
                    </p>
                    {isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        Correct
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 shrink-0">
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                        Incorrect
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600">
                    Your Answer:{' '}
                    <span className="font-semibold text-slate-900">
                      {q.selectedIndex !== undefined && q.selectedIndex >= 0
                        ? q.options[q.selectedIndex]
                        : 'Unanswered'}
                    </span>{' '}
                    · Correct Answer:{' '}
                    <span className="font-semibold text-emerald-700">{q.options[q.correctIndex]}</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed pt-1 border-t border-slate-200/60">
                    <span className="font-semibold">Explanation:</span> {q.explanation}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Category-wise Performance & History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-slate-900">Category-wise Performance</h3>
          <p className="text-xs text-slate-500 mt-0.5">Weak area identification across attempts</p>
          <div className="mt-4 space-y-4">
            {categoryStats.map((stat) => (
              <div key={stat.category} className="space-y-1.5 pb-3 border-b border-slate-100 last:border-b-0">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-900">{stat.category}</span>
                  <span className="font-mono text-xs font-semibold text-indigo-700 tabular-nums">
                    {stat.average}% ({stat.attempts} tests)
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${stat.average}%` }} />
                </div>
                <div className="text-[11px] text-slate-500">
                  Weak areas: {stat.weakAreas.length > 0 ? stat.weakAreas.join(', ') : 'None flagged'}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-slate-900">Aptitude Test History</h3>
          <div className="mt-4 overflow-x-auto">
            {history.length === 0 ? (
              <p className="py-8 text-xs text-slate-400 text-center">No aptitude tests completed yet.</p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Difficulty</th>
                    <th className="py-2 px-3 text-right">Score</th>
                    <th className="py-2 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {history.map((test) => (
                    <tr key={test.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 text-slate-500 tabular-nums">
                        {formatShortDate(test.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{test.category}</td>
                      <td className="py-2.5 px-3 text-slate-600">{test.difficulty}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-indigo-700 tabular-nums">
                        {test.scorePercent}%
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => setCompletedResult(test)}
                          className="font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
