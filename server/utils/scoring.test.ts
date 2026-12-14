import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aggregateUserMetrics,
  clampScore,
  scoreAptitudeAttempt,
  validateEmail,
  validatePassword,
} from './scoring.ts';

test('validateEmail accepts standard addresses and rejects malformed ones', () => {
  assert.equal(validateEmail('student@university.edu'), true);
  assert.equal(validateEmail('bad-email'), false);
  assert.equal(validateEmail('user@'), false);
});

test('validatePassword enforces minimum length of 6 characters', () => {
  assert.equal(validatePassword('12345').valid, false);
  assert.equal(validatePassword('Placement@2026').valid, true);
});

test('clampScore bounds values between 0 and 100', () => {
  assert.equal(clampScore(115), 100);
  assert.equal(clampScore(-12), 0);
  assert.equal(clampScore(84.6), 85);
});

test('scoreAptitudeAttempt calculates exact score and flags weak topics below 65%', () => {
  const questions = [
    {
      id: 'q1',
      topic: 'Percentages',
      question: 'Q1',
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 1,
      explanation: 'Exp 1',
    },
    {
      id: 'q2',
      topic: 'Probability',
      question: 'Q2',
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 2,
      explanation: 'Exp 2',
    },
    {
      id: 'q3',
      topic: 'Percentages',
      question: 'Q3',
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
      explanation: 'Exp 3',
    },
  ];

  const result = scoreAptitudeAttempt(questions, { q1: 1, q2: 0, q3: 0 });
  assert.equal(result.correctCount, 2);
  assert.equal(result.totalQuestions, 3);
  assert.equal(result.scorePercent, 67);
  assert.deepEqual(result.weakTopics, ['Probability']);
});

test('aggregateUserMetrics computes zeroes cleanly when user has no records', () => {
  const metrics = aggregateUserMetrics({
    resumes: [],
    aptitudeTests: [],
    gdSessions: [],
    gdParticipants: [],
    interviews: [],
    evaluations: [],
  });
  assert.equal(metrics.totalInterviews, 0);
  assert.equal(metrics.overallPreparationProgress, 0);
  assert.equal(metrics.skillBreakdown.technicalSkills, 0);
});
