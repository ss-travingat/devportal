"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import { dateTime, DetailLinks, DetailNote, DetailRow, DetailRows, DetailSection, fileStatus, FilterTabs, NewTabLink, StatusTag } from "@/components/ui";
import { Button, Text, TextLink } from "@/design-system";
import type { EngineAsset, EngineJob, EngineJobLog } from "@/types/media";
import { canRetry, hasFailed, jobName, kindOf, newestFirst, saved, sizes, took, versionsOf } from "./engine";
import styles from "./engine.module.css";

/** Everything about one file. The side panel and the file's own page both show this. */
export function FileDetails({ file, onRetry, busy = false }: { file: EngineAsset; /** Left out for a file in the recycle bin. */ onRetry?: (job: EngineJob) => void; busy?: boolean }) {
  const versions = versionsOf(file);
  const [chosen, setChosen] = useState("");
  const version = versions.find(({ id }) => id === chosen) ?? versions[0];
  const jobs = newestFirst(file.jobs);
  const failed = jobs[0] && hasFailed(jobs[0]) ? jobs[0].error_message || "The job failed without saying why." : "";
  const smaller = saved(file.original?.size, file.optimized?.file_size);
  const size = sizes(file.original?.size, file.optimized?.file_size);

  return (
    <div className={styles.details}>
      <div className={styles.look}>
        {version ? (
          <>
            <Preview key={version.url} url={version.url} alt={`${version.label} version`} video={file.media_type === "VIDEO" && !version.id.startsWith("thumb")} />
            {versions.length > 1 && <FilterTabs label="Version" tabs={versions.map(({ id, label }) => ({ id, label }))} value={version.id} onChange={setChosen} />}
            <DetailRows>
              <DetailRow label="Size">{version.size}</DetailRow>
              <DetailRow label="Dimensions">{version.dimensions}</DetailRow>
              {version.format && <DetailRow label="Format">{version.format}</DetailRow>}
              {version.quality && <DetailRow label="Quality">{`${version.quality} of 100`}</DetailRow>}
            </DetailRows>
            {version.url && (
              <DetailLinks>
                <NewTabLink label="Open file" href={version.url} />
                <CopyLink key={version.url} url={version.url} />
              </DetailLinks>
            )}
          </>
        ) : (
          <DetailNote>No version of this file is stored.</DetailNote>
        )}
      </div>
      <div>
        {failed && (
          <DetailSection title="What went wrong">
            <p className={`${styles.log} ${styles.problem}`}>{failed}</p>
          </DetailSection>
        )}
        <DetailSection title="File">
          <DetailRows>
            <DetailRow label="Status">
              <StatusTag status={fileStatus(file.status)} />
            </DetailRow>
            <DetailRow label="Type">{kindOf(file.media_type)}</DetailRow>
            <DetailRow label="Size">{size && smaller ? `${size}, ${smaller}` : size}</DetailRow>
            <DetailRow label="Added">{dateTime(file.created_at)}</DetailRow>
            {!file.deleted_at && (
              <DetailRow label="Finished" none="Not yet">
                {dateTime(file.completed_at)}
              </DetailRow>
            )}
            {file.deleted_at && <DetailRow label="Deleted">{dateTime(file.deleted_at)}</DetailRow>}
            {file.deleted_at && (
              <DetailRow label="Reason" none="Not written down">
                {file.delete_reason}
              </DetailRow>
            )}
            <DetailRow label="File ID">
              <span className={styles.code}>{file.id}</span>
            </DetailRow>
            {file.blurhash && (
              <DetailRow label="Blur code">
                <span className={styles.code}>{file.blurhash}</span>
              </DetailRow>
            )}
          </DetailRows>
        </DetailSection>
        <DetailSection title={jobs.length === 1 ? "Job" : "Jobs"}>
          {jobs.length === 0 && <DetailNote>No job is kept for this file.</DetailNote>}
          {jobs.map((job) => (
            <div key={job.id} className={styles.job}>
              <div className={styles.jobHead}>
                <span className={styles.jobName}>
                  <Text variant="text-sm" weight="medium">
                    {jobName(job.job_type)}
                  </Text>
                  <StatusTag status={fileStatus(job.status)} />
                </span>
                {onRetry && canRetry(job) && <Button label="Try again" size="xs" variant="secondary" disabled={busy} onPress={() => onRetry(job)} />}
              </div>
              <DetailNote>{[`Started ${dateTime(job.started_at || job.created_at)}`, took(job.duration_seconds) && `took ${took(job.duration_seconds)}`, job.attempts > 1 && `${job.attempts} tries`].filter(Boolean).join(", ")}</DetailNote>
              {job.logs?.length > 0 && <Log lines={job.logs} label={`Log of ${jobName(job.job_type)}`} />}
            </div>
          ))}
        </DetailSection>
      </div>
    </div>
  );
}

/** To the second, in IST: a job is often done within a minute. */
const clock = (raw: string) => new Date(raw).toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata" });

/** What a job wrote down, oldest first. */
export const Log = ({ lines, label }: { lines: EngineJobLog[]; label: string }) => (
  <ol className={styles.log} aria-label={label} tabIndex={0}>
    {[...lines]
      .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
      .map((line, i) => (
        <li key={i}>
          <time dateTime={line.timestamp}>{clock(line.timestamp)}</time> <strong>{line.stage}</strong> {line.message}
        </li>
      ))}
  </ol>
);

export function Preview({ url, alt, video = false }: { url: string | null; alt: string; video?: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={styles.preview}>
      {!url || failed ? (
        <DetailNote>{url ? "Your browser can't show this version. Open the file to download it." : "This version has no address yet."}</DetailNote>
      ) : video ? (
        <video src={url} controls preload="metadata" onError={() => setFailed(true)} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- shows the stored file itself, not a copy made by Next.js
        <img src={url} alt={alt} onError={() => setFailed(true)} />
      )}
    </div>
  );
}

export function CopyLink({ url, label = "Copy link" }: { url: string; label?: string }) {
  const [said, setSaid] = useState(label);
  return (
    <span role="status">
      <TextLink
        label={said}
        iconStart={<Copy size={14} />}
        onPress={() =>
          navigator.clipboard.writeText(url).then(
            () => setSaid("Copied"),
            () => setSaid("Couldn't copy"),
          )
        }
      />
    </span>
  );
}
