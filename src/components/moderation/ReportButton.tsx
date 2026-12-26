'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';

export default function ReportButton() {
  const [state, setState] = useState<'ready' | 'working' | 'failed'>('ready');

  const download = async () => {
    setState('working');
    try {
      // The PDF library is large, so it only loads when someone asks for the report.
      const { downloadReport } = await import('@/lib/moderation-report');
      downloadReport();
      setState('ready');
    } catch {
      setState('failed');
    }
  };

  return (
    <div className="flex items-center gap-3">
      {state === 'failed' && (
        <p role="alert" className="text-[12px] text-red-300">
          The report could not be made. Try again.
        </p>
      )}
      <button
        type="button"
        onClick={download}
        disabled={state === 'working'}
        className="inline-flex items-center gap-2 h-9 px-3.5 rounded-md bg-white text-black text-[13px] font-medium hover:bg-white/90 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        {state === 'working' ? 'Preparing...' : 'Download report'}
      </button>
    </div>
  );
}
