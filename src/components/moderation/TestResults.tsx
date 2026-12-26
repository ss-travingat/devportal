'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ModerationService, TestPhoto } from '@/types/moderation';
import ResultsMessage from './ResultsMessage';
import TestPhotoImage from './TestPhotoImage';
import { CARD, DECISION, SERVICE_NAME, fileName, filterQuery, matches, readFilters, useTestResults, type Filter } from './results';

const SETS = [
  {
    difficult: false,
    label: 'Ordinary photos',
    note: 'Normal travel photos, so every block or review here is a wrong flag. Click a photo to see its results.',
  },
  {
    difficult: true,
    label: 'Difficult photos',
    note: 'Violence, weapons and hate symbols: these should be blocked or sent to review. Photos in religious-symbols should be allowed. Photos are blurred until you open them.',
  },
];

export default function TestResults() {
  const router = useRouter();
  const pathname = usePathname();
  const { difficult, filter, group } = readFilters(useSearchParams());
  const query = useTestResults();
  const { data } = query;

  const services = data?.services ?? [];
  const inSet = (data?.photos ?? []).filter((p) => !!p.difficult === difficult);
  const inGroup = inSet.filter((p) => !group || p.group === group);
  const shown = inGroup.filter((p) => matches(p, filter, services));

  // With results already on screen, a failed refresh keeps them.
  if (!data) return <ResultsMessage query={query} />;

  const show = (nextFilter: Filter, nextGroup: string) =>
    router.replace(pathname + filterQuery(difficult, nextFilter, nextGroup), { scroll: false });

  const groups = [...new Set(inSet.map((p) => p.group))].sort();
  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'block', label: 'Block' },
    { key: 'review', label: 'Review' },
    { key: 'allow', label: services.length > 1 ? 'Allowed by both' : 'Allowed' },
    ...(services.length > 1 ? [{ key: 'disagree' as const, label: 'They disagree' }] : []),
    { key: 'error', label: 'Failed' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-5 border-b border-zinc-800" role="group" aria-label="Photo set">
        {SETS.map((set) => (
          <button
            key={set.label}
            type="button"
            aria-pressed={set.difficult === difficult}
            onClick={() => router.replace(pathname + filterQuery(set.difficult, 'all', ''), { scroll: false })}
            className={`-mb-px pb-2.5 border-b-2 text-[13px] font-medium transition-colors cursor-pointer ${
              set.difficult === difficult ? 'border-white text-white' : 'border-transparent text-white/60 hover:text-white'
            }`}
          >
            {set.label}{' '}
            <span className="tabular-nums text-white/50">
              {data.photos.filter((p) => !!p.difficult === set.difficult).length}
            </span>
          </button>
        ))}
      </div>
      <p className="text-[13px] text-white/60">{difficult ? SETS[1].note : SETS[0].note}</p>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter photos">
        {filters.map(({ key, label }) => {
          const count = inGroup.filter((p) => matches(p, key, services)).length;
          if (key === 'error' && count === 0 && filter !== 'error') return null;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => show(key, group)}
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
          onChange={(e) => show(filter, e.target.value)}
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
        <ul className="grid gap-3 grid-cols-1 min-[30rem]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 min-[90rem]:grid-cols-3 min-[112rem]:grid-cols-4">
          {shown.map((photo) => (
            <PhotoCard key={photo.id} photo={photo} services={services} query={filterQuery(difficult, filter, group)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function PhotoCard({ photo, services, query }: { photo: TestPhoto; services: ModerationService[]; query: string }) {
  return (
    <li>
      <Link
        href={`/media-moderation/${photo.id}${query}`}
        prefetch={false}
        className={`${CARD} block h-full overflow-hidden hover:border-zinc-600 transition-colors`}
      >
        <span className="h-[190px] bg-black overflow-hidden flex items-center justify-center">
          <TestPhotoImage photo={photo} lazy blurred={photo.difficult} />
        </span>
        <span className="block px-3 py-2.5 space-y-1.5">
          <span className="block text-[12px] text-white/60 truncate" title={photo.photo}>
            {fileName(photo)}
          </span>
          {services.map((s) => {
            const { label, className } = DECISION[photo[s]?.decision ?? 'error'];
            return (
              <span key={s} className="flex items-center justify-between gap-2 text-[12px]">
                <span className="text-white">{SERVICE_NAME[s]}</span>
                <span className={`px-2 py-0.5 rounded-md border text-[11px] font-medium ${className}`}>{label}</span>
              </span>
            );
          })}
        </span>
      </Link>
    </li>
  );
}
