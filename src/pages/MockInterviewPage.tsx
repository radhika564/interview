import { Clock, FileDown, Mic, MicOff, Play, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AIScoreBreakdown } from '../components/AIScoreBreakdown';
import { api, downloadPdfReport } from '../services/api';
import type {
  InterviewCategory,
  InterviewEvaluationRecord,
  InterviewRecord,
  SafeUser,
} from '../types';
import { formatShortDate, formatTimeRemaining } from '../utils/formatters';

interface MockInterviewPageProps {
  user: SafeUser;
}

const CATEGORIES: InterviewCategory[] = [
  'Technical Interview',
  'HR Interview',
  'Behavioral Interview',
];

export function MockInterviewPage({ user }: MockInterviewPageProps) {
  const [category, setCategory] = useState<InterviewCategory>('Technical Interview');
  const [count, setCount] = useState(3);
  const [resumeBased, setResumeBased] = useState(true);

  const [activeInterview, setActiveInterview] = useState<InterviewRecord | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const [evaluation, setEvaluation] = useState<InterviewEvaluationRecord | null>(null);
  const [history, setHistory] = useState<Array<{ interview: InterviewRecord; evaluation: InterviewEvaluationRecord | null }>>([]);

  const [starting, setStarting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const roleLabel =
    user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

  const loadHistory = async () => {
    try {
      const res = await api.getInterviewHistory();
      const combined = res.interviews.map((i) => ({
        interview: i,
        evaluation: res.evaluations.find((e) => e.interviewId === i.id) ?? null,
      }));
      setHistory(combined);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  useEffect(() => {
    if (!activeInterview) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeInterview]);

  const stopVoice = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const toggleVoiceDictation = () => {
    setVoiceNote(null);
    if (isListening) {
      stopVoice();
      return;
    }
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceNote('Voice dictation is not supported in this browser; please submit your answer using text.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    const currentQ = activeInterview?.questions[currentIdx];

    recognition.onresult = (event: any) => {
      if (!currentQ) return;
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      if (transcript.trim()) {
        setAnswers((prev) => ({
          ...prev,
          [currentQ.id]: `${prev[currentQ.id] || ''} ${transcript.trim()}`.trim(),
        }));
      }
    };

    recognition.onerror = () => {
      setVoiceNote('Microphone capture stopped or permission denied. You can continue typing your response.');
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const handleStart = async () => {
    setError(null);
    setEvaluation(null);
    setStarting(true);
    try {
      const res = await api.startMockInterview({ category, count, resumeBased });
      setActiveInterview(res.interview);
      setCurrentIdx(0);
      setAnswers({});
      setElapsedSeconds(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start mock interview.');
    } finally {
      setStarting(false);
    }
  };

  const handleNextQuestion = async () => {
    if (!activeInterview) return;
    stopVoice();
    const q = activeInterview.questions[currentIdx];
    await api
      .saveInterviewAnswer(activeInterview.id, q.id, answers[q.id] || '', elapsedSeconds)
      .catch(() => {});
    if (currentIdx < activeInterview.questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    }
  };

  const handleEndInterview = async () => {
    if (!activeInterview) return;
    stopVoice();
    setCompleting(true);
    setError(null);
    try {
      const res = await api.completeMockInterview(activeInterview.id, answers, elapsedSeconds);
      setActiveInterview(null);
      setEvaluation(res.evaluation);
      loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate interview.');
    } finally {
      setCompleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {error}
        </div>
      )}

      {activeInterview ? (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="text-xs text-slate-500">
                {activeInterview.category} · {activeInterview.targetRole}
                {activeInterview.resumeBased ? ' · Resume-Tailored' : ''}
              </div>
              <h2 className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums">
                Question {currentIdx + 1} of {activeInterview.questions.length}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-mono text-sm font-semibold tabular-nums">
                <Clock className="w-4 h-4 text-indigo-300" aria-hidden="true" />
                <span>{formatTimeRemaining(elapsedSeconds)}</span>
              </div>
              <button
                type="button"
                disabled={completing}
                onClick={handleEndInterview}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{completing ? 'Evaluating Answers...' : 'End & Evaluate Interview'}</span>
              </button>
            </div>
          </div>

          {(() => {
            const q = activeInterview.questions[currentIdx];
            return (
              <div className="space-y-4">
                <div className="text-xs font-semibold text-indigo-700">Focus Area: {q.focusArea}</div>
                <p className="text-lg font-medium text-slate-900 leading-relaxed">{q.question}</p>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="interview-answer" className="text-xs font-semibold text-slate-700">
                      Your Response
                    </label>
                    <button
                      type="button"
                      onClick={toggleVoiceDictation}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                        isListening
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      <span>{isListening ? 'Stop Voice Dictation' : 'Optional Voice Answer'}</span>
                    </button>
                  </div>
                  {voiceNote && <p className="text-xs text-amber-700 mb-2">{voiceNote}</p>}
                  <textarea
                    id="interview-answer"
                    rows={6}
                    value={answers[q.id] || ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Type or dictate a structured response covering context, approach, and concrete outcomes..."
                    className="w-full p-3.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
              </div>
            );
          })()}

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <span className="text-xs text-slate-500">
              {currentIdx === activeInterview.questions.length - 1
                ? 'Final question — click End & Evaluate Interview when ready.'
                : 'Save your response and advance to the next question.'}
            </span>
            {currentIdx < activeInterview.questions.length - 1 ? (
              <button
                type="button"
                onClick={handleNextQuestion}
                className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                Next Question
              </button>
            ) : (
              <button
                type="button"
                disabled={completing}
                onClick={handleEndInterview}
                className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg"
              >
                {completing ? 'Evaluating...' : 'Submit & Evaluate'}
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Start AI Mock Interview</h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Gemini generates role-specific and resume-aware questions for {roleLabel}
              </p>
            </div>
            <button
              type="button"
              disabled={starting}
              onClick={handleStart}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>{starting ? 'Preparing Questions...' : 'Start Mock Interview'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
            <div>
              <label htmlFor="int-cat" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Interview Category
              </label>
              <select
                id="int-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as InterviewCategory)}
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
              <label htmlFor="int-count" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Question Count
              </label>
              <select
                id="int-count"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value={2}>2 Questions (Quick Calibration)</option>
                <option value={3}>3 Questions (Standard)</option>
                <option value={5}>5 Questions (Full Round)</option>
              </select>
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resumeBased}
                  onChange={(e) => setResumeBased(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                />
                <span>Include Resume-Based Questions</span>
              </label>
            </div>
          </div>
        </section>
      )}

      {/* Evaluation View */}
      {evaluation && (
        <div className="space-y-6">
          <AIScoreBreakdown scores={evaluation.skillBreakdown} latestEvaluation={evaluation} />

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Detailed Answer Feedback — {evaluation.category}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Overall Score: <span className="font-semibold text-indigo-700">{evaluation.overallScore}%</span> ·{' '}
                  {evaluation.targetRole}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadPdfReport(
                    `/api/reports/pdf/interview/${evaluation.interviewId}`,
                    `InterviewPro_Interview_${evaluation.interviewId}.pdf`,
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                Download Evaluation PDF
              </button>
            </div>

            <div className="space-y-4">
              {evaluation.questionFeedback.map((qf, idx) => (
                <div key={qf.questionId} className="p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      Q{idx + 1}. {qf.question}
                    </span>
                    <span className="font-mono text-xs font-bold text-indigo-700 tabular-nums">
                      Score {qf.score}% · Relevance {qf.relevance}% · Problem-Solving {qf.problemSolving}%
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg">
                    <span className="font-semibold text-slate-800">Your Answer:</span> {qf.userAnswer}
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <span className="font-semibold text-slate-900">Answer Feedback:</span> {qf.feedback}
                  </p>
                  <div className="text-xs text-indigo-950 bg-indigo-50/70 p-3 rounded-lg leading-relaxed">
                    <span className="font-semibold text-indigo-800">Suggested Better Answer:</span>{' '}
                    {qf.suggestedBetterAnswer}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Past Interviews */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-slate-900">Recent Mock Interviews</h3>
        <div className="mt-3 overflow-x-auto">
          {history.length === 0 ? (
            <p className="py-6 text-xs text-slate-400 text-center">No mock interviews completed yet.</p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3">Role</th>
                  <th className="py-2 px-3 text-right">Score</th>
                  <th className="py-2 pl-3 text-right">Evaluation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {history.map(({ interview, evaluation: ev }) => (
                  <tr key={interview.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 text-slate-500 tabular-nums">
                      {formatShortDate(interview.createdAt)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{interview.category}</td>
                    <td className="py-2.5 px-3 text-slate-600">{interview.targetRole}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-indigo-700 tabular-nums">
                      {ev ? `${ev.overallScore}%` : 'In Progress'}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      {ev && (
                        <button
                          type="button"
                          onClick={() => setEvaluation(ev)}
                          className="font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          View Feedback
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
