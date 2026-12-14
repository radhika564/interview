import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AptitudeCategory,
  AptitudeDifficulty,
  AptitudeQuestion,
  GDParticipantEvaluation,
  GDTopic,
  InterviewCategory,
  InterviewQuestionFeedback,
  InterviewQuestionItem,
  SkillBreakdownScores,
} from '../types.ts';
import { clampScore } from '../utils/scoring.ts';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('400') || msg.includes('403') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        throw err;
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastError;
}

export async function analyzeResumeWithGemini(resumeText: string, targetRole: string): Promise<{
  technicalSkills: string[];
  softSkills: string[];
  educationSummary: string;
  experienceSummary: string;
  missingSkills: string[];
  compatibilityScore: number;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
}> {
  const ai = getClient();
  const prompt = `Analyze the following candidate resume for the target placement role: "${targetRole}".
Return an accurate, honest, constructive evaluation based strictly on the resume content provided.

Resume Text:
"""
${resumeText.slice(0, 14000)}
"""`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an expert technical campus recruiter and ATS analyst. Provide grounded, specific resume evaluations without generic fluff.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            technicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            softSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            educationSummary: { type: Type.STRING },
            experienceSummary: { type: Type.STRING },
            missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            compatibilityScore: { type: Type.NUMBER },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'technicalSkills',
            'softSkills',
            'educationSummary',
            'experienceSummary',
            'missingSkills',
            'compatibilityScore',
            'strengths',
            'weaknesses',
            'suggestions',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      technicalSkills: parsed.technicalSkills ?? [],
      softSkills: parsed.softSkills ?? [],
      educationSummary: parsed.educationSummary ?? 'Not specified in resume.',
      experienceSummary: parsed.experienceSummary ?? 'No formal experience listed.',
      missingSkills: parsed.missingSkills ?? [],
      compatibilityScore: clampScore(Number(parsed.compatibilityScore ?? 0)),
      strengths: parsed.strengths ?? [],
      weaknesses: parsed.weaknesses ?? [],
      suggestions: parsed.suggestions ?? [],
    };
  });
}

export async function generateAptitudeQuestionsWithGemini(params: {
  category: AptitudeCategory;
  difficulty: AptitudeDifficulty;
  topic: string;
  targetRole: string;
  count: number;
}): Promise<AptitudeQuestion[]> {
  const ai = getClient();
  const { category, difficulty, topic, targetRole, count } = params;
  const prompt = `Generate ${count} unique campus placement multiple-choice aptitude questions.
Category: ${category}
Difficulty: ${difficulty}
Focus Topic: ${topic}
Target Job Role Context: ${targetRole}

Requirements:
- Each question must have exactly 4 distinct options.
- correctIndex must be an integer 0..3 matching the correct option.
- explanation must show clear step-by-step reasoning.`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an assessment designer for technical campus placement exams. Create mathematically accurate, unambiguous MCQs.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING },
              question: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctIndex: { type: Type.INTEGER },
              explanation: { type: Type.STRING },
            },
            required: ['topic', 'question', 'options', 'correctIndex', 'explanation'],
          },
        },
      },
    });

    const raw = JSON.parse((response.text ?? '[]').trim()) as Array<{
      topic: string;
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }>;

    return raw.slice(0, count).map((item, idx) => ({
      id: `apt_q_${Date.now()}_${idx}`,
      topic: item.topic || topic,
      question: item.question,
      options: (item.options || []).slice(0, 4),
      correctIndex: Math.max(0, Math.min(3, Number(item.correctIndex ?? 0))),
      explanation: item.explanation,
    }));
  });
}

export async function generateGDTopicsWithGemini(targetRole: string): Promise<GDTopic[]> {
  const ai = getClient();
  const prompt = `Generate 4 fresh, thought-provoking Group Discussion (GD) topics tailored for campus placement candidates targeting the "${targetRole}" role.
Include a concise description and 3 actionable preparation talking points per topic.`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: 'You are a campus placement panelist curating realistic group discussion prompts.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              preparationPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['title', 'description', 'preparationPoints'],
          },
        },
      },
    });

    const items = JSON.parse((response.text ?? '[]').trim()) as Array<{
      title: string;
      description: string;
      preparationPoints: string[];
    }>;

    return items.map((item, idx) => ({
      id: `gdt_${Date.now()}_${idx}`,
      title: item.title,
      description: item.description,
      preparationPoints: item.preparationPoints ?? [],
      targetRole,
    }));
  });
}

