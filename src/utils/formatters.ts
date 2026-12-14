import type { HistoryItem } from '../types';

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTimeRemaining(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getScoreLabel(score: number): { label: string; toneClass: string } {
  if (score >= 80) {
    return { label: 'Strong', toneClass: 'text-emerald-700' };
  }
  if (score >= 60) {
    return { label: 'Developing', toneClass: 'text-amber-700' };
  }
  return { label: 'Needs Focus', toneClass: 'text-rose-700' };
}

export function filterAndSortHistory(
  items: HistoryItem[],
  options: {
    moduleFilter: 'all' | HistoryItem['module'];
    searchQuery: string;
    sortBy: 'date-desc' | 'date-asc' | 'score-desc' | 'score-asc';
  },
): HistoryItem[] {
  const query = options.searchQuery.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (options.moduleFilter !== 'all' && item.module !== options.moduleFilter) {
      return false;
    }
    if (!query) return true;
    return (
      item.title.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query) ||
      item.subtitle.toLowerCase().includes(query)
    );
  });

  return filtered.sort((a, b) => {
    switch (options.sortBy) {
      case 'date-asc':
        return new Date(a.date).getTime() - new Date(b.date).getTime();
      case 'score-desc':
        return b.score - a.score;
      case 'score-asc':
        return a.score - b.score;
      case 'date-desc':
      default:
        return new Date(b.date).getTime() - new Date(a.date).getTime();
    }
  });
}
