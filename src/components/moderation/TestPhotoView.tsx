'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ModerationService, ServiceResult } from '@/types/moderation';
import ResultsMessage from './ResultsMessage';
import TestPhotoImage from './TestPhotoImage';
import { CARD, DECISION, SERVICE_NAME, fileName, filterQuery, matches, readFilters, useTestResults } from './results';

const NAV = 'inline-flex items-center gap-1 h-8 px-3 rounded-md border border-zinc-800 text-[12px]';

export default function TestPhotoView() {
  const id = useParams<{ id: string }>().id;
  const router = useRouter();
  const { difficult, filter, group } = readFilters(useSearchParams());
  const query = useTestResults();
  const { data } = query;

  const list = filterQuery(difficult, filter, group);
  const photo = data?.photos.find((p) => p.id === id);
  const shown = (data?.photos ?? []).filter(
    (p) => !!p.difficult === difficult && (!group || p.group === group) && matches(p, filter, data!.services),
  );
  const place = shown.findIndex((p) => p.id === id);
  const link = (index: number) => (place >= 0 && shown[index] ? `/media-moderation/${shown[index].id}${list}` : null);
  const previous = link(place - 1);
  const next = link(place + 1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key === 'ArrowLeft' && previous) router.replace(previous);
      if (e.key === 'ArrowRight' && next) router.replace(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router, previous, next]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/media-moderation${list}`}
          className="inline-flex items-center gap-1.5 text-[12px] text-white/60 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Media Moderation
        </Link>
        {place >= 0 && (
          <nav aria-label="Photos" className="flex items-center gap-2 text-[12px] text-white/60">
            <span className="tabular-nums mr-1">
              {place + 1} of {shown.length}
            </span>
            <Step href={previous}>
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Previous
            </Step>
            <Step href={next}>
              Next
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Step>
          </nav>
        )}
      </div>

      {!data ? (
        <div className="mt-6">
          <ResultsMessage query={query} />
        </div>
      ) : !photo ? (
        <p className={`${CARD} mt-6 px-4 py-5 text-[13px] text-white/60`}>This photo is not in the test results.</p>
      ) : (
        <>
          <h1 className="mt-4 text-[20px] font-bold tracking-tight text-white break-words">{fileName(photo)}</h1>
          <p className="mt-1 text-[13px] text-white/60">Folder: {photo.group}</p>
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] items-start">
            <div className={`${CARD} aspect-square sm:aspect-auto sm:h-[60vh] sm:min-h-[320px] sm:max-h-[640px] bg-black overflow-hidden flex items-center justify-center`}>
              <TestPhotoImage key={photo.id} photo={photo} />
            </div>
            <div className="space-y-4">
              {data.services.map((s) => (
                <ServiceCard key={s} service={s} result={photo[s]} />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Step({ href, children }: { href: string | null; children: React.ReactNode }) {
  if (!href) return <span className={`${NAV} text-white/30`}>{children}</span>;
  return (
    <Link href={href} replace prefetch={false} className={`${NAV} text-white hover:bg-zinc-800/60 transition-colors`}>
      {children}
    </Link>
  );
}

/** "Weapons 100, Violence 100" or "racy VERY_LIKELY": the last word is the score. */
function readLabels(result: ServiceResult) {
  return result.found.split(', ').flatMap((part) => {
    const label = part.match(/^(.+) (\d+|POSSIBLE|LIKELY|VERY_LIKELY)$/);
    return label ? [{ name: label[1], score: label[2].toLowerCase().replace('_', ' ') }] : [];
  });
}

function ServiceCard({ service, result }: { service: ModerationService; result?: ServiceResult }) {
  const decision = result?.decision ?? 'error';
  const labels = result && decision !== 'error' ? readLabels(result) : [];
  const { label, className } = DECISION[decision];
  let why = 'Nothing found.';
  if (decision === 'error') why = result?.found || 'No answer.';
  else if (result?.reason) why = `Because of: ${result.reason.toLowerCase().replaceAll('_', ' ')}.`;
  else if (labels.length) why = 'What it found is below our limits, or something we ignore.';

  return (
    <section className={CARD}>
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-zinc-800/60">
        <h2 className="text-[14px] font-semibold text-white">{SERVICE_NAME[service]}</h2>
        <span className={`px-2.5 py-0.5 rounded-md border text-[12px] font-medium ${className}`}>{label}</span>
      </div>
      <p className="px-4 pt-3 text-[13px] text-white/70 break-words">{why}</p>
      {labels.length > 0 && (
        <dl className="px-4 pt-2 text-[12px] divide-y divide-zinc-800/60">
          {labels.map((l) => (
            <div key={l.name} className="flex justify-between gap-3 py-1.5">
              <dt className="text-white/70">{l.name}</dt>
              <dd className="tabular-nums text-white">{l.score}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="px-4 pt-2 pb-3 text-[12px] text-white/50">
        {result?.ms != null ? `Answered in ${(result.ms / 1000).toFixed(1)} s` : 'No time recorded'}
      </p>
    </section>
  );
}
