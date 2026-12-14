import bcrypt from 'bcryptjs';
import fs from 'fs';
import mongoose from 'mongoose';
import path from 'path';
import {
  AptitudeTestModel,
  GDParticipantModel,
  GDSessionModel,
  InterviewEvaluationModel,
  InterviewModel,
  PerformanceReportModel,
  ResumeAnalysisModel,
  UserModel,
} from '../models/mongooseModels.ts';
import type {
  AptitudeTestRecord,
  GDParticipantRecord,
  GDSessionRecord,
  GDTopic,
  InterviewEvaluationRecord,
  InterviewRecord,
  NotificationRecord,
  PerformanceReportRecord,
  ResumeAnalysisRecord,
  SafeUser,
  UserRecord,
} from '../types.ts';

interface LocalDatabaseSchema {
  users: UserRecord[];
  resumes: ResumeAnalysisRecord[];
  aptitudeTests: AptitudeTestRecord[];
  gdTopics: GDTopic[];
  gdSessions: GDSessionRecord[];
  gdParticipants: GDParticipantRecord[];
  interviews: InterviewRecord[];
  evaluations: InterviewEvaluationRecord[];
  performanceReports: PerformanceReportRecord[];
  notifications: NotificationRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'interviewpro.json');

let usingMongo = false;
let initialized = false;

