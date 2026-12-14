import assert from 'node:assert/strict';
import test from 'node:test';
import type { HistoryItem } from '../types';
import { filterAndSortHistory, formatTimeRemaining, getScoreLabel } from './formatters';

test('formatTimeRemaining formats mm:ss with zero padding', () => {
  assert.equal(formatTimeRemaining(305), '05:05');
  assert.equal(formatTimeRemaining(0), '00:00');
  assert.equal(formatTimeRemaining(-4), '00:00');
});

test('getScoreLabel returns accurate tier classification', () => {
  assert.equal(getScoreLabel(86).label, 'Strong');
  assert.equal(getScoreLabel(68).label, 'Developing');
  assert.equal(getScoreLabel(42).label, 'Needs Focus');
});

test('filterAndSortHistory filters by module/search and sorts by score descending', () => {
  const sample: HistoryItem[] = [
    {
      id: '1',
      module: 'aptitude',
      category: 'Aptitude Test',
      title: 'Quantitative Aptitude',
      subtitle: '4/5 correct',
      date: '2026-12-01T10:00:00Z',
      score: 70,
      status: 'Completed',
      detail: {},
    },
    {
      id: '2',
      module: 'interview',
      category: 'Technical Interview',
      title: 'Full Stack Mock',
      subtitle: '3 questions',
      date: '2026-12-02T10:00:00Z',
      score: 88,
      status: 'Evaluated',
      detail: {},
    },
    {
      id: '3',
      module: 'aptitude',
      category: 'Aptitude Test',
      title: 'Logical Reasoning',
      subtitle: '5/5 correct',
      date: '2026-12-03T10:00:00Z',
      score: 95,
      status: 'Completed',
      detail: {},
    },
  ];

  const onlyAptitude = filterAndSortHistory(sample, {
    moduleFilter: 'aptitude',
    searchQuery: '',
    sortBy: 'score-desc',
  });
  assert.equal(onlyAptitude.length, 2);
  assert.equal(onlyAptitude[0].id, '3');

  const searched = filterAndSortHistory(sample, {
    moduleFilter: 'all',
    searchQuery: 'Full Stack',
    sortBy: 'date-desc',
  });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, '2');
});
