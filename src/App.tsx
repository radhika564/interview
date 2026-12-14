import { useEffect, useState } from 'react';
import { DashboardLayout } from './layouts/DashboardLayout';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AptitudePage } from './pages/AptitudePage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { GroupDiscussionPage } from './pages/GroupDiscussionPage';
import { HistoryPage } from './pages/HistoryPage';
import { JobRolePage } from './pages/JobRolePage';
import { MockInterviewPage } from './pages/MockInterviewPage';
import { ResumeAnalysisPage } from './pages/ResumeAnalysisPage';
import { api, getAuthToken, setAuthToken } from './services/api';
import type { NavRoute, SafeUser } from './types';

export default function App() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [activeRoute, setActiveRoute] = useState<NavRoute>('dashboard');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const initSession = async () => {
      try {
        const token = getAuthToken();
        if (token) {
          const res = await api.getMe();
          setUser(res.user);
          return;
        }
        if (autostart) {
          const res = await api.login({
            email: 'alex.morgan@interviewpro.edu',
            password: 'Placement@2026',
          });
          setAuthToken(res.token);
          setUser(res.user);
        }
      } catch {
        setAuthToken(null);
        setUser(null);
      } finally {
        setCheckingSession(false);
      }
    };

    initSession();
  }, []);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setActiveRoute('dashboard');
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">Loading InterviewPro workspace...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthenticated={(loggedInUser) => setUser(loggedInUser)} />;
  }

  return (
    <DashboardLayout
      user={user}
      activeRoute={activeRoute}
      onNavigate={setActiveRoute}
      onLogout={handleLogout}
    >
      {activeRoute === 'dashboard' && (
        <DashboardPage user={user} onNavigate={setActiveRoute} />
      )}
      {activeRoute === 'job-role' && (
        <JobRolePage
          user={user}
          onUserUpdated={setUser}
          onNavigate={setActiveRoute}
        />
      )}
      {activeRoute === 'resume' && <ResumeAnalysisPage user={user} />}
      {activeRoute === 'aptitude' && <AptitudePage user={user} />}
      {activeRoute === 'gd' && <GroupDiscussionPage user={user} />}
      {activeRoute === 'interview' && <MockInterviewPage user={user} />}
      {activeRoute === 'analytics' && <AnalyticsPage user={user} />}
      {activeRoute === 'history' && <HistoryPage user={user} />}
    </DashboardLayout>
  );
}
