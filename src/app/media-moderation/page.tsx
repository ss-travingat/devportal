import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { ReportButton } from "@/components/moderation/ReportButton";
import { DetailRow, DetailRows, Page, PageHeader, StatusTag, type Status } from "@/components/ui";
import { Text } from "@/design-system";
import { PHASES, SUMMARY, type StepStatus } from "@/lib/moderation";
import styles from "./moderation.module.css";

export const metadata: Metadata = { title: "Photo moderation - Devportal" };

const STATUS: Record<StepStatus, Status> = {
  done: { label: "Done", tone: "live" },
  next: { label: "Next", tone: "waiting" },
  todo: { label: "To do", tone: "neutral" },
};

export default function PhotoModerationPage() {
  const steps = PHASES.flatMap((phase) => phase.steps);
  const isDone = ({ status }: { status: StepStatus }) => status === "done";
  // What is being worked on is open.
  const now = PHASES.findIndex((phase) => !phase.steps.every(isDone));
  return (
    <div className="ds">
      <Page>
        <PageHeader title="Photo moderation" description="An automatic check on every photo a member uploads, and where the work stands. The report has the test results and the rules." actions={<ReportButton />} />
        <div className={styles.page}>
          <section aria-label="Where it stands" className={styles.box}>
            <DetailRows>
              {SUMMARY.map(({ label, value, note }) => (
                <DetailRow key={label} label={label}>
                  <span className={styles.value}>
                    <strong>{value}</strong>
                    {`${note}.`}
                  </span>
                </DetailRow>
              ))}
            </DetailRows>
          </section>

          <section aria-label="Progress" className={styles.progress}>
            <div className={styles.heading}>
              <Text as="h2" variant="h7">
                Progress
              </Text>
              <Text variant="text-sm" color="color-white-400">
                {`${steps.filter(isDone).length} of ${steps.length} steps done`}
              </Text>
            </div>
            {PHASES.map((phase, i) => (
              <details key={phase.name} open={i === now} className={styles.phase}>
                <summary>
                  <ChevronRight size={18} aria-hidden />
                  <h3>{phase.name}</h3>
                  <span>{`${phase.steps.filter(isDone).length} of ${phase.steps.length}`}</span>
                </summary>
                <ul>
                  {phase.steps.map((step) => (
                    <li key={step.title}>
                      <div>
                        <Text variant="text-sm" weight="medium">
                          {step.title}
                        </Text>
                        <Text variant="text-sm" color="color-white-400">
                          {step.detail}
                        </Text>
                      </div>
                      <StatusTag status={STATUS[step.status]} />
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </section>
        </div>
      </Page>
    </div>
  );
}
