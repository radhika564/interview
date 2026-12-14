import { AlertCircle, CheckCircle2, FileDown, FileText, Upload } from 'lucide-react';
import { type DragEvent, useEffect, useRef, useState } from 'react';
import { api, downloadPdfReport } from '../services/api';
import type { ResumeAnalysisRecord, SafeUser } from '../types';
import { formatShortDate } from '../utils/formatters';

interface ResumeAnalysisPageProps {
  user: SafeUser;
}

export function ResumeAnalysisPage({ user }: ResumeAnalysisPageProps) {
  const [analyses, setAnalyses] = useState<ResumeAnalysisRecord[]>([]);
  const [selectedAnalysis, setSelectedAnalysis] = useState<ResumeAnalysisRecord | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [inputMode, setInputMode] = useState<'pdf' | 'text'>('pdf');
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const roleLabel =
    user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

  useEffect(() => {
    api
      .getResumeHistory()
      .then((res) => {
        setAnalyses(res.analyses);
        if (res.analyses.length > 0) {
          setSelectedAnalysis(res.analyses[0]);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingHistory(false));
  }, []);

  const handleAnalyze = async () => {
    setError(null);
    const formData = new FormData();
    formData.append('targetRole', roleLabel);

    if (inputMode === 'pdf') {
      if (!file) {
        setError('Please select a PDF resume file first.');
        return;
      }
      formData.append('resume', file);
    } else {
      if (pastedText.trim().length < 50) {
        setError('Please enter at least 50 characters of resume text to analyze.');
        return;
      }
      formData.append('resumeText', pastedText.trim());
      formData.append('fileName', `${user.name.replace(/\s+/g, '_')}_Resume.pdf`);
    }

    setLoading(true);
    try {
      const res = await api.analyzeResume(formData);
      setAnalyses((prev) => [res.analysis, ...prev]);
      setSelectedAnalysis(res.analysis);
      setFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setInputMode('pdf');
      setFile(dropped);
      setError(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload & Extraction Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">AI Resume Compatibility Analyzer</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Evaluated against target role: <span className="font-semibold text-slate-800">{roleLabel}</span>
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setInputMode('pdf')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                inputMode === 'pdf' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Upload PDF
            </button>
            <button
              type="button"
              onClick={() => setInputMode('text')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                inputMode === 'text' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Paste Text
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="mt-5">
          {inputMode === 'pdf' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
                dragActive ? 'border-indigo-500 bg-indigo-50/40' : 'border-slate-300 bg-slate-50/60'
              }`}
            >
              <Upload className="w-8 h-8 text-indigo-600 mx-auto" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-slate-800">
                {file ? `Selected: ${file.name}` : 'Drag and drop your PDF resume here'}
              </p>
              <p className="text-xs text-slate-500 mt-1">PDF format up to 8 MB · Server-side text extraction</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                aria-label="Choose PDF resume file"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                >
                  Browse PDF File
                </button>
                <button
                  type="button"
                  disabled={loading || !file}
                  onClick={handleAnalyze}
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg"
                >
                  {loading ? 'Analyzing with Gemini...' : 'Run AI Resume Analysis'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <label htmlFor="resume-paste" className="block text-xs font-semibold text-slate-700">
                Paste Resume Content
              </label>
              <textarea
                id="resume-paste"
                rows={6}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste your education, technical skills, internship experience, and projects..."
                className="w-full p-3.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
              <button
                type="button"
                disabled={loading}
                onClick={handleAnalyze}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg"
              >
                {loading ? 'Analyzing with Gemini...' : 'Run AI Resume Analysis'}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Results + History Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          {!selectedAnalysis ? (
            <div className="py-12 text-center">
              <FileText className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-slate-700">
                {loadingHistory ? 'Loading resume analyses...' : 'No resume analysis selected'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Upload a PDF resume above to inspect skill compatibility and missing competencies.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{selectedAnalysis.fileName}</h3>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                    <span>{selectedAnalysis.targetRole}</span>
                    <span aria-hidden="true">·</span>
                    <span>Analyzed {formatShortDate(selectedAnalysis.createdAt)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Compatibility Score</div>
                    <div className="font-display text-2xl font-bold text-indigo-700 tabular-nums">
                      {selectedAnalysis.compatibilityScore}%
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadPdfReport(
                        `/api/reports/pdf/resume/${selectedAnalysis.id}`,
                        `InterviewPro_Resume_${selectedAnalysis.id}.pdf`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                    PDF Report
                  </button>
                </div>
              </div>

              {/* Score bar */}
              <div className="space-y-1.5">
                <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full"
                    style={{ width: `${selectedAnalysis.compatibilityScore}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                    Technical Skills Detected
                  </h4>
                  <p className="mt-2 text-sm text-slate-800 leading-relaxed">
                    {selectedAnalysis.technicalSkills.join(' · ') || 'None detected'}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                    Soft Skills Detected
                  </h4>
                  <p className="mt-2 text-sm text-slate-800 leading-relaxed">
                    {selectedAnalysis.softSkills.join(' · ') || 'None detected'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
                <div>
                  <h4 className="text-xs font-semibold text-slate-700">Education Summary</h4>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    {selectedAnalysis.educationSummary}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-700">Experience Summary</h4>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    {selectedAnalysis.experienceSummary}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h4 className="text-xs font-semibold text-amber-700 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  Missing Skills for {selectedAnalysis.targetRole}
                </h4>
                <p className="mt-1.5 text-sm text-slate-800">
                  {selectedAnalysis.missingSkills.join(' · ') || 'No major skill gaps detected.'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-slate-100">
                <div>
                  <h4 className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5 mb-2">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Strengths
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed list-disc pl-4">
                    {selectedAnalysis.strengths.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-rose-700 mb-2">Weaknesses</h4>
                  <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed list-disc pl-4">
                    {selectedAnalysis.weaknesses.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-indigo-700 mb-2">Improvement Suggestions</h4>
                  <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed list-disc pl-4">
                    {selectedAnalysis.suggestions.map((sg, idx) => (
                      <li key={idx}>{sg}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>

        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-slate-900">Saved Resume Analyses</h3>
          <p className="text-xs text-slate-500 mt-0.5">Select an evaluation to inspect details</p>
          <div className="mt-4 divide-y divide-slate-100">
            {analyses.length === 0 ? (
              <p className="py-6 text-xs text-slate-400 text-center">No resume scans yet.</p>
            ) : (
              analyses.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedAnalysis(item)}
                  className={`w-full text-left py-3 px-3 rounded-lg transition-colors ${
                    selectedAnalysis?.id === item.id ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 truncate">{item.fileName}</span>
                    <span className="font-mono text-xs font-bold text-indigo-700 tabular-nums shrink-0">
                      {item.compatibilityScore}%
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1">
                    <span>{item.targetRole}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(item.createdAt)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
