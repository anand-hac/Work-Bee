import type { OtpState } from "./types";

export const OTP_TTL_MS = 24 * 60 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 3;

export type OtpCheck =
  | { ok: true; state: OtpState }
  | { ok: false; reason: "expired" | "locked" | "wrong"; state: OtpState; attemptsLeft: number };

export function issueOtp(now: number, random: () => number = Math.random): OtpState {
  const code = String(Math.floor(random() * 10000)).padStart(4, "0");
  return { code, issuedAt: now, attempts: 0, verified: false };
}

/** Checks an arrival code: it expires after OTP_TTL_MS and locks after OTP_MAX_ATTEMPTS wrong tries. */
export function checkOtp(state: OtpState, entered: string, now: number): OtpCheck {
  if (state.verified) return { ok: true, state };
  if (now - state.issuedAt > OTP_TTL_MS) {
    return { ok: false, reason: "expired", state, attemptsLeft: 0 };
  }
  if (state.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false, reason: "locked", state, attemptsLeft: 0 };
  }
  if (entered === state.code) return { ok: true, state: { ...state, verified: true } };
  const next = { ...state, attempts: state.attempts + 1 };
  const attemptsLeft = OTP_MAX_ATTEMPTS - next.attempts;
  return { ok: false, reason: attemptsLeft === 0 ? "locked" : "wrong", state: next, attemptsLeft };
}
