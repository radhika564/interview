import {
  BarChart3,
  Bell,
  Briefcase,
  CheckCheck,
  Clock,
  FileDown,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Users,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { api, downloadPdfReport } from '../services/api';
import type { NavRoute, NotificationItem, SafeUser } from '../types';
import { formatShortDate } from '../utils/formatters';

interface DashboardLayoutProps {
  user: SafeUser;
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: NavRoute; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'job-role', label: 'Job Role', icon: Briefcase },
  { id: 'resume', label: 'Resume Analysis', icon: FileText },
  { id: 'aptitude', label: 'Aptitude Prep', icon: GraduationCap },
  { id: 'gd', label: 'Group Discussion', icon: Users },
  { id: 'interview', label: 'AI Mock Interview', icon: Mic },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'history', label: 'Interview History', icon: Clock },
];

const ROUTE_TITLES: Record<NavRoute, { section: string; title: string }> = {
  dashboard: { section: 'Overview', title: 'Placement Readiness Dashboard' },
  'job-role': { section: 'Calibration', title: 'Target Job Role Selection' },
  resume: { section: 'Preparation', title: 'AI Resume Analysis' },
  aptitude: { section: 'Preparation', title: 'Aptitude Preparation' },
  gd: { section: 'Collaboration', title: 'Live Collaborative Group Discussion' },
  interview: { section: 'Evaluation', title: 'AI Mock Interview & Evaluation' },
  analytics: { section: 'Insights', title: 'Performance Analytics' },
  history: { section: 'Records', title: 'Interview History & PDF Reports' },
};

export function DashboardLayout({
  user,
  activeRoute,
  onNavigate,
  onLogout,
  children,
}: DashboardLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const roleLabel =
    user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

  useEffect(() => {
    let active = true;
    api
      .getNotifications()
      .then((res) => {
        if (active) setNotifications(res.notifications);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeRoute]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkRead = async () => {
    try {
      await api.markNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // ignore
    }
  };

  const handleDownloadFullReport = async () => {
    setDownloadingPdf(true);
    setPdfError(null);
    try {
      await downloadPdfReport(
        '/api/reports/pdf/full',
        `InterviewPro_${user.name.replace(/\s+/g, '_')}_Report.pdf`,
      );
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'PDF download failed');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const routeMeta = ROUTE_TITLES[activeRoute];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200">
      <div className="px-5 h-16 flex items-center justify-between border-b border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            setMobileOpen(false);
          }}
          className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
        >
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            InterviewPro
          </span>
        </button>
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="px-4 py-4 border-b border-slate-800/80">
        <div className="text-xs text-slate-400">Target Role</div>
        <button
          type="button"
          onClick={() => {
            onNavigate('job-role');
            setMobileOpen(false);
          }}
          className="mt-1 w-full flex items-center justify-between text-left px-3 py-2 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-sm font-medium text-white transition-colors"
        >
          <span className="truncate">{roleLabel}</span>
          <span className="text-xs text-indigo-300 shrink-0 ml-2">Change</span>
        </button>
      </div>

      <nav aria-label="Primary Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-3 shrink-0">
        <div className="flex items-center gap-3">
          <img
            src="/src/assets/images/avatar_candidate_profile_1797142900333.jpg"
            alt={`${user.name} profile portrait`}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover border border-slate-700 shrink-0 bg-slate-800"
          />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-white truncate">{user.name}</div>
            <div className="text-xs text-slate-400 truncate">{user.email}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 rounded-lg transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>InterviewPro</span>
                <span aria-hidden="true">/</span>
                <span>{routeMeta.section}</span>
              </div>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {routeMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="relative">
              <button
                type="button"
                aria-label={`Notifications (${unreadCount} unread)`}
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <Bell className="w-5 h-5" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-indigo-600" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white border border-slate-200 rounded-xl shadow-lg p-4 z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-sm font-semibold text-slate-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                      >
                        <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="mt-2 max-h-64 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-xs text-slate-500 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="py-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-semibold ${n.read ? 'text-slate-700' : 'text-indigo-700'}`}>
                              {n.title}
                            </span>
                            <span className="text-[11px] text-slate-400 shrink-0">
                              {formatShortDate(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleDownloadFullReport}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">
                {downloadingPdf ? 'Generating PDF...' : 'Download Full Report'}
              </span>
              <span className="sm:hidden">Report</span>
            </button>
          </div>
        </header>

        {pdfError && (
          <div className="mx-4 sm:mx-8 mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between">
            <span>{pdfError}</span>
            <button type="button" onClick={() => setPdfError(null)} className="underline ml-3">
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
