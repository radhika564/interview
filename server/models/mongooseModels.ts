import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true },
    college: { type: String },
    graduationYear: { type: String },
    targetRole: { type: String, default: 'Full Stack Developer' },
    customRole: { type: String },
    avatarUrl: { type: String },
    createdAt: { type: String, required: true },
  },
  { timestamps: false },
);

const ResumeAnalysisSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    fileName: { type: String, required: true },
    targetRole: { type: String, required: true },
    extractedText: { type: String, required: true },
    technicalSkills: [{ type: String }],
    softSkills: [{ type: String }],
    educationSummary: { type: String },
    experienceSummary: { type: String },
    missingSkills: [{ type: String }],
    compatibilityScore: { type: Number, required: true },
    strengths: [{ type: String }],
    weaknesses: [{ type: String }],
    suggestions: [{ type: String }],
    createdAt: { type: String, required: true },
  },
  { timestamps: false },
);

const AptitudeTestSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    targetRole: { type: String, required: true },
    category: { type: String, required: true },
    difficulty: { type: String, required: true },
    topic: { type: String, required: true },
    durationSeconds: { type: Number, required: true },
    timeSpentSeconds: { type: Number, required: true },
    questions: { type: Schema.Types.Mixed, required: true },
    scorePercent: { type: Number, required: true },
    correctCount: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    weakTopics: [{ type: String }],
    createdAt: { type: String, required: true },
  },
  { timestamps: false },
);

const GDSessionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    roomCode: { type: String, required: true, index: true },
    title: { type: String, required: true },
    topicTitle: { type: String, required: true },
    topicDescription: { type: String, required: true },
    preparationPoints: [{ type: String }],
    targetRole: { type: String, required: true },
    hostUserId: { type: String, required: true },
    hostName: { type: String, required: true },
    status: { type: String, enum: ['waiting', 'active', 'completed'], default: 'active' },
    durationMinutes: { type: Number, default: 15 },
    maxParticipants: { type: Number, default: 8 },
    participantIds: [{ type: String }],
    chatMessages: { type: Schema.Types.Mixed, default: [] },
    createdAt: { type: String, required: true },
    endedAt: { type: String },
  },
  { timestamps: false },
);

const GDParticipantSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    sessionId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    joinedAt: { type: String, required: true },
    leftAt: { type: String },
    contributions: [{ type: String }],
    evaluation: { type: Schema.Types.Mixed },
  },
  { timestamps: false },
);

const InterviewSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    category: { type: String, required: true },
    targetRole: { type: String, required: true },
    resumeBased: { type: Boolean, default: false },
    status: { type: String, enum: ['in_progress', 'completed'], default: 'in_progress' },
    durationSeconds: { type: Number, default: 0 },
    questions: { type: Schema.Types.Mixed, required: true },
    overallScore: { type: Number },
    evaluationId: { type: String },
    createdAt: { type: String, required: true },
    completedAt: { type: String },
  },
  { timestamps: false },
);

const InterviewEvaluationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    interviewId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    category: { type: String, required: true },
    targetRole: { type: String, required: true },
    overallScore: { type: Number, required: true },
    skillBreakdown: { type: Schema.Types.Mixed, required: true },
    questionFeedback: { type: Schema.Types.Mixed, required: true },
    strengths: [{ type: String }],
    weaknesses: [{ type: String }],
    recommendations: [{ type: String }],
    createdAt: { type: String, required: true },
  },
  { timestamps: false },
);

const PerformanceReportSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    targetRole: { type: String, required: true },
    overallPreparationScore: { type: Number, required: true },
    strengthInsight: { type: String, required: true },
    improvementInsight: { type: String, required: true },
    actionableRecommendations: [{ type: String }],
    createdAt: { type: String, required: true },
  },
  { timestamps: false },
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const ResumeAnalysisModel =
  mongoose.models.ResumeAnalysis || mongoose.model('ResumeAnalysis', ResumeAnalysisSchema);
export const AptitudeTestModel =
  mongoose.models.AptitudeTest || mongoose.model('AptitudeTest', AptitudeTestSchema);
export const GDSessionModel =
  mongoose.models.GDSession || mongoose.model('GDSession', GDSessionSchema);
export const GDParticipantModel =
  mongoose.models.GDParticipant || mongoose.model('GDParticipant', GDParticipantSchema);
export const InterviewModel =
  mongoose.models.Interview || mongoose.model('Interview', InterviewSchema);
export const InterviewEvaluationModel =
  mongoose.models.InterviewEvaluation ||
  mongoose.model('InterviewEvaluation', InterviewEvaluationSchema);
export const PerformanceReportModel =
  mongoose.models.PerformanceReport ||
  mongoose.model('PerformanceReport', PerformanceReportSchema);
