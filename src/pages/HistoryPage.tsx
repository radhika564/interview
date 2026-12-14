import { FileDown, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, downloadPdfReport } from '../services/api';
import type { HistoryItem, SafeUser } from '../types';
import { filterAndSortHistory, formatShortDate } from '../utils/formatters';

interface HistoryPageProps {
  user: SafeUser;
}

export function HistoryPage({ user }: HistoryPageProps) {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [moduleFilter, setModuleFilter] = useState<'all' | HistoryItem['module']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'score-desc' | 'score-asc'>('date-desc');
  const [selectedItem, setSelectedItem] = useState<HistoryItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getHistory()
      .then((res) => setItems(res.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = filterAndSortHistory(items, {
    moduleFilter,
    searchQuery,
    sortBy,
  });

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Preparation & Interview History</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Inspect past evaluations and export PDFKit preparation reports
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadPdfReport(
                '/api/reports/pdf/full',
                `InterviewPro_Complete_Report_${user.name.replace(/\s+/g, '_')}.pdf`,
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg whitespace-nowrap"
          >
            <FileDown className="w-4 h-4" aria-hidden="true" />
            Download Complete PDF Report
          </button>
        </div>

        {/* Filters & Sorting */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-5">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['all', 'All'],
                ['resume', 'Resume'],
                ['aptitude', 'Aptitude'],
                ['gd', 'Group Discussion'],
                ['interview', 'Mock Interview'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setModuleFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  moduleFilter === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search activity..."
                aria-label="Search history"
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <select
              value={sortBy}
              aria-label="Sort history"
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="date-desc">Newest First</option>
              <option value="date-asc">Oldest First</option>
              <option value="score-desc">Highest Score</option>
              <option value="score-asc">Lowest Score</option>
            </select>
          </div>
        </div>

        {/* History Table */}
        <div className="mt-5 overflow-x-auto">
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading history...</div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              No matching records found.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Title</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Score</th>
                  <th className="py-2.5 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={`${item.module}-${item.id}`} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatShortDate(item.date)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {item.category}
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-sm font-medium text-slate-900">{item.title}</div>
                      <div className="text-xs text-slate-500">{item.subtitle}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{item.status}</td>
                    <td className="py-3 px-4 text-right font-mono text-sm font-semibold text-indigo-700 tabular-nums">
                      {item.score > 0 ? `${item.score}%` : '—'}
                    </td>
                    <td className="py-3 pl-4 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() => setSelectedItem(item)}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        View Details
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadPdfReport(
                            `/api/reports/pdf/${item.module}/${item.id}`,
                            `InterviewPro_${item.module}_${item.id}.pdf`,
                          )
                        }
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                      >
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Detail Inspector Modal */}
      {selectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Details for ${selectedItem.title}`}
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs text-indigo-600 font-semibold">{selectedItem.category}</div>
                <h3 className="text-base font-semibold text-slate-900">{selectedItem.title}</h3>
              </div>
              <button
                type="button"
                aria-label="Close details dialog"
                onClick={() => setSelectedItem(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-700">
              <div className="flex items-center gap-4 pb-3 border-b border-slate-100">
                <span>Date: {formatShortDate(selectedItem.date)}</span>
                <span aria-hidden="true">·</span>
                <span>Score: {selectedItem.score}%</span>
                <span aria-hidden="true">·</span>
                <span>Status: {selectedItem.status}</span>
              </div>

              {selectedItem.module === 'resume' && (() => {
                const r = selectedItem.detail as any;
                return (
                  <div className="space-y-3">
                    <p><span className="font-semibold text-slate-900">Technical Skills:</span> {r.technicalSkills?.join(', ')}</p>
                    <p><span className="font-semibold text-slate-900">Missing Skills:</span> {r.missingSkills?.join(', ')}</p>
                    <p><span className="font-semibold text-slate-900">Strengths:</span> {r.strengths?.join(' | ')}</p>
                    <p><span className="font-semibold text-slate-900">Suggestions:</span> {r.suggestions?.join(' | ')}</p>
                  </div>
                );
              })()}

              {selectedItem.module === 'aptitude' && (() => {
                const t = selectedItem.detail as any;
                return (
                  <div className="space-y-3">
                    <p><span className="font-semibold text-slate-900">Topic:</span> {t.topic}</p>
                    <p><span className="font-semibold text-slate-900">Weak Topics:</span> {t.weakTopics?.join(', ') || 'None'}</p>
                    <div className="space-y-2">
                      {(t.questions || []).map((q: any, idx: number) => (
                        <div key={q.id} className="p-3 bg-slate-50 rounded-lg">
                          <div className="font-semibold text-slate-900">Q{idx + 1}. {q.question}</div>
                          <div className="mt-1 text-slate-600">Correct: {q.options?.[q.correctIndex]} · {q.explanation}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {selectedItem.module === 'gd' && (() => {
                const { participant, session } = selectedItem.detail as any;
                const ev = participant?.evaluation;
                return (
                  <div className="space-y-3">
                    <p><span className="font-semibold text-slate-900">Topic:</span> {session?.topicTitle}</p>
                    {ev ? (
                      <>
                        <p>
                          Communication {ev.communicationSkills}% · Confidence {ev.confidence}% · Clarity{' '}
                          {ev.clarityOfThoughts}% · Leadership {ev.leadershipQualities}%
                        </p>
                        <p><span className="font-semibold text-slate-900">Strengths:</span> {ev.strengths?.join(' | ')}</p>
                        <p><span className="font-semibold text-slate-900">Suggestions:</span> {ev.improvementSuggestions?.join(' | ')}</p>
                      </>
                    ) : (
                      <p>Evaluation pending discussion end.</p>
                    )}
                  </div>
                );
              })()}

              {selectedItem.module === 'interview' && (() => {
                const { evaluation } = selectedItem.detail as any;
                return evaluation ? (
                  <div className="space-y-3">
                    <p><span className="font-semibold text-slate-900">Strengths:</span> {evaluation.strengths?.join(' | ')}</p>
                    <p><span className="font-semibold text-slate-900">Recommendations:</span> {evaluation.recommendations?.join(' | ')}</p>
                    {(evaluation.questionFeedback || []).map((qf: any, idx: number) => (
                      <div key={qf.questionId} className="p-3 bg-slate-50 rounded-lg space-y-1">
                        <div className="font-semibold text-slate-900">Q{idx + 1} ({qf.score}%): {qf.question}</div>
                        <p className="text-slate-600">{qf.feedback}</p>
                        <p className="text-indigo-800">Better Answer: {qf.suggestedBetterAnswer}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p>Interview not yet evaluated.</p>
                );
              })()}
            </div>

            <div className="px-6 py-3 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() =>
                  downloadPdfReport(
                    `/api/reports/pdf/${selectedItem.module}/${selectedItem.id}`,
                    `InterviewPro_${selectedItem.module}_${selectedItem.id}.pdf`,
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                Download PDF Report
              </button>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