function buildSeedData(): LocalDatabaseSchema {
  const demoUserId = 'usr_demo_alex';
  const passwordHash = bcrypt.hashSync('Placement@2026', 10);
  const now = Date.now();
  const daysAgo = (d: number) => new Date(now - d * 86400000).toISOString();

  return {
    users: [
      {
        id: demoUserId,
        name: 'Alex Morgan',
        email: 'alex.morgan@interviewpro.edu',
        passwordHash,
        college: 'National Institute of Technology',
        graduationYear: '2027',
        targetRole: 'Full Stack Developer',
        createdAt: daysAgo(14),
      },
      {
        id: 'usr_peer_priya',
        name: 'Priya Nair',
        email: 'priya.nair@interviewpro.edu',
        passwordHash,
        college: 'National Institute of Technology',
        graduationYear: '2027',
        targetRole: 'Software Engineer',
        createdAt: daysAgo(12),
      },
    ],
    resumes: [
      {
        id: 'res_seed_01',
        userId: demoUserId,
        fileName: 'Alex_Morgan_FullStack_Resume.pdf',
        targetRole: 'Full Stack Developer',
        extractedText:
          'Alex Morgan — B.Tech Computer Science (CGPA 8.7). Skills: TypeScript, React, Node.js, Express, MongoDB, PostgreSQL, Tailwind CSS, REST APIs, Git. Experience: Software Engineering Intern at FinStack Labs (built real-time dashboard widgets and automated unit tests). Projects: Distributed Task Queue, Campus Placement Portal.',
        technicalSkills: ['TypeScript', 'React', 'Node.js', 'Express', 'MongoDB', 'PostgreSQL', 'Tailwind CSS', 'REST APIs'],
        softSkills: ['Team Collaboration', 'Technical Documentation', 'Agile Communication'],
        educationSummary: 'B.Tech in Computer Science & Engineering, CGPA 8.7/10 (2023–2027).',
        experienceSummary: '1 Software Engineering Internship (FinStack Labs) + 2 full-stack academic projects.',
        missingSkills: ['Docker & Containerization', 'CI/CD Pipelines', 'Redis Caching', 'System Design Patterns'],
        compatibilityScore: 84,
        strengths: [
          'Strong modern MERN/TypeScript stack alignment for Full Stack Developer placements.',
          'Quantifiable internship delivery with automated test coverage.',
        ],
        weaknesses: [
          'Lacks cloud deployment and containerization keywords (Docker/Kubernetes/AWS).',
          'Project bullet points could highlight latency or scale metrics.',
        ],
        suggestions: [
          'Add measurable impact metrics (e.g., reduced API response latency by 35%) to internship bullets.',
          'Include Docker, CI/CD, and caching experience if applied in projects.',
        ],
        createdAt: daysAgo(5),
      },
    ],
    aptitudeTests: [
      {
        id: 'apt_seed_01',
        userId: demoUserId,
        targetRole: 'Full Stack Developer',
        category: 'Quantitative Aptitude',
        difficulty: 'Medium',
        topic: 'Time, Speed & Work',
        durationSeconds: 300,
        timeSpentSeconds: 214,
        scorePercent: 80,
        correctCount: 4,
        totalQuestions: 5,
        weakTopics: ['Permutations & Probability'],
        questions: [
          {
            id: 'q1',
            topic: 'Time & Work',
            question: 'A developer completes an API module in 12 hours and another in 15 hours. Working together, how long will they take?',
            options: ['6 hours 40 minutes', '7 hours 15 minutes', '6 hours 20 minutes', '5 hours 45 minutes'],
            correctIndex: 0,
            selectedIndex: 0,
            explanation: 'Combined rate = 1/12 + 1/15 = 9/60 = 3/20 per hour. Total time = 20/3 = 6 hours 40 minutes.',
          },
          {
            id: 'q2',
            topic: 'Percentages',
            question: 'Server throughput increased from 400 req/s to 520 req/s. What is the percentage increase?',
            options: ['25%', '30%', '20%', '35%'],
            correctIndex: 1,
            selectedIndex: 1,
            explanation: 'Increase = 120. (120 / 400) × 100 = 30%.',
          },
          {
            id: 'q3',
            topic: 'Ratios',
            question: 'If frontend to backend tasks are in ratio 3:5 and there are 40 tasks total, how many are backend tasks?',
            options: ['15', '20', '25', '28'],
            correctIndex: 2,
            selectedIndex: 2,
            explanation: '5 / (3 + 5) × 40 = 25 tasks.',
          },
          {
            id: 'q4',
            topic: 'Speed & Distance',
            question: 'A train travels 240 km in 3 hours and returns in 4 hours. What is the average speed for the round trip?',
            options: ['68.57 km/h', '70.00 km/h', '65.25 km/h', '72.00 km/h'],
            correctIndex: 0,
            selectedIndex: 0,
            explanation: 'Total distance = 480 km, total time = 7 hours. 480 / 7 = 68.57 km/h.',
          },
          {
            id: 'q5',
            topic: 'Permutations & Probability',
            question: 'How many distinct 3-letter access codes can be formed from {A, B, C, D, E} without repetition?',
            options: ['60', '125', '20', '45'],
            correctIndex: 0,
            selectedIndex: 1,
            explanation: '5 × 4 × 3 = 60 distinct permutations without repetition.',
          },
        ],
        createdAt: daysAgo(4),
      },
      {
        id: 'apt_seed_02',
        userId: demoUserId,
        targetRole: 'Full Stack Developer',
        category: 'Logical Reasoning',
        difficulty: 'Medium',
        topic: 'Deductive Logic & Sequences',
        durationSeconds: 300,
        timeSpentSeconds: 198,
        scorePercent: 80,
        correctCount: 4,
        totalQuestions: 5,
        weakTopics: ['Syllogisms'],
        questions: [
          {
            id: 'lq1',
            topic: 'Number Series',
            question: 'Find the next number in the sequence: 3, 7, 15, 31, 63, ?',
            options: ['125', '127', '126', '129'],
            correctIndex: 1,
            selectedIndex: 1,
            explanation: 'Each term follows 2n + 1: 63 × 2 + 1 = 127.',
          },
        ],
        createdAt: daysAgo(3),
      },
    ],
    gdTopics: [
      {
        id: 'gdt_01',
        title: 'AI Code Assistants in Campus Engineering Hiring: Asset or Crutch?',
        description:
          'Discuss how engineering teams and campus recruiters should evaluate foundational problem-solving when candidates routinely use generative coding assistants.',
        preparationPoints: [
          'Distinguish syntax acceleration from architectural debugging and algorithmic reasoning.',
          'Consider how technical interviews can test code review, system tradeoffs, and live debugging.',
          'Address productivity gains vs over-reliance risks for entry-level Full Stack Developers.',
        ],
        targetRole: 'Full Stack Developer',
      },
      {
        id: 'gdt_02',
        title: 'Monolith-First vs Microservices for Fast-Growing Startups',
        description:
          'Debate engineering velocity, operational complexity, and team topology tradeoffs when launching early-stage products.',
        preparationPoints: [
          'Compare deployment overhead, latency, and debugging complexity.',
          'Discuss modular monoliths as a pragmatic stepping stone.',
          'Connect architecture decisions to team size and release cadence.',
        ],
        targetRole: 'Full Stack Developer',
      },
      {
        id: 'gdt_03',
        title: 'Remote-First Engineering Onboarding vs In-Person Mentorship',
        description:
          'Evaluate how early-career engineers build domain mastery, communication habits, and team trust across hybrid and remote environments.',
        preparationPoints: [
          'Compare structured documentation and async pairing vs spontaneous whiteboard sessions.',
          'Highlight proactive communication practices for junior developers.',
        ],
        targetRole: 'Software Engineer',
      },
    ],
    gdSessions: [
      {
        id: 'gds_seed_01',
        roomCode: 'GD-4821',
        title: 'Campus Placement Prep Room #1',
        topicTitle: 'AI Code Assistants in Campus Engineering Hiring: Asset or Crutch?',
        topicDescription:
          'Discuss how engineering teams and campus recruiters should evaluate foundational problem-solving when candidates routinely use generative coding assistants.',
        preparationPoints: [
          'Distinguish syntax acceleration from architectural debugging.',
          'Evaluate code review and system tradeoffs in interviews.',
        ],
        targetRole: 'Full Stack Developer',
        hostUserId: demoUserId,
        hostName: 'Alex Morgan',
        status: 'completed',
        durationMinutes: 15,
        maxParticipants: 6,
        participantIds: [demoUserId, 'usr_peer_priya'],
        chatMessages: [
          {
            id: 'msg_1',
            userId: demoUserId,
            userName: 'Alex Morgan',
            text: 'I believe AI assistants accelerate boilerplate work, but strong fundamentals remain critical for debugging production bottlenecks.',
            timestamp: daysAgo(2),
          },
          {
            id: 'msg_2',
            userId: 'usr_peer_priya',
            userName: 'Priya Nair',
            text: 'Agreed—especially during code reviews where you have to verify edge cases and security boundaries.',
            timestamp: daysAgo(2),
          },
        ],
        createdAt: daysAgo(2),
        endedAt: daysAgo(2),
      },
      {
        id: 'gds_live_lobby',
        roomCode: 'GD-9042',
        title: 'System Architecture Peer Room',
        topicTitle: 'Monolith-First vs Microservices for Fast-Growing Startups',
        topicDescription:
          'Debate engineering velocity, operational complexity, and team topology tradeoffs when launching early-stage products.',
        preparationPoints: [
          'Compare deployment overhead, latency, and debugging complexity.',
          'Discuss modular monoliths as a pragmatic stepping stone.',
        ],
        targetRole: 'Full Stack Developer',
        hostUserId: 'usr_peer_priya',
        hostName: 'Priya Nair',
        status: 'active',
        durationMinutes: 15,
        maxParticipants: 6,
        participantIds: ['usr_peer_priya'],
        chatMessages: [
          {
            id: 'msg_lobby_1',
            userId: 'usr_peer_priya',
            userName: 'Priya Nair',
            text: 'Room is open! Join with audio/video or chat to start discussing monolith vs microservices tradeoffs.',
            timestamp: daysAgo(0),
          },
        ],
        createdAt: daysAgo(0),
      },
    ],
    gdParticipants: [
      {
        id: 'gdp_seed_01',
        sessionId: 'gds_seed_01',
        userId: demoUserId,
        userName: 'Alex Morgan',
        joinedAt: daysAgo(2),
        leftAt: daysAgo(2),
        contributions: [
          'Framed the discussion around debugging fundamentals vs boilerplate automation.',
          'Built on Priya’s point about security edge cases during peer code reviews.',
        ],
        evaluation: {
          communicationSkills: 84,
          confidence: 82,
          clarityOfThoughts: 86,
          relevanceToTopic: 88,
          participation: 80,
          listeningSkills: 85,
          collaboration: 87,
          leadershipQualities: 81,
          overallScore: 84,
          strengths: [
            'Opened with a balanced, structured thesis instead of taking an extreme stance.',
            'Actively acknowledged peer contributions before expanding the point.',
          ],
          weaknesses: [
            'Could cite a concrete real-world metric or testing example to anchor arguments.',
          ],
          improvementSuggestions: [
            'Use brief 20-second examples from past projects to make points memorable.',
            'Summarize team consensus in the final minute to demonstrate leadership.',
          ],
        },
      },
    ],
    interviews: [
      {
        id: 'int_seed_01',
        userId: demoUserId,
        category: 'Technical Interview',
        targetRole: 'Full Stack Developer',
        resumeBased: true,
        status: 'completed',
        durationSeconds: 420,
        overallScore: 82,
        evaluationId: 'eval_seed_01',
        questions: [
          {
            id: 'iq_1',
            question:
              'In your FinStack Labs internship, how did you design REST API endpoints to handle concurrent dashboard updates without race conditions?',
            focusArea: 'Concurrency & API Design',
            expectedKeyPoints: ['Idempotency', 'Database transactions or optimistic locking', 'Rate limiting'],
            userAnswer:
              'We used optimistic concurrency versioning on updated records and debounced client polling while validating payloads with middleware.',
            timeSpentSeconds: 185,
          },
          {
            id: 'iq_2',
            question:
              'How would you optimize a React dashboard rendering hundreds of live analytics rows that starts dropping frames?',
            focusArea: 'Frontend Performance',
            expectedKeyPoints: ['Memoization', 'List virtualization', 'Derived state minimization'],
            userAnswer:
              'I would profile with React DevTools, virtualize long lists, memoize expensive chart datasets, and move heavy filtering to memoized selectors.',
            timeSpentSeconds: 155,
          },
        ],
        createdAt: daysAgo(1),
        completedAt: daysAgo(1),
      },
    ],
    evaluations: [
      {
        id: 'eval_seed_01',
        interviewId: 'int_seed_01',
        userId: demoUserId,
        category: 'Technical Interview',
        targetRole: 'Full Stack Developer',
        overallScore: 82,
        skillBreakdown: {
          technicalSkills: 85,
          communicationSkills: 81,
          confidence: 80,
          clarity: 84,
          presentationAndDelivery: 79,
        },
        questionFeedback: [
          {
            questionId: 'iq_1',
            question:
              'In your FinStack Labs internship, how did you design REST API endpoints to handle concurrent dashboard updates without race conditions?',
            userAnswer:
              'We used optimistic concurrency versioning on updated records and debounced client polling while validating payloads with middleware.',
            score: 83,
            relevance: 86,
            problemSolving: 82,
            feedback:
              'Accurate identification of optimistic concurrency control and validation middleware. Adding details on HTTP 409 conflict recovery would make it standout.',
            suggestedBetterAnswer:
              'We implemented optimistic locking via a version field in MongoDB/PostgreSQL, returning HTTP 409 Conflict when stale writes occurred so the client reconciled state cleanly, paired with Zod schema validation.',
          },
          {
            questionId: 'iq_2',
            question:
              'How would you optimize a React dashboard rendering hundreds of live analytics rows that starts dropping frames?',
            userAnswer:
              'I would profile with React DevTools, virtualize long lists, memoize expensive chart datasets, and move heavy filtering to memoized selectors.',
            score: 81,
            relevance: 84,
            problemSolving: 80,
            feedback:
              'Solid workflow starting with profiling before optimizing. Mentioning web workers or server-side pagination for very large datasets adds architectural depth.',
            suggestedBetterAnswer:
              'First I profile flamegraphs in React DevTools to isolate re-render cascades, apply windowing/virtualization for large tables, stabilize callbacks and Chart.js datasets with useMemo, and paginate or offload heavy transforms to the backend.',
          },
        ],
        strengths: [
          'Practical production awareness (profiling first, optimistic locking).',
          'Concise and well-structured technical terminology.',
        ],
        weaknesses: [
          'Error-recovery edge cases (HTTP status codes, retry backoff) were omitted.',
          'Could pace delivery with clearer opening summaries before diving into implementation.',
        ],
        recommendations: [
          'Practice framing technical answers with Context → Architecture Choice → Tradeoff.',
          'Prepare one concrete failure-handling story from your internship for system-design follow-ups.',
        ],
        createdAt: daysAgo(1),
      },
    ],
    performanceReports: [
      {
        id: 'rep_seed_01',
        userId: demoUserId,
        targetRole: 'Full Stack Developer',
        overallPreparationScore: 83,
        strengthInsight:
          'Your strongest alignment is in core Full Stack implementation (85% Technical Skills) and structured GD reasoning (84% GD Score).',
        improvementInsight:
          'Aptitude probability questions and system-design edge-case depth (containerization & caching) present the fastest score uplift.',
        actionableRecommendations: [
          'Complete a Hard-level Quantitative Aptitude sprint focused on Permutations & Probability.',
          'Run a Behavioral Mock Interview using the STAR framework to elevate Presentation & Delivery above 85%.',
        ],
        createdAt: daysAgo(1),
      },
    ],
    notifications: [
      {
        id: 'notif_01',
        userId: demoUserId,
        title: 'Technical Interview Evaluated',
        message: 'Your Full Stack Technical Mock Interview scored 82%. Review suggested better answers in Interview History.',
        module: 'interview',
        read: false,
        createdAt: daysAgo(1),
      },
      {
        id: 'notif_02',
        userId: demoUserId,
        title: 'Active GD Peer Room Available',
        message: 'Priya Nair opened room GD-9042 on Monolith-First vs Microservices.',
        module: 'gd',
        read: false,
        createdAt: daysAgo(0),
      },
    ],
  };
}

