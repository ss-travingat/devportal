import type { Metadata } from 'next';
import { Check, ChevronRight, Circle, CircleDot } from 'lucide-react';
import TestResults from '@/components/moderation/TestResults';
import { OUTCOMES, PHASES, RULES, SUMMARY, TEST_FINDINGS, TEST_TABLES, type StepStatus } from '@/lib/moderation';

export const metadata: Metadata = { title: 'Media Moderation - Devportal' };

const STATUS: Record<StepStatus, { label: string; icon: typeof Check; className: string }> = {
  done: { label: 'Done', icon: Check, className: 'text-emerald-400' },
  next: { label: 'Next', icon: CircleDot, className: 'text-amber-400' },
  todo: { label: 'To do', icon: Circle, className: 'text-white/50' },
};

const H2 = 'text-[17px] font-semibold text-white mb-1';
const INTRO = 'text-[13px] text-white/60 mb-3';
const CARD = 'rounded-lg border border-zinc-800/60 bg-[#0d0d0d]';
const TH = 'px-4 py-2.5 text-left font-medium text-white/60';
const TH_NUMBER = 'px-4 py-2.5 text-right font-medium text-white/60';
const TD_NUMBER = 'px-4 py-2.5 text-right tabular-nums text-white/70';
const TD = 'px-4 py-3 align-top text-white/70';

export default function MediaModerationPage() {
  const steps = PHASES.flatMap((p) => p.steps);
  const done = steps.filter((s) => s.status === 'done').length;

  return (
    <div className="px-4 sm:px-8 py-8 w-full">
      <h1 className="text-[22px] font-bold tracking-tight text-white">Media Moderation</h1>
      <p className="text-[13px] text-white/60 mt-1 mb-6">
        An automatic check on every photo a member uploads: where the work stands, and how it will behave.
      </p>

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

        <div className="min-w-0 space-y-9 xl:order-first">
          <section>
            <h2 className={H2}>Test results</h2>
            <p className={INTRO}>
              The same photos went through both services on 26 December 2026. We chose Amazon Rekognition.
            </p>
            <div className="space-y-4">
              {TEST_TABLES.map((table) => (
                <div key={table.title} className={`${CARD} overflow-x-auto`}>
                  <table className="w-full min-w-[560px] text-[13px]">
                    <caption className="px-4 pt-3 pb-1 text-left">
                      <span className="block font-semibold text-white">{table.title}</span>
                      <span className="block mt-0.5 text-[12px] text-white/60">{table.note}</span>
                    </caption>
                    <thead className="border-b border-zinc-800/60">
                      <tr>
                        <td className="px-4 py-2.5" />
                        <th scope="col" className={TH_NUMBER}>Amazon</th>
                        <th scope="col" className={TH_NUMBER}>Amazon, final rules</th>
                        <th scope="col" className={TH_NUMBER}>Google</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/60">
                      {table.rows.map((row) => (
                        <tr key={row.label}>
                          <th scope="row" className="px-4 py-2.5 text-left font-medium text-white">{row.label}</th>
                          <td className={TD_NUMBER}>{row.amazon}</td>
                          <td className={`${TD_NUMBER} font-medium text-white`}>{row.final}</td>
                          <td className={TD_NUMBER}>{row.google}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
              <ul className={`${CARD} px-4 py-3 space-y-2 text-[13px] text-white/70 list-disc list-inside`}>
                {TEST_FINDINGS.map((finding) => (
                  <li key={finding}>{finding}</li>
                ))}
              </ul>
            </div>
          </section>

          <section>
            <h2 className={H2}>What will happen to a photo</h2>
            <p className={INTRO}>Only clearly explicit photos are blocked automatically.</p>
            <div className={`${CARD} overflow-x-auto`}>
              <table className="w-full min-w-[560px] text-[13px]">
                <thead className="border-b border-zinc-800/60">
                  <tr>
                    <th scope="col" className={TH}>Result</th>
                    <th scope="col" className={TH}>Photo is</th>
                    <th scope="col" className={TH}>What follows</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {OUTCOMES.map((o) => (
                    <tr key={o.result}>
                      <th scope="row" className="px-4 py-3 align-top text-left font-medium text-white">{o.result}</th>
                      <td className={TD}>{o.action}</td>
                      <td className={TD}>{o.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className={H2}>Starting rules</h2>
            <p className={INTRO}>
              Adjusted after the test, and to be confirmed by the trial. We use the Amazon column. Amazon gives a score from 0 to 100, Google a
              rating in words.
            </p>
            <div className={`${CARD} overflow-x-auto`}>
              <table className="w-full min-w-[600px] text-[13px]">
                <thead className="border-b border-zinc-800/60">
                  <tr>
                    <th scope="col" className={`${TH} w-[130px]`}>Action</th>
                    <th scope="col" className={TH}>Amazon Rekognition</th>
                    <th scope="col" className={TH}>Google Vision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {RULES.map((r) => (
                    <tr key={r.action}>
                      <th scope="row" className="px-4 py-3 align-top text-left font-medium text-white">{r.action}</th>
                      <td className={TD}>{r.amazon}</td>
                      <td className={TD}>{r.google}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className={H2}>The ordinary photos, one by one</h2>
            <p className={INTRO}>
              Scored with the final rules. Every block or review here is a wrong flag.
            </p>
            <TestResults />
          </section>
        </div>
      </div>
    </div>
  );
}
