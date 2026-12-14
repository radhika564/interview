import type {
  AggregatedMetrics,
  AptitudeCategory,
  AptitudeDifficulty,
  AptitudeQuestion,
  AptitudeTestRecord,
  DashboardPayload,
  GDParticipantRecord,
  GDSessionRecord,
  GDTopic,
  HistoryItem,
  InterviewCategory,
  InterviewEvaluationRecord,
  InterviewRecord,
  JobRole,
  NotificationItem,
  PerformanceReportRecord,
  ResumeAnalysisRecord,
  SafeUser,
} from '../types';

const TOKEN_KEY = 'interviewpro_token';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || 'Unexpected server response.' };
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function downloadPdfReport(url: string, fallbackFileName: string): Promise<void> {
  const token = getAuthToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: 'include',
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || 'Failed to download PDF report.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fallbackFileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

export const api = {
  register(payload: {
    name: string;
    email: string;
    password: string;
    college?: string;
    graduationYear?: string;
    targetRole?: JobRole;
    customRole?: string;
  }) {
    return request<{ token: string; user: SafeUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<{ token: string; user: SafeUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout() {
    return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  getMe() {
    return request<{ user: SafeUser }>('/api/auth/me');
  },

  updateJobRole(targetRole: JobRole, customRole?: string) {
    return request<{ user: SafeUser }>('/api/user/role', {
      method: 'PUT',
      body: JSON.stringify({ targetRole, customRole }),
    });
  },

  getNotifications() {
    return request<{ notifications: NotificationItem[] }>('/api/user/notifications');
  },

  markNotificationsRead() {
    return request<{ ok: boolean }>('/api/user/notifications/read', { method: 'POST' });
  },

  getDashboard() {
    return request<DashboardPayload>('/api/analytics/dashboard');
  },

  analyzeResume(formData: FormData) {
    return request<{ analysis: ResumeAnalysisRecord }>('/api/resume/analyze', {
      method: 'POST',
      body: formData,
    });
  },

  getResumeHistory() {
    return request<{ analyses: ResumeAnalysisRecord[] }>('/api/resume/history');
  },

  generateAptitudeTest(payload: {
    category: AptitudeCategory;
    difficulty: AptitudeDifficulty;
    topic: string;
    count: number;
  }) {
    return request<{
      category: AptitudeCategory;
      difficulty: AptitudeDifficulty;
      topic: string;
      targetRole: string;
      durationSeconds: number;
      questions: AptitudeQuestion[];
    }>('/api/aptitude/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  submitAptitudeTest(payload: {
    category: AptitudeCategory;
    difficulty: AptitudeDifficulty;
    topic: string;
    durationSeconds: number;
    timeSpentSeconds: number;
    questions: AptitudeQuestion[];
    answers: Record<string, number>;
  }) {
    return request<{ test: AptitudeTestRecord }>('/api/aptitude/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAptitudeHistory() {
    return request<{ tests: AptitudeTestRecord[] }>('/api/aptitude/history');
  },

  getGDTopics() {
    return request<{ topics: GDTopic[] }>('/api/gd/topics');
  },

  generateGDTopics() {
    return request<{ topics: GDTopic[] }>('/api/gd/topics/generate', { method: 'POST' });
  },

  getGDRooms() {
    return request<{ rooms: GDSessionRecord[] }>('/api/gd/rooms');
  },

  createGDRoom(payload: {
    title: string;
    topicTitle: string;
    topicDescription: string;
    preparationPoints: string[];
    durationMinutes: number;
    maxParticipants: number;
  }) {
    return request<{ room: GDSessionRecord }>('/api/gd/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  joinGDRoom(roomId: string) {
    return request<{ room: GDSessionRecord }>(`/api/gd/rooms/${roomId}/join`, { method: 'POST' });
  },

  endGDRoom(roomId: string, contributions: string[]) {
    return request<{
      room: GDSessionRecord;
      myEvaluation: GDParticipantRecord | null;
      participants: GDParticipantRecord[];
    }>(`/api/gd/rooms/${roomId}/end`, {
      method: 'POST',
      body: JSON.stringify({ contributions }),
    });
  },

  getGDHistory() {
    return request<{ history: Array<{ participant: GDParticipantRecord; session: GDSessionRecord | null }> }>(
      '/api/gd/history',
    );
  },

  getGDSession(sessionId: string) {
    return request<{
      session: GDSessionRecord;
      participants: GDParticipantRecord[];
      myParticipant: GDParticipantRecord | null;
    }>(`/api/gd/${sessionId}`);
  },

  startMockInterview(payload: { category: InterviewCategory; count: number; resumeBased: boolean }) {
    return request<{ interview: InterviewRecord }>('/api/interview/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  saveInterviewAnswer(interviewId: string, questionId: string, answer: string, timeSpentSeconds: number) {
    return request<{ interview: InterviewRecord }>(`/api/interview/${interviewId}/answer`, {
      method: 'POST',
      body: JSON.stringify({ questionId, answer, timeSpentSeconds }),
    });
  },

  completeMockInterview(interviewId: string, answers: Record<string, string>, durationSeconds: number) {
    return request<{ interview: InterviewRecord; evaluation: InterviewEvaluationRecord }>(
      `/api/interview/${interviewId}/complete`,
      {
        method: 'POST',
        body: JSON.stringify({ answers, durationSeconds }),
      },
    );
  },

  getInterviewHistory() {
    return request<{ interviews: InterviewRecord[]; evaluations: InterviewEvaluationRecord[] }>(
      '/api/interview/history',
    );
  },

  getAnalyticsOverview() {
    return request<{
      metrics: AggregatedMetrics;
      latestReport: PerformanceReportRecord | null;
      latestEvaluation: InterviewEvaluationRecord | null;
    }>('/api/analytics/overview');
  },

  generateAnalyticsInsights() {
    return request<{ report: PerformanceReportRecord }>('/api/analytics/insights', {
      method: 'POST',
    });
  },

  getHistory() {
    return request<{ items: HistoryItem[] }>('/api/history');
  },
};
