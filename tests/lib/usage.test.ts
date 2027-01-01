import { describe, expect, it } from "vitest";
import { perUser, photoKB, today, type Usage } from "@/components/simulator/usage";

const USAGE: Usage = {
  countedAt: "2027-01-01T06:30:00Z",
  newDays: 30,
  activeDays: 14,
  users: { total: 412, new: 57, active: 138 },
  photos: { total: 17_020, new: 1_240, ofUsers: 14_008 },
  videos: { total: 171 },
  storedBytes: { photos: 8.51e9, videos: 1.1e9, deleted: 0 },
  photoChecks: { on: true, thisMonth: 1_240, limit: 20_000 },
  emails: { today: 372, limit: 500 },
};

describe("today's numbers in the simulator", () => {
  it("fills in what we know, and leaves the rest alone", () => {
    // Limits and the photo check that are as the simulator starts aren't changes.
    expect(today(USAGE)).toEqual({ free: 412, monthly: 0, yearly: 0, freePhotos: 34 });
    expect(today({ ...USAGE, photoChecks: { on: false, thisMonth: 0, limit: 5_000 }, emails: { today: 0, limit: 2_000 } })).toMatchObject({ moderated: 0, checkLimit: 5_000, emailLimit: 2_000 });
  });

  it("copes with nothing yet", () => {
    const empty = { ...USAGE, users: { total: 0, new: 0, active: 0 }, photos: { total: 0, new: 0, ofUsers: 0 }, storedBytes: { photos: 0, videos: 0, deleted: 0 } };
    expect(perUser(empty)).toBe(0);
    expect(photoKB(empty)).toBeNull();
    expect(today(empty)).toEqual({ free: 0, monthly: 0, yearly: 0, freePhotos: 0 });
  });

  it("leaves sample profiles out of a user's photos, but not out of the size", () => {
    expect(perUser(USAGE)).toBe(34);
    expect(photoKB(USAGE)).toBe(500);
  });
});
