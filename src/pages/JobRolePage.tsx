import { Check, Code2, Cpu, Database, Globe, Layers, Terminal } from 'lucide-react';
import { useState } from 'react';
import { api } from '../services/api';
import type { JobRole, NavRoute, SafeUser } from '../types';

interface JobRolePageProps {
  user: SafeUser;
  onUserUpdated: (user: SafeUser) => void;
  onNavigate: (route: NavRoute) => void;
}

const ROLES: Array<{
  role: JobRole;
  icon: typeof Code2;
  summary: string;
  focusSkills: string;
}> = [
  {
    role: 'Python Developer',
    icon: Terminal,
    summary: 'Backend services, scripting, data pipelines, FastAPI/Django, and algorithmic fluency.',
    focusSkills: 'Python · Django/FastAPI · SQL · Testing · Async I/O',
  },
  {
    role: 'Java Developer',
    icon: Cpu,
    summary: 'Enterprise microservices, Spring Boot, JVM concurrency, and object-oriented architecture.',
    focusSkills: 'Java · Spring Boot · Hibernate · Microservices · JUnit',
  },
  {
    role: 'Data Analyst',
    icon: Database,
    summary: 'SQL querying, exploratory data analysis, statistical reasoning, and BI storytelling.',
    focusSkills: 'SQL · Python/Pandas · Excel · Statistics · Tableau/PowerBI',
  },
  {
    role: 'Web Developer',
    icon: Globe,
    summary: 'Responsive UI engineering, accessibility, state management, and browser performance.',
    focusSkills: 'HTML/CSS · TypeScript · React · Tailwind · Web APIs',
  },
  {
    role: 'Full Stack Developer',
    icon: Layers,
    summary: 'End-to-end product engineering spanning React UIs, Node/Express APIs, and databases.',
    focusSkills: 'React · Node.js · Express · MongoDB/SQL · System Design',
  },
  {
    role: 'Software Engineer',
    icon: Code2,
    summary: 'Data structures, algorithms, scalable system architecture, and clean software design.',
    focusSkills: 'DSA · System Design · OOP · Distributed Systems · Git',
  },
  {
    role: 'Other',
    icon: Code2,
    summary: 'Customize your exact target role title for specialized resume, GD, and interview prompts.',
    focusSkills: 'Tailored to your custom placement role title',
  },
];

export function JobRolePage({ user, onUserUpdated, onNavigate }: JobRolePageProps) {
  const [selectedRole, setSelectedRole] = useState<JobRole>(user.targetRole);
  const [customRole, setCustomRole] = useState(user.customRole || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    setSavedMsg(null);
    if (selectedRole === 'Other' && !customRole.trim()) {
      setError('Please enter your custom job role title.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.updateJobRole(selectedRole, selectedRole === 'Other' ? customRole.trim() : undefined);
      onUserUpdated(res.user);
      const display = selectedRole === 'Other' ? customRole.trim() : selectedRole;
      setSavedMsg(`Target role saved as "${display}". Resume, Aptitude, GD, and Mock Interviews are now calibrated for this role.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update job role.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Select Your Target Job Role</h2>
            <p className="text-sm text-slate-500 mt-1">
              Your selection personalizes Gemini Resume Analysis, Aptitude recommendations, GD topics, and Mock Interview questions.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            {saving ? 'Saving Role...' : 'Save Target Role'}
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}

        {savedMsg && (
          <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex flex-wrap items-center justify-between gap-3">
            <span>{savedMsg}</span>
            <button
              type="button"
              onClick={() => onNavigate('resume')}
              className="font-semibold underline text-emerald-900"
            >
              Proceed to Resume Analysis
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
          {ROLES.map((item) => {
            const Icon = item.icon;
            const isSelected = selectedRole === item.role;
            return (
              <button
                key={item.role}
                type="button"
                onClick={() => setSelectedRole(item.role)}
                aria-pressed={isSelected}
                className={`text-left p-5 rounded-xl border transition-colors flex flex-col justify-between ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/40 ring-1 ring-indigo-600'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                        isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Selected
                      </span>
                    )}
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">{item.role}</h3>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{item.summary}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] font-medium text-slate-500">
                  {item.focusSkills}
                </div>
              </button>
            );
          })}
        </div>

        {selectedRole === 'Other' && (
          <div className="mt-6 max-w-md">
            <label htmlFor="custom-role-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Custom Job Role Title
            </label>
            <input
              id="custom-role-input"
              type="text"
              value={customRole}
              onChange={(e) => setCustomRole(e.target.value)}
              placeholder="e.g., Machine Learning Engineer"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>
        )}
      </section>
    </div>
  );
}
