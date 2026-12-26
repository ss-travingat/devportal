'use client';

import { CARD, type useTestResults } from './results';

/** What to show while there are no results on screen: loading, failed, or not published. */
export default function ResultsMessage({ query }: { query: ReturnType<typeof useTestResults> }) {
  const { isPending, isError, isFetching, refetch } = query;
  const text = `${CARD} px-4 py-5 text-[13px] text-white/60`;
  if (isPending) return <p className={text}>Loading results...</p>;
  if (!isError) return <p className={text}>The photos are not published to devportal. The report has the totals.</p>;
  return (
    <div className={`${text} flex flex-wrap items-center gap-3`}>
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
