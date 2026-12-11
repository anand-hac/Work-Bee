import { describe, expect, it } from "vitest";

import { DEFAULT_FILTERS, filterWorkers, nearby } from "@/lib/workbee/discovery";
import { assignJob, DEFAULT_WEIGHTS, isEligible, rankWorkers, scoreWorker, type JobRequest } from "@/lib/workbee/matching";
import { checkOtp, issueOtp, OTP_TTL_MS } from "@/lib/workbee/otp";
import { nextStatus } from "@/lib/workbee/status";
import type { Worker } from "@/lib/workbee/types";

const base: Worker = {
  id: "base", name: "Base", categoryId: "electrician", profession: "Electrician", photo: "", verified: true,
  rating: 4.9, reviewCount: 10, experienceYears: 9, completedJobs: 100, lat: 12.9611, lng: 77.6387, serviceRadiusKm: 12,
  availableNow: true, startingPrice: 249, skills: ["Wiring", "Lighting"], languages: ["English"], areas: [], about: "",
  workingDays: [0, 1, 2, 3, 4, 5, 6], slots: ["08:00 AM", "10:00 AM", "12:00 PM"], reliability: 0.98, portfolio: [], reviews: [],
};
// 2026-12-07 is a Monday.
const job: JobRequest = { categoryId: "electrician", requiredSkills: ["Wiring"], location: { lat: base.lat, lng: base.lng }, date: "2026-12-07", slot: "10:00 AM" };
const make = (patch: Partial<Worker>): Worker => ({ ...base, workingDays: [0, 1, 2, 3, 4, 5, 6], ...patch });

describe("worker matching", () => {
  it("uses the weights from the brief and they add up to 100%", () => {
    expect(DEFAULT_WEIGHTS).toEqual({ skills: 0.3, distance: 0.25, availability: 0.2, rating: 0.1, experience: 0.1, reliability: 0.05 });
    expect(Object.values(DEFAULT_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it("only considers the right profession, skill and service radius", () => {
    expect(isEligible(make({}), job, [])).toBe(true);
    expect(isEligible(make({ categoryId: "plumber" }), job, [])).toBe(false);
    expect(isEligible(make({ skills: ["Lighting"] }), job, [])).toBe(false);
    expect(isEligible(make({ lat: base.lat + 0.5, serviceRadiusKm: 10 }), job, [])).toBe(false);
  });

  it("never double books a worker's slot", () => {
    const busy = [{ workerId: base.id, date: job.date, slot: job.slot }];
    expect(isEligible(make({}), job, busy)).toBe(false);
    expect(isEligible(make({}), { ...job, slot: "12:00 PM" }, busy)).toBe(true);
  });

  it("ranks by the weights, and the weights can be changed", () => {
    const near = make({ id: "near", rating: 4.0 });
    const far = make({ id: "far", rating: 5.0, lat: base.lat + 0.05 });
    expect(rankWorkers([far, near], job, []).map((r) => r.worker.id)).toEqual(["near", "far"]);
    const ratingOnly = { skills: 0, distance: 0, availability: 0, rating: 1, experience: 0, reliability: 0 };
    expect(rankWorkers([near, far], job, [], ratingOnly).map((r) => r.worker.id)).toEqual(["far", "near"]);
    expect(scoreWorker(far, job, ratingOnly)).toBeCloseTo(1);
  });

  it("tries the next worker after a rejection and assigns only on acceptance", async () => {
    const ranked = rankWorkers([make({ id: "a" }), make({ id: "b", rating: 4.0 })], job, []);
    const res = await assignJob(ranked, async (w) => (w.id === "a" ? "reject" : "accept"));
    expect(res.attempts).toEqual([
      { workerId: "a", response: "reject" },
      { workerId: "b", response: "accept" },
    ]);
    expect(res.assigned?.worker.id).toBe("b");
    expect((await assignJob(ranked, async () => "reject")).assigned).toBeNull();
  });
});

describe("arrival code", () => {
  const otp = issueOtp(1000, () => 0.1234);

  it("starts work only with the correct code", () => {
    expect(otp.code).toBe("1234");
    expect(checkOtp(otp, "0000", 2000).ok).toBe(false);
    expect(checkOtp(otp, "1234", 2000).ok).toBe(true);
    expect(nextStatus("verifying")).toBeNull();
  });

  it("locks after three wrong tries", () => {
    let state = otp;
    for (let i = 0; i < 3; i++) state = checkOtp(state, "0000", 2000).state;
    const res = checkOtp(state, "1234", 2000);
    expect(res.ok).toBe(false);
    expect(res.ok ? "" : res.reason).toBe("locked");
  });

  it("expires after ten minutes", () => {
    const res = checkOtp(otp, "1234", 1000 + OTP_TTL_MS + 1);
    expect(res.ok ? "" : res.reason).toBe("expired");
  });
});

describe("discovery", () => {
  const here = { lat: 12.9719, lng: 77.6412 };
  const workers = [
    make({ id: "close" }),
    make({ id: "short-reach", lat: here.lat + 0.1, serviceRadiusKm: 5 }),
    make({ id: "far-reach", lat: here.lat + 0.1, serviceRadiusKm: 25, verified: false, startingPrice: 499 }),
  ];

  it("never shows a worker beyond their own service radius", () => {
    expect(nearby(workers, here, 50).map((n) => n.worker.id)).toEqual(["close", "far-reach"]);
    expect(nearby(workers, here, 5).map((n) => n.worker.id)).toEqual(["close"]);
  });

  it("applies verified and price filters together", () => {
    const list = filterWorkers(nearby(workers, here), { ...DEFAULT_FILTERS, radius: 50, verified: true, maxPrice: 299 });
    expect(list.map((n) => n.worker.id)).toEqual(["close"]);
  });
});
