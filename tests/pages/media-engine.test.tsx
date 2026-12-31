import { describe, expect, it, vi } from "vitest";
import { canRetry, saved, sizes, took, versionsOf } from "@/components/media-engine/engine";
import { followedBy, questionsFor } from "@/components/media-engine/questions";
import type { Changes } from "@/components/media-engine/useEngine";
import { fileSize } from "@/lib/media-utils";
import type { EngineAsset, EngineJob } from "@/types/media";

const job = (changes: Partial<EngineJob> = {}) => ({ id: "j1", media_id: "m1", job_type: "IMAGE_PROCESSING", status: "FAILURE", ...changes }) as EngineJob;
const file = (changes: Partial<EngineAsset> = {}) =>
  ({
    id: "m1",
    status: "DONE",
    media_type: "IMAGE",
    created_at: "",
    original: { filename: "goa.jpg", content_type: "image/jpeg", size: 4_194_304, width: 4000, height: 3000, url: "o" },
    optimized: { url: "a", content_type: "image/avif", file_size: 419_430, width: 2048, height: 1536, quality: 82 },
    thumbnails: [{ size: 720, url: "t", quality: 70 }],
    ...changes,
  }) as EngineAsset;

describe("what is said about a file", () => {
  it("never shows a size or a time that isn't known", () => {
    expect([fileSize(0), fileSize(null), fileSize(4_194_304)]).toEqual(["", "", "4 MB"]);
    expect([sizes(4_194_304, 419_430), sizes(4_194_304, null), sizes(0, null)]).toEqual(["4 MB to 409.6 KB", "4 MB", ""]);
    expect([saved(100, 10), saved(100, 100), saved(0, 10), saved(10, 100)]).toEqual(["90% smaller", "", "", ""]);
    expect([took(null), took(0.4), took(12.34), took(192)]).toEqual(["", "400 ms", "12.3 s", "3 m 12 s"]);
  });

  it("lists its versions, with the thumbnail sizes only a job knows", () => {
    expect(versionsOf(file()).map(({ label, size, dimensions }) => [label, size, dimensions])).toEqual([
      ["Optimised", "409.6 KB", "2048 x 1536"],
      ["Original", "4 MB", "4000 x 3000"],
      ["Thumbnail 720", "", ""],
    ]);
    const measured = file({ jobs: [job({ thumbnails: [{ size: 720, url: "t", file_size: 51_200, width: 720, height: 540 }] })] });
    expect(versionsOf(measured).at(-1)).toMatchObject({ size: "50 KB", dimensions: "720 x 540" });
    expect(versionsOf(file({ original: null, optimized: null, thumbnails: [] }))).toEqual([]);
  });

  it("offers another try only where the backend allows it", () => {
    expect(["FAILURE", "ERROR", "RETRYING", "SUCCESS", "PROCESSING"].map((status) => canRetry(job({ status })))).toEqual([true, true, true, false, false]);
    expect(canRetry(job({ job_type: "RAW_CLEANUP" }))).toBe(false);
  });
});

describe("the questions", () => {
  const unused = [{ key: "featured/a.avif", url: "", size: 1024, lastModified: "" }, { key: "featured/b.avif", url: "", size: 1024, lastModified: "" }];
  const all = (server: "prod" | "dev", changes = {} as Changes) => {
    const q = questionsFor(server, changes);
    return [q.retryAll(), q.fixStuck(), q.optimiseOld(), q.makeThumbnails(), q.deleteFailed(), q.deleteJob(job()), q.moveToBin(file()), q.deleteForGood(file()), q.emptyBin(21), q.deleteUnused(unused)];
  };

  it("all name the server, and every delete says whether it can be undone", () => {
    for (const { title, text } of all("prod")) expect(title + text).toMatch(/production/);
    for (const { title, text } of all("dev")) {
      expect(title + text).toMatch(/the dev server/);
      expect(title + text).not.toMatch(/production/);
    }
    for (const { text } of all("prod").filter((question) => question.destructive)) expect(text).toMatch(/can't be undone/);
    expect(all("prod").filter((question) => question.destructive)).toHaveLength(5);
  });

  it("say what was really done", async () => {
    const deleteUnused = vi.fn(async () => ({ deleted_count: 1, skipped_referenced: 1 }));
    const fixStuck = vi.fn(async () => ({ reconciled_success: 0, marked_failed: 0 }));
    const q = questionsFor("prod", { deleteUnused, fixStuck } as unknown as Changes);
    expect(await q.deleteUnused(unused).run()).toBe("1 file deleted, 1 kept because they are in use now");
    expect(deleteUnused).toHaveBeenCalledWith(["featured/a.avif", "featured/b.avif"]);
    expect(await q.fixStuck().run()).toBe("No job was stuck");
  });

  it("do what comes after only when it worked", async () => {
    const next = vi.fn();
    const failing = questionsFor("prod", { retryAll: async () => { throw new Error("no"); } } as unknown as Changes).retryAll();
    await expect(followedBy(failing, next).run()).rejects.toThrow("no");
    expect(next).not.toHaveBeenCalled();
  });
});
