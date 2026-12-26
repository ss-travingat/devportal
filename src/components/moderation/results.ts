import { useQuery } from '@tanstack/react-query';
import type { Decision, ModerationService, TestPhoto, TestResults } from '@/types/moderation';

export const SERVICE_NAME: Record<ModerationService, string> = { amazon: 'Amazon', google: 'Google' };

export const DECISION: Record<Decision, { label: string; className: string }> = {
  block: { label: 'Block', className: 'text-red-300 bg-red-500/10 border-red-500/30' },
  review: { label: 'Review', className: 'text-amber-300 bg-amber-500/10 border-amber-500/30' },
  allow: { label: 'Allow', className: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' },
  error: { label: 'Failed', className: 'text-zinc-300 bg-zinc-800/60 border-zinc-700/60' },
};

export const CARD = 'rounded-lg border border-zinc-800/60 bg-[#0d0d0d]';

export type Filter = 'all' | Decision | 'disagree';
const FILTERS: Filter[] = ['all', 'block', 'review', 'allow', 'disagree', 'error'];

export function matches(photo: TestPhoto, filter: Filter, services: ModerationService[]) {
  const found = services.map((s) => photo[s]?.decision ?? 'error');
  if (filter === 'all') return true;
  if (filter === 'disagree') return !found.includes('error') && new Set(found).size > 1;
  if (filter === 'allow') return found.every((d) => d === 'allow');
  return found.includes(filter);
}

/** The set, filter and folder live in the URL, so a photo's page can go back to the same list. */
export function readFilters(params: URLSearchParams) {
  const show = params.get('show') as Filter;
  return { difficult: params.get('set') === 'difficult', filter: FILTERS.includes(show) ? show : ('all' as Filter), group: params.get('folder') ?? '' };
}

export function filterQuery(difficult: boolean, filter: Filter, group: string) {
  const params = new URLSearchParams();
  if (difficult) params.set('set', 'difficult');
  if (filter !== 'all') params.set('show', filter);
  if (group) params.set('folder', group);
  return params.size ? `?${params}` : '';
}

/** "beach/crowd-001.jpg" -> "crowd-001.jpg" */
export const fileName = (photo: TestPhoto) => photo.photo.split('/').pop() ?? photo.photo;

class ResultsError extends Error {}

async function loadResults(): Promise<TestResults | null> {
  const res = await fetch('/api/moderation/test-results');
  if (res.ok) return res.json();
  const data = await res.json().catch(() => ({}));
  if (data.error === 'not_set_up' || data.error === 'not_published') return null;
  throw new ResultsError();
}

export function useTestResults() {
  return useQuery({
    queryKey: ['moderation', 'test-results'],
    queryFn: loadResults,
    // The photo links work for 15 minutes; fetch new ones before that.
    staleTime: 10 * 60_000,
    refetchInterval: 12 * 60_000,
  });
}
