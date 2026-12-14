export type JobRole =
  | 'Python Developer'
  | 'Java Developer'
  | 'Data Analyst'
  | 'Web Developer'
  | 'Full Stack Developer'
  | 'Software Engineer'
  | 'Other';

export type NavRoute =
  | 'dashboard'
  | 'job-role'
  | 'resume'
  | 'aptitude'
  | 'gd'
  | 'interview'
  | 'analytics'
  | 'history';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  college?: string;
  graduationYear?: string;
  targetRole: JobRole;
  customRole?: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface ResumeAnalysisRecord {
  id: string;
  userId: string;
  fileName: string;
  targetRole: string;
  extractedText: string;
  technicalSkills: string[];
  softSkills: string[];
  educationSummary: string;
  experienceSummary: string;
  missingSkills: string[];
  compatibilityScore: number;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  createdAt: string;
}

export type AptitudeCategory = 'Quantitative Aptitude' | 'Logical Reasoning' | 'Verbal Ability';
export type AptitudeDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface AptitudeQuestion {
  id: string;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  selectedIndex?: number;
}

export interface AptitudeTestRecord {
  id: string;
  userId: string;
  targetRole: string;
  category: AptitudeCategory;
  difficulty: AptitudeDifficulty;
  topic: string;
  durationSeconds: number;
  timeSpentSeconds: number;
  questions: AptitudeQuestion[];
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  weakTopics: string[];
  createdAt: string;
}

export interface GDTopic {
  id: string;
  title: string;
  description: string;
  preparationPoints: string[];
  targetRole: string;
}

export interface GDChatMessage {
  id: string;
  userId: string;
  userName: string;
  text: string;
  timestamp: string;
}

export interface GDParticipantEvaluation {
  communicationSkills: number;
  confidence: number;
  clarityOfThoughts: number;
  relevanceToTopic: number;
  participation: number;
  listeningSkills: number;
  collaboration: number;
  leadershipQualities: number;
  overallScore: number;
  strengths: string[];
  weaknesses: string[];
  improvementSuggestions: string[];
}

export interface GDParticipantRecord {
  id: string;
  sessionId: string;
  userId: string;
  userName: string;
  joinedAt: string;
  leftAt?: string;
  contributions: string[];
  evaluation?: GDParticipantEvaluation;
}

export interface GDSessionRecord {
  id: string;
  roomCode: string;
  title: string;
  topicTitle: string;
  topicDescription: string;
  preparationPoints: string[];
  targetRole: string;
  hostUserId: string;
  hostName: string;
  status: 'waiting' | 'active' | 'completed';
  durationMinutes: number;
  maxParticipants: number;
  participantIds: string[];
  chatMessages: GDChatMessage[];
  createdAt: string;
  endedAt?: string;
}

export type InterviewCategory = 'HR Interview' | 'Technical Interview' | 'Behavioral Interview';

export interface InterviewQuestionItem {
  id: string;
  question: string;
  focusArea: string;
  expectedKeyPoints: string[];
  userAnswer?: string;
  timeSpentSeconds?: number;
}

export interface InterviewQuestionFeedback {
  questionId: string;
  question: string;
  userAnswer: string;
  score: number;
  relevance: number;
  problemSolving: number;
  feedback: string;
  suggestedBetterAnswer: string;
}

export interface SkillBreakdownScores {
  technicalSkills: number;
  communicationSkills: number;
  confidence: number;
  clarity: number;
  presentationAndDelivery: number;
}

export interface InterviewEvaluationRecord {
  id: string;
  interviewId: string;
  userId: string;
  category: InterviewCategory;
  targetRole: string;
  overallScore: number;
  skillBreakdown: SkillBreakdownScores;
  questionFeedback: InterviewQuestionFeedback[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  createdAt: string;
}

export interface InterviewRecord {
  id: string;
  userId: string;
  category: InterviewCategory;
  targetRole: string;
  resumeBased: boolean;
  status: 'in_progress' | 'completed';
  durationSeconds: number;
  questions: InterviewQuestionItem[];
  overallScore?: number;
  evaluationId?: string;
  createdAt: string;
  completedAt?: string;
}

export interface PerformanceReportRecord {
  id: string;
  userId: string;
  targetRole: string;
  overallPreparationScore: number;
  strengthInsight: string;
  improvementInsight: string;
  actionableRecommendations: string[];
  createdAt: string;
}

export interface AggregatedMetrics {
  totalInterviews: number;
  averageInterviewScore: number;
  aptitudeScore: number;
  gdScore: number;
  resumeScore: number;
  overallPreparationProgress: number;
  skillBreakdown: SkillBreakdownScores;
  aptitudeByCategory: Record<string, { attempts: number; averageScore: number; weakTopics: string[] }>;
  progressTimeline: Array<{ label: string; score: number; module: string; date: string }>;
  recentActivities: Array<{
    id: string;
    date: string;
    module: string;
    title: string;
    score: number;
    status: string;
  }>;
}

export interface DashboardPayload {
  metrics: AggregatedMetrics;
  latestEvaluation: InterviewEvaluationRecord | null;
  latestResume: ResumeAnalysisRecord | null;
  latestReport: PerformanceReportRecord | null;
  recommendations: Array<{ title: string; reason: string; route: NavRoute }>;
}

export interface HistoryItem {
  id: string;
  module: 'resume' | 'aptitude' | 'gd' | 'interview';
  category: string;
  title: string;
  subtitle: string;
  date: string;
  score: number;
  status: string;
  detail: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  module: 'resume' | 'aptitude' | 'gd' | 'interview' | 'system';
  read: boolean;
  createdAt: string;
}