let memoryDb: LocalDatabaseSchema | null = null;

function readLocalDb(): LocalDatabaseSchema {
  if (memoryDb) return memoryDb;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seed = buildSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    memoryDb = seed;
    return memoryDb;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    memoryDb = JSON.parse(raw) as LocalDatabaseSchema;
    return memoryDb;
  } catch {
    const seed = buildSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    memoryDb = seed;
    return memoryDb;
  }
}

function writeLocalDb(db: LocalDatabaseSchema): void {
  memoryDb = db;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

export async function initDatabase(): Promise<{ mode: 'mongodb' | 'local' }> {
  if (initialized) {
    return { mode: usingMongo ? 'mongodb' : 'local' };
  }
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri);
      usingMongo = true;
      initialized = true;
      console.log('[DB] Connected to MongoDB via Mongoose');
      return { mode: 'mongodb' };
    } catch (err) {
      console.warn('[DB] MongoDB connection failed, falling back to local persistent store:', err);
    }
  }
  readLocalDb();
  usingMongo = false;
  initialized = true;
  console.log('[DB] Initialized persistent local store (.data/interviewpro.json)');
  return { mode: 'local' };
}

export function sanitizeUser(user: UserRecord): SafeUser {
  const { passwordHash: _pw, ...safe } = user;
  return safe;
}

