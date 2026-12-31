"use client";

import { Film, ImageOff } from "lucide-react";
import type { UseQueryResult } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/ui";
import { Photo, Text, TextLink } from "@/design-system";
import { get720pThumbnailUrl } from "@/lib/media-utils";
import type { EngineAsset } from "@/types/media";
import type { Question } from "./questions";
import styles from "./engine.module.css";

const VIDEO = /\.(mp4|mov|webm|m4v)(\?|$)/i;

/** A small picture of a file. Videos get an icon: a list of them would load every video. */
export function Thumb({ url, video = false }: { url?: string | null; video?: boolean }) {
  return (
    <span className={styles.thumb} aria-hidden>
      {video || VIDEO.test(url ?? "") ? <Film size={18} /> : url ? <Photo src={url} alt="" retries={0} /> : <ImageOff size={18} />}
    </span>
  );
}

export const thumbOf = (file: EngineAsset) => ({ url: get720pThumbnailUrl(file) ?? file.optimized?.url ?? file.original?.url, video: file.media_type === "VIDEO" });

/** The first cell of a row: the picture, the name and a line under it. */
export function FileName({ url, video, name, under }: { url?: string | null; video?: boolean; name: string; under?: ReactNode }) {
  return (
    <span className={styles.file}>
      <Thumb url={url} video={video} />
      <span className={styles.name}>
        {name}
        {under && <span>{under}</span>}
      </span>
    </span>
  );
}

/** A value with a grey line under it. */
export const TwoLines = ({ children, under }: { children: ReactNode; under?: ReactNode }) => (
  <span className={styles.two} data-words>
    {children}
    {under && <span>{under}</span>}
  </span>
);

export const None = ({ children = "Unknown" }: { children?: string }) => <span className={styles.none}>{children}</span>;

const WarnedContext = createContext(false);
/** True while the page already says that the server can't be reached: the list below doesn't repeat it. */
export const Warned = WarnedContext.Provider;

/** Loading, failed, or the list. After a failed refresh the last list stays, and says so. */
export function Loaded<T>({ query, what, children }: { query: UseQueryResult<T>; /** "the queue" */ what: string; children: (data: T) => ReactNode }) {
  const warned = useContext(WarnedContext);
  if (query.data === undefined)
    return query.isError ? (
      <ErrorState title={`${what[0].toUpperCase()}${what.slice(1)} couldn't be loaded`} onRetry={() => query.refetch()} retrying={query.isFetching} />
    ) : (
      <LoadingState label={`Loading ${what}`} />
    );
  return (
    <>
      {query.isError && !warned && (
        <div className={styles.staleList}>
          <OutOfDate onRetry={() => query.refetch()} />
        </div>
      )}
      <div aria-busy={query.isPlaceholderData}>{children(query.data)}</div>
    </>
  );
}

/** Shows a question. Cancel does nothing; if it fails, it stays open and says why. */
export function AskFirst({ question, onClose, onDone }: { question: Question | null; onClose: () => void; onDone: (said: string) => void }) {
  return (
    <ConfirmDialog
      open={!!question}
      onClose={onClose}
      title={question?.title ?? ""}
      confirmLabel={question?.confirm ?? ""}
      busyLabel={question?.busy ?? ""}
      destructive={question?.destructive}
      onConfirm={async () => {
        if (question) onDone(await question.run());
      }}
    >
      {question?.text}
    </ConfirmDialog>
  );
}

export function OutOfDate({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className={styles.stale}>
      <Text variant="text-sm">The server can&apos;t be reached. What you see may be out of date.</Text>
      <TextLink label="Try again" tone="plain" underline="always" onPress={onRetry} />
    </div>
  );
}
