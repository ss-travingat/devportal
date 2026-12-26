'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ImageOff } from 'lucide-react';
import type { Decision, ModerationService, TestPhoto, TestResults as Results } from '@/types/moderation';

const SERVICE_NAME: Record<ModerationService, string> = { amazon: 'Amazon', google: 'Google' };

const DECISION: Record<Decision, { label: string; className: string }> = {
  block: { label: 'Block', className: 'text-red-300 bg-red-500/10 border-red-500/30' },
  review: { label: 'Review', className: 'text-amber-300 bg-amber-500/10 border-amber-500/30' },
  allow: { label: 'Allow', className: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' },
  error: { label: 'Failed', className: 'text-zinc-300 bg-zinc-800/60 border-zinc-700/60' },
};

const CARD = 'rounded-lg border border-zinc-800/60 bg-[#0d0d0d]';

type Filter = 'all' | Decision | 'disagree';

const decisions = (photo: TestPhoto, services: ModerationService[]) => services.map((s) => photo[s]?.decision ?? 'error');

function matches(photo: TestPhoto, filter: Filter, services: ModerationService[]) {
  const found = decisions(photo, services);
  if (filter === 'all') return true;
  if (filter === 'disagree') return !found.includes('error') && new Set(found).size > 1;
  if (filter === 'allow') return found.every((d) => d === 'allow');
  return found.includes(filter);
}

class ResultsError extends Error {}

async function loadResults(): Promise<Results | null> {
  const res = await fetch('/api/moderation/test-results');
  if (res.ok) return res.json();
  const data = await res.json().catch(() => ({}));
  if (data.error === 'not_set_up' || data.error === 'not_published') return null;
  throw new ResultsError();
}

const wholeNumber = (value: number | null | undefined) => (value == null ? '-' : value.toLocaleString('en-US'));

export default function TestResults() {
  const [filter, setFilter] = useState<Filter>('all');
  const [group, setGroup] = useState('');
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ['moderation', 'test-results'],
    queryFn: loadResults,
    // The photo links work for 15 minutes; fetch new ones before that.
    staleTime: 10 * 60_000,
    refetchInterval: 12 * 60_000,
  });

  const services = useMemo(() => data?.services ?? [], [data]);
  const inGroup = useMemo(() => (data?.photos ?? []).filter((p) => !group || p.group === group), [data, group]);
  const shown = inGroup.filter((p) => matches(p, filter, services));

  if (isPending) return <p className={`${CARD} px-4 py-5 text-[13px] text-white/60`}>Loading results...</p>;
  // With results already on screen, a failed refresh keeps them.
  if (isError && !data) {
    return (
      <div className={`${CARD} px-4 py-5 text-[13px] text-white/60 flex flex-wrap items-center gap-3`}>
        <p>The results could not be loaded from the dev server.</p>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="h-8 px-3 rounded-md border border-zinc-700 text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
        >
          {isFetching ? 'Trying...' : 'Try again'}
        </button>
      </div>
    );
  }
  if (!data) {
    return (
      <p className={`${CARD} px-4 py-5 text-[13px] text-white/60`}>
        No results yet. They appear here once the 200-photo test has run and been published.
      </p>
    );
  }

  const groups = [...new Set(data.photos.map((p) => p.group))].sort();
  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'block', label: 'Block' },
    { key: 'review', label: 'Review' },
    { key: 'allow', label: services.length > 1 ? 'Allowed by both' : 'Allowed' },
    ...(services.length > 1 ? [{ key: 'disagree' as const, label: 'They disagree' }] : []),
    { key: 'error', label: 'Failed' },
  ];
  const rows = [
    ['Would block', 'block'],
    ['Would review', 'review'],
    ['Would allow', 'allow'],
    ['Failed', 'errors'],
    ['Median time (ms)', 'median_ms'],
    ['95% answered within (ms)', 'p95_ms'],
  ] as const;

  return (
    <div className="space-y-4">
      {data.suggestion && (
        <p className={`${CARD} px-4 py-3 text-[13px] text-white/80`}>
          <span className="font-semibold text-white">By our rule: </span>
          {data.suggestion}
        </p>
      )}

      <div className={`${CARD} overflow-x-auto`}>
        <table className="w-full text-[13px]">
          <caption className="px-4 pt-3 text-left text-[12px] text-white/60">
            {data.photos.length} photos, tested{' '}
            {new Date(data.created_at).toLocaleString('en-GB', {
              dateStyle: 'medium',
              timeStyle: 'short',
              timeZone: 'Asia/Kolkata',
            })}{' '}
            IST
          </caption>
          <thead className="border-b border-zinc-800/60">
            <tr>
              <td className="px-4 py-2.5" />
              {services.map((s) => (
                <th key={s} scope="col" className="px-4 py-2.5 text-right font-medium text-white/60">
                  {SERVICE_NAME[s]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/60">
            {rows.map(([label, key]) => (
              <tr key={key}>
                <th scope="row" className="px-4 py-2.5 text-left font-medium text-white">
                  {label}
                </th>
                {services.map((s) => (
                  <td key={s} className="px-4 py-2.5 text-right tabular-nums text-white/70">
                    {wholeNumber(data.totals[s]?.[key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter photos">
        {filters.map(({ key, label }) => {
          const count = inGroup.filter((p) => matches(p, key, services)).length;
          if (key === 'error' && count === 0 && filter !== 'error') return null;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`h-8 px-3 rounded-md border text-[12px] transition-colors cursor-pointer ${
                filter === key
                  ? 'border-zinc-500 bg-zinc-800 text-white'
                  : 'border-zinc-800 text-white/60 hover:text-white hover:bg-zinc-800/40'
              }`}
            >
              {label} <span className="tabular-nums text-white/50">{count}</span>
            </button>
          );
        })}
        <select
          value={group}
          onChange={(e) => setGroup(e.target.value)}
          aria-label="Folder"
          className="h-8 px-2 rounded-md border border-zinc-800 bg-[#0d0d0d] text-[12px] text-white/80 sm:ml-auto"
        >
          <option value="">All folders</option>
          {groups.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      {shown.length === 0 ? (
        <p className={`${CARD} px-4 py-5 text-[13px] text-white/60`}>No photos match.</p>
      ) : (
        <ul className="grid gap-3 grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
          {shown.map((photo) => (
            <PhotoCard key={photo.id} photo={photo} services={services} />
          ))}
        </ul>
      )}
    </div>
  );
}

function PhotoCard({ photo, services }: { photo: TestPhoto; services: ModerationService[] }) {
  const [failedUrl, setFailedUrl] = useState('');
  return (
    <li className={`${CARD} overflow-hidden`}>
      <div className="h-[170px] bg-black flex items-center justify-center">
        {failedUrl === photo.url ? (
          <span className="flex flex-col items-center gap-1.5 text-[12px] text-white/50">
            <ImageOff className="w-4 h-4" aria-hidden="true" />
            Photo not available
          </span>
        ) : (
          // Signed links to a private bucket: next/image would cache copies of the photos.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo.url}
            alt={photo.photo}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailedUrl(photo.url)}
            className="w-full h-full object-contain"
          />
        )}
      </div>
      <div className="px-3 py-2.5 space-y-2">
        <p className="text-[12px] text-white/60 truncate" title={photo.photo}>
          {photo.photo}
        </p>
        {services.map((s) => {
          const result = photo[s];
          const { label, className } = DECISION[result?.decision ?? 'error'];
          return (
            <div key={s} className="text-[12px]">
              <p className="flex items-center justify-between gap-2">
                <span className="text-white">{SERVICE_NAME[s]}</span>
                <span className={`px-2 py-0.5 rounded-md border text-[11px] font-medium ${className}`}>{label}</span>
              </p>
              <p className="mt-0.5 text-white/60 break-words">{result?.found || 'No answer'}</p>
            </div>
          );
        })}
      </div>
    </li>
  );
}