export async function evaluateGDParticipantWithGemini(params: {
  topicTitle: string;
  topicDescription: string;
  targetRole: string;
  participantName: string;
  contributions: string[];
  participantChatMessages: string[];
  fullRoomChatContext: string[];
}): Promise<GDParticipantEvaluation> {
  const ai = getClient();
  const prompt = `Evaluate a single candidate's performance in a live Collaborative Group Discussion.

Topic: ${params.topicTitle}
Topic Description: ${params.topicDescription}
Target Role: ${params.targetRole}
Candidate Name: ${params.participantName}

Candidate's Direct Contributions / Spoken Notes:
${params.contributions.length > 0 ? params.contributions.map((c, i) => `${i + 1}. ${c}`).join('\n') : '(None logged explicitly)'}

Candidate's Room Chat Messages:
${params.participantChatMessages.length > 0 ? params.participantChatMessages.map((m, i) => `${i + 1}. ${m}`).join('\n') : '(None sent)'}

Surrounding Room Discussion Context:
${params.fullRoomChatContext.slice(-15).join('\n') || '(No additional messages)'}

Score every criterion 0-100 realistically based strictly on the evidence provided. If participation was minimal, reflect that honestly in the participation score and improvement suggestions.`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an objective campus placement GD assessor. Evaluate each participant individually across all 8 criteria.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            communicationSkills: { type: Type.NUMBER },
            confidence: { type: Type.NUMBER },
            clarityOfThoughts: { type: Type.NUMBER },
            relevanceToTopic: { type: Type.NUMBER },
            participation: { type: Type.NUMBER },
            listeningSkills: { type: Type.NUMBER },
            collaboration: { type: Type.NUMBER },
            leadershipQualities: { type: Type.NUMBER },
            overallScore: { type: Type.NUMBER },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvementSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'communicationSkills',
            'confidence',
            'clarityOfThoughts',
            'relevanceToTopic',
            'participation',
            'listeningSkills',
            'collaboration',
            'leadershipQualities',
            'overallScore',
            'strengths',
            'weaknesses',
            'improvementSuggestions',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      communicationSkills: clampScore(Number(parsed.communicationSkills ?? 0)),
      confidence: clampScore(Number(parsed.confidence ?? 0)),
      clarityOfThoughts: clampScore(Number(parsed.clarityOfThoughts ?? 0)),
      relevanceToTopic: clampScore(Number(parsed.relevanceToTopic ?? 0)),
      participation: clampScore(Number(parsed.participation ?? 0)),
      listeningSkills: clampScore(Number(parsed.listeningSkills ?? 0)),
      collaboration: clampScore(Number(parsed.collaboration ?? 0)),
      leadershipQualities: clampScore(Number(parsed.leadershipQualities ?? 0)),
      overallScore: clampScore(Number(parsed.overallScore ?? 0)),
      strengths: parsed.strengths ?? [],
      weaknesses: parsed.weaknesses ?? [],
      improvementSuggestions: parsed.improvementSuggestions ?? [],
    };
  });
}

export async function generateInterviewQuestionsWithGemini(params: {
  category: InterviewCategory;
  targetRole: string;
  resumeSummary?: string;
  count: number;
}): Promise<InterviewQuestionItem[]> {
  const ai = getClient();
  const prompt = `Generate ${params.count} realistic placement interview questions.
Interview Category: ${params.category}
Target Role: ${params.targetRole}
${params.resumeSummary ? `Candidate Resume Context:\n${params.resumeSummary.slice(0, 3000)}` : 'No resume uploaded; focus on core role expectations.'}

Each question must include its focusArea and 3 expectedKeyPoints for consistent rubric evaluation.`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a senior hiring manager conducting a structured placement interview. Tailor questions to the role and resume context.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              focusArea: { type: Type.STRING },
              expectedKeyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['question', 'focusArea', 'expectedKeyPoints'],
          },
        },
      },
    });

    const items = JSON.parse((response.text ?? '[]').trim()) as Array<{
      question: string;
      focusArea: string;
      expectedKeyPoints: string[];
    }>;

    return items.slice(0, params.count).map((q, idx) => ({
      id: `iq_${Date.now()}_${idx}`,
      question: q.question,
      focusArea: q.focusArea,
      expectedKeyPoints: q.expectedKeyPoints ?? [],
    }));
  });
}

