import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Check, ChevronRight, Circle, CircleDot } from 'lucide-react';
import ReportButton from '@/components/moderation/ReportButton';
import TestResults from '@/components/moderation/TestResults';
import { PHASES, SUMMARY, type StepStatus } from '@/lib/moderation';

export const metadata: Metadata = { title: 'Media Moderation - Devportal' };

const STATUS: Record<StepStatus, { label: string; icon: typeof Check; className: string }> = {
  done: { label: 'Done', icon: Check, className: 'text-emerald-400' },
  next: { label: 'Next', icon: CircleDot, className: 'text-amber-400' },
  todo: { label: 'To do', icon: Circle, className: 'text-white/50' },
};

const H2 = 'text-[17px] font-semibold text-white mb-1';
const INTRO = 'text-[13px] text-white/60 mb-3';
const CARD = 'rounded-lg border border-zinc-800/60 bg-[#0d0d0d]';

export default function MediaModerationPage() {
  const steps = PHASES.flatMap((p) => p.steps);
  const done = steps.filter((s) => s.status === 'done').length;

  return (
    <div className="px-4 sm:px-8 py-8 w-full">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-white">Media Moderation</h1>
          <p className="text-[13px] text-white/60 mt-1">
            An automatic check on every photo a member uploads: where the work stands, and the photos we tested.
          </p>
        </div>
        <ReportButton />
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        {SUMMARY.map((item) => (
          <div key={item.label} className={`${CARD} px-4 py-3`}>
            <dt className="text-[12px] text-white/50">{item.label}</dt>
            <dd className="mt-1 text-[15px] font-semibold text-white">{item.value}</dd>
            <dd className="mt-0.5 text-[12px] text-white/60">{item.note}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-9 grid gap-9 xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-8 items-start">
        <section>
          <h2 className={H2}>Progress</h2>
          <p className={INTRO}>
            {done} of {steps.length} steps done.
          </p>
          <div className="space-y-2">
            {PHASES.map((phase) => {
              const phaseDone = phase.steps.filter((step) => step.status === 'done').length;
              return (
                <details key={phase.name} className={`${CARD} group`}>
                  <summary className="flex items-center gap-2 px-4 py-3 rounded-lg cursor-pointer list-none [&::-webkit-details-marker]:hidden hover:bg-zinc-800/30 transition-colors">
                    <ChevronRight
                      className="w-4 h-4 shrink-0 text-white/50 transition-transform group-open:rotate-90"
                      aria-hidden="true"
                    />
                    <h3 className="min-w-0 flex-1 text-[13px] font-semibold text-white">{phase.name}</h3>
                    <span className="text-[12px] tabular-nums text-white/60">
                      {phaseDone} of {phase.steps.length}
                    </span>
                  </summary>
                  <ul className="border-t border-zinc-800/60 divide-y divide-zinc-800/60">
                    {phase.steps.map((step) => {
                      const { label, icon: Icon, className } = STATUS[step.status];
                      return (
                        <li key={step.title} className="flex items-start gap-3 px-4 py-3">
                          <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${className}`} aria-hidden="true" />
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-medium text-white">{step.title}</p>
                            <p className="text-[12px] text-white/60 mt-0.5">{step.detail}</p>
                          </div>
                          <span className={`text-[12px] shrink-0 ${className}`}>{label}</span>
                        </li>
                      );
                    })}
                  </ul>
                </details>
              );
            })}
          </div>
        </section>

        <section className="min-w-0 xl:order-first">
          <h2 className={H2}>Test photos</h2>
          <p className={INTRO}>
            Ordinary travel photos, so every block or review here is a wrong flag. Click a photo to see its results.
          </p>
          <Suspense fallback={<p className={`${CARD} px-4 py-5 text-[13px] text-white/60`}>Loading results...</p>}>
            <TestResults />
          </Suspense>
        </section>
      </div>
    </div>
  );
}