export const db = {
  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const norm = email.trim().toLowerCase();
    if (usingMongo) {
      const doc = await UserModel.findOne({ email: norm }).lean();
      return doc ? (doc as unknown as UserRecord) : null;
    }
    const store = readLocalDb();
    return store.users.find((u) => u.email.toLowerCase() === norm) ?? null;
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    if (usingMongo) {
      const doc = await UserModel.findOne({ id }).lean();
      return doc ? (doc as unknown as UserRecord) : null;
    }
    const store = readLocalDb();
    return store.users.find((u) => u.id === id) ?? null;
  },

  async createUser(user: UserRecord): Promise<UserRecord> {
    const normalized: UserRecord = { ...user, email: user.email.trim().toLowerCase() };
    if (usingMongo) {
      await UserModel.create(normalized);
      return normalized;
    }
    const store = readLocalDb();
    store.users.push(normalized);
    writeLocalDb(store);
    return normalized;
  },

  async updateUserRole(userId: string, targetRole: UserRecord['targetRole'], customRole?: string): Promise<UserRecord | null> {
    if (usingMongo) {
      const updated = await UserModel.findOneAndUpdate(
        { id: userId },
        { $set: { targetRole, customRole: customRole || '' } },
        { new: true },
      ).lean();
      return updated ? (updated as unknown as UserRecord) : null;
    }
    const store = readLocalDb();
    const user = store.users.find((u) => u.id === userId);
    if (!user) return null;
    user.targetRole = targetRole;
    user.customRole = customRole || undefined;
    writeLocalDb(store);
    return user;
  },

  async createResumeAnalysis(record: ResumeAnalysisRecord): Promise<ResumeAnalysisRecord> {
    if (usingMongo) {
      await ResumeAnalysisModel.create(record);
      return record;
    }
    const store = readLocalDb();
    store.resumes.unshift(record);
    writeLocalDb(store);
    return record;
  },

  async getResumesByUser(userId: string): Promise<ResumeAnalysisRecord[]> {
    if (usingMongo) {
      return (await ResumeAnalysisModel.find({ userId }).sort({ createdAt: -1 }).lean()) as unknown as ResumeAnalysisRecord[];
    }
    const store = readLocalDb();
    return store.resumes
      .filter((r) => r.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async getResumeById(id: string): Promise<ResumeAnalysisRecord | null> {
    if (usingMongo) {
      return (await ResumeAnalysisModel.findOne({ id }).lean()) as unknown as ResumeAnalysisRecord | null;
    }
    return readLocalDb().resumes.find((r) => r.id === id) ?? null;
  },

  async createAptitudeTest(record: AptitudeTestRecord): Promise<AptitudeTestRecord> {
    if (usingMongo) {
      await AptitudeTestModel.create(record);
      return record;
    }
    const store = readLocalDb();
    store.aptitudeTests.unshift(record);
    writeLocalDb(store);
    return record;
  },

  async getAptitudeTestsByUser(userId: string): Promise<AptitudeTestRecord[]> {
    if (usingMongo) {
      return (await AptitudeTestModel.find({ userId }).sort({ createdAt: -1 }).lean()) as unknown as AptitudeTestRecord[];
    }
    return readLocalDb().aptitudeTests
      .filter((t) => t.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async getAptitudeTestById(id: string): Promise<AptitudeTestRecord | null> {
    if (usingMongo) {
      return (await AptitudeTestModel.findOne({ id }).lean()) as unknown as AptitudeTestRecord | null;
    }
    return readLocalDb().aptitudeTests.find((t) => t.id === id) ?? null;
  },

  async getGDTopics(targetRole?: string): Promise<GDTopic[]> {
    const store = readLocalDb();
    if (!targetRole) return store.gdTopics;
    const roleMatches = store.gdTopics.filter((t) => t.targetRole.toLowerCase() === targetRole.toLowerCase());
    return roleMatches.length > 0 ? roleMatches : store.gdTopics;
  },

  async saveGDTopics(topics: GDTopic[]): Promise<GDTopic[]> {
    const store = readLocalDb();
    store.gdTopics = [...topics, ...store.gdTopics.filter((old) => !topics.some((t) => t.id === old.id))].slice(0, 24);
    writeLocalDb(store);
    return topics;
  },

  async listGDSessions(): Promise<GDSessionRecord[]> {
    if (usingMongo) {
      return (await GDSessionModel.find({}).sort({ createdAt: -1 }).lean()) as unknown as GDSessionRecord[];
    }
    return [...readLocalDb().gdSessions].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async getGDSessionById(id: string): Promise<GDSessionRecord | null> {
    if (usingMongo) {
      return (await GDSessionModel.findOne({ id }).lean()) as unknown as GDSessionRecord | null;
    }
    return readLocalDb().gdSessions.find((s) => s.id === id) ?? null;
  },

  async createGDSession(session: GDSessionRecord): Promise<GDSessionRecord> {
    if (usingMongo) {
      await GDSessionModel.create(session);
      return session;
    }
    const store = readLocalDb();
    store.gdSessions.unshift(session);
    writeLocalDb(store);
    return session;
  },

  async updateGDSession(id: string, patch: Partial<GDSessionRecord>): Promise<GDSessionRecord | null> {
    if (usingMongo) {
      return (await GDSessionModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean()) as unknown as GDSessionRecord | null;
    }
    const store = readLocalDb();
    const idx = store.gdSessions.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    store.gdSessions[idx] = { ...store.gdSessions[idx], ...patch };
    writeLocalDb(store);
    return store.gdSessions[idx];
  },

  async appendGDChatMessage(sessionId: string, msg: GDSessionRecord['chatMessages'][number]): Promise<void> {
    if (usingMongo) {
      await GDSessionModel.updateOne({ id: sessionId }, { $push: { chatMessages: msg } });
      return;
    }
    const store = readLocalDb();
    const sess = store.gdSessions.find((s) => s.id === sessionId);
    if (!sess) return;
    if (!sess.chatMessages.some((m) => m.id === msg.id)) {
      sess.chatMessages.push(msg);
      writeLocalDb(store);
    }
  },

  async upsertGDParticipant(participant: GDParticipantRecord): Promise<GDParticipantRecord> {
    if (usingMongo) {
      await GDParticipantModel.findOneAndUpdate(
        { sessionId: participant.sessionId, userId: participant.userId },
        { $set: participant },
        { upsert: true, new: true },
      );
      return participant;
    }
    const store = readLocalDb();
    const idx = store.gdParticipants.findIndex(
      (p) => p.sessionId === participant.sessionId && p.userId === participant.userId,
    );
    if (idx === -1) {
      store.gdParticipants.unshift(participant);
    } else {
      store.gdParticipants[idx] = { ...store.gdParticipants[idx], ...participant };
    }
    writeLocalDb(store);
    return participant;
  },

  async getGDParticipantsBySession(sessionId: string): Promise<GDParticipantRecord[]> {
    if (usingMongo) {
      return (await GDParticipantModel.find({ sessionId }).lean()) as unknown as GDParticipantRecord[];
    }
    return readLocalDb().gdParticipants.filter((p) => p.sessionId === sessionId);
  },

  async getGDParticipantsByUser(userId: string): Promise<GDParticipantRecord[]> {
    if (usingMongo) {
      return (await GDParticipantModel.find({ userId }).sort({ joinedAt: -1 }).lean()) as unknown as GDParticipantRecord[];
    }
    return readLocalDb().gdParticipants
      .filter((p) => p.userId === userId)
      .sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime());
  },

  async createInterview(record: InterviewRecord): Promise<InterviewRecord> {
    if (usingMongo) {
      await InterviewModel.create(record);
      return record;
    }
    const store = readLocalDb();
    store.interviews.unshift(record);
    writeLocalDb(store);
    return record;
  },

  async getInterviewById(id: string): Promise<InterviewRecord | null> {
    if (usingMongo) {
      return (await InterviewModel.findOne({ id }).lean()) as unknown as InterviewRecord | null;
    }
    return readLocalDb().interviews.find((i) => i.id === id) ?? null;
  },

  async updateInterview(id: string, patch: Partial<InterviewRecord>): Promise<InterviewRecord | null> {
    if (usingMongo) {
      return (await InterviewModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean()) as unknown as InterviewRecord | null;
    }
    const store = readLocalDb();
    const idx = store.interviews.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    store.interviews[idx] = { ...store.interviews[idx], ...patch };
    writeLocalDb(store);
    return store.interviews[idx];
  },

  async getInterviewsByUser(userId: string): Promise<InterviewRecord[]> {
    if (usingMongo) {
      return (await InterviewModel.find({ userId }).sort({ createdAt: -1 }).lean()) as unknown as InterviewRecord[];
    }
    return readLocalDb().interviews
      .filter((i) => i.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async createEvaluation(record: InterviewEvaluationRecord): Promise<InterviewEvaluationRecord> {
    if (usingMongo) {
      await InterviewEvaluationModel.create(record);
      return record;
    }
    const store = readLocalDb();
    store.evaluations.unshift(record);
    writeLocalDb(store);
    return record;
  },

  async getEvaluationsByUser(userId: string): Promise<InterviewEvaluationRecord[]> {
    if (usingMongo) {
      return (await InterviewEvaluationModel.find({ userId }).sort({ createdAt: -1 }).lean()) as unknown as InterviewEvaluationRecord[];
    }
    return readLocalDb().evaluations
      .filter((e) => e.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async getEvaluationByInterviewId(interviewId: string): Promise<InterviewEvaluationRecord | null> {
    if (usingMongo) {
      return (await InterviewEvaluationModel.findOne({ interviewId }).lean()) as unknown as InterviewEvaluationRecord | null;
    }
    return readLocalDb().evaluations.find((e) => e.interviewId === interviewId) ?? null;
  },

  async savePerformanceReport(report: PerformanceReportRecord): Promise<PerformanceReportRecord> {
    if (usingMongo) {
      await PerformanceReportModel.create(report);
      return report;
    }
    const store = readLocalDb();
    store.performanceReports.unshift(report);
    writeLocalDb(store);
    return report;
  },

  async getLatestPerformanceReport(userId: string): Promise<PerformanceReportRecord | null> {
    if (usingMongo) {
      return (await PerformanceReportModel.findOne({ userId }).sort({ createdAt: -1 }).lean()) as unknown as PerformanceReportRecord | null;
    }
    return (
      readLocalDb().performanceReports
        .filter((r) => r.userId === userId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] ?? null
    );
  },

  async getNotifications(userId: string): Promise<NotificationRecord[]> {
    return readLocalDb().notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 15);
  },

  async addNotification(notif: NotificationRecord): Promise<void> {
    const store = readLocalDb();
    store.notifications.unshift(notif);
    store.notifications = store.notifications.slice(0, 200);
    writeLocalDb(store);
  },

  async markNotificationsRead(userId: string): Promise<void> {
    const store = readLocalDb();
    store.notifications.forEach((n) => {
      if (n.userId === userId) n.read = true;
    });
    writeLocalDb(store);
  },
};