export async function evaluateInterviewWithGemini(params: {
  category: InterviewCategory;
  targetRole: string;
  questions: InterviewQuestionItem[];
}): Promise<{
  overallScore: number;
  skillBreakdown: SkillBreakdownScores;
  questionFeedback: InterviewQuestionFeedback[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
}> {
  const ai = getClient();
  const qaBlock = params.questions
    .map(
      (q, i) => `Question ${i + 1} [id=${q.id}] (${q.focusArea}): ${q.question}
Expected Key Points: ${q.expectedKeyPoints.join(', ')}
Candidate Answer: ${q.userAnswer?.trim() || '(No answer submitted)'}`,
    )
    .join('\n\n');

  const prompt = `Evaluate this completed ${params.category} for target role "${params.targetRole}".
Score strictly and consistently based on the candidate's actual answers:
- Technical Knowledge / Domain Depth
- Answer Relevance
- Communication Skills
- Confidence
- Clarity
- Completeness & Problem-Solving Ability

${qaBlock}`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an enterprise interview calibration committee. Never inflate scores for empty or off-topic answers. Provide concrete suggestedBetterAnswer rewrites.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.NUMBER },
            skillBreakdown: {
              type: Type.OBJECT,
              properties: {
                technicalSkills: { type: Type.NUMBER },
                communicationSkills: { type: Type.NUMBER },
                confidence: { type: Type.NUMBER },
                clarity: { type: Type.NUMBER },
                presentationAndDelivery: { type: Type.NUMBER },
              },
              required: [
                'technicalSkills',
                'communicationSkills',
                'confidence',
                'clarity',
                'presentationAndDelivery',
              ],
            },
            questionFeedback: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  questionId: { type: Type.STRING },
                  score: { type: Type.NUMBER },
                  relevance: { type: Type.NUMBER },
                  problemSolving: { type: Type.NUMBER },
                  feedback: { type: Type.STRING },
                  suggestedBetterAnswer: { type: Type.STRING },
                },
                required: [
                  'questionId',
                  'score',
                  'relevance',
                  'problemSolving',
                  'feedback',
                  'suggestedBetterAnswer',
                ],
              },
            },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'overallScore',
            'skillBreakdown',
            'questionFeedback',
            'strengths',
            'weaknesses',
            'recommendations',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const feedbackMap = new Map<string, any>();
    for (const item of parsed.questionFeedback ?? []) {
      feedbackMap.set(item.questionId, item);
    }

    const questionFeedback: InterviewQuestionFeedback[] = params.questions.map((q) => {
      const fb = feedbackMap.get(q.id);
      return {
        questionId: q.id,
        question: q.question,
        userAnswer: q.userAnswer || '(No answer submitted)',
        score: clampScore(Number(fb?.score ?? 0)),
        relevance: clampScore(Number(fb?.relevance ?? 0)),
        problemSolving: clampScore(Number(fb?.problemSolving ?? 0)),
        feedback: fb?.feedback || 'Evaluation completed.',
        suggestedBetterAnswer: fb?.suggestedBetterAnswer || 'Structure your response using clear context, key actions, and measurable outcomes.',
      };
    });

    return {
      overallScore: clampScore(Number(parsed.overallScore ?? 0)),
      skillBreakdown: {
        technicalSkills: clampScore(Number(parsed.skillBreakdown?.technicalSkills ?? 0)),
        communicationSkills: clampScore(Number(parsed.skillBreakdown?.communicationSkills ?? 0)),
        confidence: clampScore(Number(parsed.skillBreakdown?.confidence ?? 0)),
        clarity: clampScore(Number(parsed.skillBreakdown?.clarity ?? 0)),
        presentationAndDelivery: clampScore(Number(parsed.skillBreakdown?.presentationAndDelivery ?? 0)),
      },
      questionFeedback,
      strengths: parsed.strengths ?? [],
      weaknesses: parsed.weaknesses ?? [],
      recommendations: parsed.recommendations ?? [],
    };
  });
}

export async function generateAnalyticsInsightsWithGemini(params: {
  targetRole: string;
  metricsJson: string;
}): Promise<{
  strengthInsight: string;
  improvementInsight: string;
  actionableRecommendations: string[];
}> {
  const ai = getClient();
  const prompt = `Analyze this candidate's actual placement preparation metrics for role "${params.targetRole}" and produce concise, data-backed executive insights.

Metrics JSON:
${params.metricsJson}`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an executive career coach. Base every insight strictly on the provided numeric performance records.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            strengthInsight: { type: Type.STRING },
            improvementInsight: { type: Type.STRING },
            actionableRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['strengthInsight', 'improvementInsight', 'actionableRecommendations'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      strengthInsight: parsed.strengthInsight ?? 'Consistent progress across completed practice modules.',
      improvementInsight: parsed.improvementInsight ?? 'Focus on lower-scoring modules to balance readiness.',
      actionableRecommendations: parsed.actionableRecommendations ?? [],
    };
  });
}
