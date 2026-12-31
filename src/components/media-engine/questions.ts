import type { MediaEnv } from "@/lib/media-env";
import { fileSize } from "@/lib/media-utils";
import { serverName } from "@/lib/use-server";
import type { EngineAsset, EngineJob, OrphanFile } from "@/types/media";
import { files, nameOf } from "./engine";
import type { Changes } from "./useEngine";

/** Asked before something is changed for many files, or deleted. */
export interface Question {
  title: string;
  /** What will happen, and whether it can be undone. */
  text: string;
  confirm: string;
  busy: string;
  destructive?: boolean;
  /** Does it, and says what was done. */
  run: () => Promise<string>;
}

/** The same question, with something to do after it worked. */
export const followedBy = (question: Question, next: () => unknown): Question => ({
  ...question,
  run: async () => {
    const said = await question.run();
    next();
    return said;
  },
});

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** Every question names the server. */
export function questionsFor(server: MediaEnv, changes: Changes) {
  const on = `on ${serverName(server)}`;
  const from = `from ${serverName(server)}`;
  return {
    retryAll: (): Question => ({
      title: `Try all failed jobs again ${on}?`,
      text: "Every failed job runs again, not only the ones on this page. New uploads go first. Nothing is deleted.",
      confirm: "Try again",
      busy: "Starting…",
      run: async () => {
        const { count: started } = await changes.retryAll();
        return started === undefined ? "The failed jobs will be tried again" : `${count(started, "job")} will be tried again`;
      },
    }),
    fixStuck: (): Question => ({
      title: `Fix stuck jobs ${on}?`,
      text: "Looks at jobs that have been processing for more than 30 minutes. If the file is ready, the job is marked as done. If not, it is marked as failed, and you can try it again. No files are deleted.",
      confirm: "Fix stuck jobs",
      busy: "Checking…",
      run: async () => {
        const { reconciled_success: done = 0, marked_failed: failed = 0 } = await changes.fixStuck();
        return done + failed ? `${count(done, "job")} marked as done, ${failed.toLocaleString("en-US")} as failed` : "No job was stuck";
      },
    }),
    optimiseOld: (): Question => ({
      title: `Optimise older files ${on}?`,
      text: "Looks for photos and videos in use that were never optimised, and adds them to the queue. It runs in the background. Nothing is deleted.",
      confirm: "Start",
      busy: "Starting…",
      run: async () => {
        await changes.optimiseOld();
        return "Looking for files to optimise. They appear in the queue";
      },
    }),
    makeThumbnails: (): Question => ({
      title: `Make missing thumbnails ${on}?`,
      text: "Looks for photos without the 720 thumbnail and makes it. It runs in the background. Nothing is deleted.",
      confirm: "Start",
      busy: "Starting…",
      run: async () => {
        await changes.makeThumbnails();
        return "Looking for photos without a thumbnail";
      },
    }),
    deleteFailed: (): Question => ({
      title: `Delete all failed jobs ${on}?`,
      text: "Deletes every failed job and its log, not only the ones on this page. Files that never finished are deleted with them; files with a finished version stay. This can't be undone.",
      confirm: "Delete failed jobs",
      busy: "Deleting…",
      destructive: true,
      run: async () => {
        const { jobs_purged: jobs = 0, assets_purged: unfinished = 0 } = await changes.deleteFailed();
        return `${count(jobs, "failed job")} and ${count(unfinished, "unfinished file")} deleted`;
      },
    }),
    deleteJob: (job: EngineJob): Question => ({
      title: `Delete this job ${from}?`,
      text: `The job for ${job.media_filename || "this file"} and its log are deleted. If the file was never finished and has no other job, the file is deleted too. This can't be undone.`,
      confirm: "Delete job",
      busy: "Deleting…",
      destructive: true,
      run: async () => {
        await changes.deleteJob(job.id);
        return "The job was deleted";
      },
    }),
    moveToBin: (file: EngineAsset): Question => ({
      title: `Move ${nameOf(file)} to the recycle bin?`,
      text: `It leaves the library ${on}. You can restore it until it is deleted from the bin.`,
      confirm: "Move to bin",
      busy: "Moving…",
      run: async () => {
        await changes.moveToBin(file.id);
        return `${nameOf(file)} is in the recycle bin`;
      },
    }),
    deleteForGood: (file: EngineAsset): Question => ({
      title: `Delete ${nameOf(file)} for good?`,
      text: `The original and every version of it are deleted ${from}. This can't be undone.`,
      confirm: "Delete for good",
      busy: "Deleting…",
      destructive: true,
      run: async () => {
        await changes.deleteForGood(file.id);
        return `${nameOf(file)} was deleted`;
      },
    }),
    emptyBin: (total: number): Question => ({
      title: `Empty the recycle bin ${on}?`,
      text: `Deletes all ${files(total)} in it for good, with every version. Photos held by a report stay. This can't be undone.`,
      confirm: "Empty recycle bin",
      busy: "Deleting…",
      destructive: true,
      run: async () => (await changes.emptyBin()).status || "The recycle bin is empty",
    }),
    deleteUnused: (chosen: OrphanFile[]): Question => ({
      title: `Delete ${files(chosen.length)} from storage?`,
      text: `${chosen.length === 1 ? chosen[0].key : `They take up ${fileSize(chosen.reduce((sum, file) => sum + file.size, 0)) || "no space"}`}. Deleted ${from} for good: this can't be undone. A file that came into use since the scan is kept.`,
      confirm: chosen.length === 1 ? "Delete file" : "Delete files",
      busy: "Deleting…",
      destructive: true,
      run: async () => {
        const { deleted_count: deleted = 0, skipped_referenced: kept = 0 } = await changes.deleteUnused(chosen.map((file) => file.key));
        return `${files(deleted)} deleted${kept ? `, ${kept.toLocaleString("en-US")} kept because they are in use now` : ""}`;
      },
    }),
  };
}
export type Questions = ReturnType<typeof questionsFor>;
