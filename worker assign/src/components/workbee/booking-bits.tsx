import { Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";

import { Btn } from "@/components/workbee/ui";
import { prettyTime } from "@/lib/workbee/dates";
import { OTP_MAX_ATTEMPTS, OTP_TTL_MS } from "@/lib/workbee/otp";
import { buildBill, rupees } from "@/lib/workbee/pricing";
import { STATUS_LABEL, tabOf, TRACK_STAGES } from "@/lib/workbee/status";
import { reissueOtp } from "@/lib/workbee/store";
import type { Booking, BookingStatus } from "@/lib/workbee/types";
import { cn } from "@/lib/utils";

export function StatusBadge({ status, className }: { status: BookingStatus; className?: string }) {
  const tab = tabOf(status);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold",
        tab === "upcoming" && "bg-accent text-honey",
        tab === "ongoing" && "bg-primary text-primary-foreground",
        tab === "completed" && "bg-success-soft text-success",
        tab === "cancelled" && "bg-danger-soft text-destructive",
        className,
      )}
    >
      {tab === "ongoing" && <span className="size-1.5 rounded-full bg-brand-black pulse-live" />}
      {STATUS_LABEL[status]}
    </span>
  );
}

export function BillCard({ booking }: { booking: Booking }) {
  const bill = buildBill(booking.estimate);
  const rows = [
    ["Service charge", bill.service],
    ["Platform fee", bill.platformFee],
    ["Applicable tax", bill.tax],
    ["Discount", bill.discount],
  ] as const;
  return (
    <dl className="rounded-[24px] bg-card p-4 shadow-card">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between py-1 text-sm">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium">{label === "Discount" ? `− ${rupees(bill.discount)}` : rupees(value)}</dd>
        </div>
      ))}
      <div className="mt-2 flex items-center justify-between border-t pt-3">
        <dt className="font-display font-bold">Total</dt>
        <dd className="font-display text-[20px] font-extrabold">{rupees(bill.total)}</dd>
      </div>
    </dl>
  );
}

export function paymentLabel(b: Booking): string {
  if (b.payment.status === "paid") return b.payment.method === "cash" ? "Paid in cash" : "Paid";
  if (b.payment.status === "cash_due") return "Cash on completion, not paid yet";
  return "Not paid";
}

/** The ten stages as a vertical timeline; done stages show when they happened. */
export function Timeline({ booking, compact }: { booking: Booking; compact?: boolean }) {
  const at = new Map(booking.history.map((h) => [h.status, h.at]));
  const reached = TRACK_STAGES.findIndex((s) => s.status === booking.status);
  const stages = compact ? TRACK_STAGES.slice(Math.max(0, reached - 1), reached + 3) : TRACK_STAGES;
  return (
    <ol className="relative">
      {stages.map((s) => {
        const i = TRACK_STAGES.indexOf(s);
        const done = i < reached || booking.status === "completed";
        const current = i === reached && booking.status !== "completed";
        const when = at.get(s.status);
        return (
          <li key={s.status} className="relative grid grid-cols-[24px_minmax(0,1fr)_auto] gap-3 pb-4 last:pb-0" aria-current={current ? "step" : undefined}>
            <span className="absolute top-6 bottom-0 left-[11px] w-0.5 bg-border [li:last-child>&]:hidden">
              <motion.span className="block w-full bg-success" initial={false} animate={{ height: done ? "100%" : "0%" }} transition={{ duration: 0.4 }} />
            </span>
            <motion.span
              initial={false}
              animate={{ scale: current ? [1, 1.18, 1] : 1 }}
              transition={{ duration: 1.4, repeat: current ? Infinity : 0 }}
              className={cn(
                "relative z-10 mt-0.5 grid size-6 place-items-center rounded-full text-[11px] font-bold",
                done && "bg-success text-on-photo",
                current && "bg-primary text-primary-foreground ring-4 ring-primary/30",
                !done && !current && "bg-muted text-muted-foreground",
              )}
            >
              {done ? "✓" : i + 1}
            </motion.span>
            <span>
              <span className={cn("block text-sm font-semibold", !done && !current && "text-muted-foreground")}>{s.label}</span>
              {current && <span className="block text-xs text-muted-foreground">{s.hint}</span>}
            </span>
            {when && (done || current) && <span className="text-[11px] text-muted-foreground">{prettyTime(when)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** 4-digit OTP shown to the customer after booking assignment to verify the partner reached the right place. */
export function LocationOtpCard({ booking, workerName }: { booking: Booking; workerName: string }) {
  const otp = booking.otp;
  const [shown, setShown] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (booking.status === "cancelled" || booking.status === "completed") return null;
  if (otp?.verified || booking.status === "in_progress") {
    return (
      <p className="mt-3 flex items-center gap-2 rounded-[22px] bg-success-soft p-4 text-sm font-semibold text-success">
        <ShieldCheck className="size-5 shrink-0" /> Right place verified with OTP. Work has started.
      </p>
    );
  }
  if (!otp) return null;

  const leftMs = Math.max(0, otp.issuedAt + OTP_TTL_MS - now);
  const expired = leftMs === 0;
  const locked = otp.attempts >= OTP_MAX_ATTEMPTS;
  const dead = expired || locked;

  return (
    <section className="mt-3 overflow-hidden rounded-[26px] bg-card shadow-card" aria-label="Location verification OTP">
      <div className="bg-honey p-4 text-brand-black">
        <p className="flex items-center gap-2 font-display text-[16px] font-extrabold">
          <KeyRound className="size-5" /> Location Verification OTP
        </p>
        <p className="mt-1 text-[13px] font-medium opacity-85">
          Give this 4-digit OTP to {workerName} only after they reach the right place at your address.
        </p>
        <div className="mt-3 flex items-center gap-2.5">
          {otp.code.split("").map((d, i) => (
            <span key={i} className="grid h-14 w-12 place-items-center rounded-2xl bg-card font-display text-[26px] font-extrabold text-foreground shadow-card">
              {shown && !dead ? d : "•"}
            </span>
          ))}
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            disabled={dead}
            aria-label={shown ? "Hide location OTP" : "Show location OTP"}
            className="ml-auto grid size-11 place-items-center rounded-full bg-brand-black text-primary outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-40"
          >
            {shown ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
      </div>
      <div className="p-4">
        <p className={cn("text-[13px] font-semibold", dead ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
          {expired
            ? "This OTP expired. Generate a new 4-digit OTP below."
            : locked
              ? "Locked after 3 wrong location attempts. Generate a new 4-digit OTP if worker is now at the right place."
              : `Waiting for ${workerName} to verify · ${OTP_MAX_ATTEMPTS - otp.attempts} of ${OTP_MAX_ATTEMPTS} tries left`}
        </p>
        <Btn
          variant={dead ? "ink" : "soft"}
          size="md"
          className="mt-3 w-full"
          disabled={asking}
          onClick={async () => {
            setAsking(true);
            await reissueOtp(booking.id);
            setShown(true);
            setAsking(false);
          }}
        >
          {asking ? "Generating..." : dead ? "Get a new 4-digit OTP" : "Generate new OTP"}
        </Btn>
      </div>
    </section>
  );
}
