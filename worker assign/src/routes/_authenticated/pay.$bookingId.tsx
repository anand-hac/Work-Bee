import { createFileRoute, Link } from "@tanstack/react-router";
import { Banknote, Building2, Check, CircleCheck, CreditCard, Loader2, ReceiptText, Smartphone } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

import { BillCard } from "@/components/workbee/booking-bits";
import { Btn, btnClass, EmptyState, ScreenHeader, StickyBar } from "@/components/workbee/ui";
import { BookingWorkerCard } from "@/components/workbee/WorkerCards";
import { workerById } from "@/lib/workbee/catalog";
import { prettyTime } from "@/lib/workbee/dates";
import { buildBill, rupees } from "@/lib/workbee/pricing";
import { chooseCash, useApp } from "@/lib/workbee/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/pay/$bookingId")({
  head: () => ({
    meta: [
      { title: "Payment — WorkBee" },
      { name: "description", content: "See the full bill for your WorkBee booking and choose how to pay." },
      { property: "og:title", content: "Payment — WorkBee" },
      { property: "og:description", content: "See the full bill for your WorkBee booking and choose how to pay." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Pay,
});

/** Online methods are listed but switched off until Razorpay is connected. */
const ONLINE = [
  { label: "UPI", icon: Smartphone },
  { label: "Google Pay", icon: Smartphone },
  { label: "PhonePe", icon: Smartphone },
  { label: "Credit or debit card", icon: CreditCard },
  { label: "Net banking", icon: Building2 },
];

function Pay() {
  const { bookingId } = Route.useParams();
  const booking = useApp().bookings.find((b) => b.id === bookingId);
  const worker = booking ? workerById(booking.workerId) : undefined;
  const [saving, setSaving] = useState(false);

  if (!booking || !worker) {
    return (
      <div className="pt-24">
        <EmptyState
          icon={<ReceiptText className="size-7" />}
          title="Booking not found"
          body="It may have been removed."
          action={<Link to="/bookings" className={btnClass("primary", "md")}>Go to bookings</Link>}
        />
      </div>
    );
  }
  const total = buildBill(booking.estimate).total;
  const params = { bookingId: booking.id };
  const open = booking.status === "in_progress" || booking.status === "completed";

  if (booking.payment.status !== "unpaid") {
    const paid = booking.payment.status === "paid";
    return (
      <div className="px-5 pt-12 pb-10 text-center">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
          className={cn("mx-auto grid size-24 place-items-center rounded-full shadow-card", paid ? "bg-success text-on-photo" : "bg-accent text-honey")}
        >
          {paid ? <CircleCheck className="size-12" /> : <Banknote className="size-11" />}
        </motion.div>
        <h1 className="mt-6 text-[24px] font-extrabold">{paid ? "Payment received" : "Cash on completion chosen"}</h1>
        <p className="mx-auto mt-2 max-w-[30ch] text-sm text-muted-foreground">
          {paid
            ? `WorkBee has recorded your payment of ${rupees(total)}.`
            : `Pay ${rupees(total)} in cash to ${worker.name} when the work is done. It shows as paid once that is confirmed.`}
        </p>
        <dl className="mt-6 rounded-[24px] bg-card p-4 text-left shadow-card">
          {[
            ["Booking", booking.id],
            ["Method", "Cash"],
            ...(booking.payment.at ? [["Received", prettyTime(booking.payment.at)]] : []),
            ["Amount", rupees(total)],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between py-1.5 text-sm">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Link to="/booking/$bookingId" params={params} className={btnClass("ink", "md")}>
            View booking
          </Link>
          <Link to="/" className={btnClass("soft", "md")}>
            Return home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-32">
      <ScreenHeader title="Payment" subtitle={booking.id} />
      <div className="space-y-4 px-5 pt-2">
        <BookingWorkerCard worker={worker} note={booking.skill} />
        <BillCard booking={booking} />

        {!open ? (
          <p className="rounded-[22px] bg-card p-4 text-sm text-muted-foreground shadow-card">
            Payment opens once the work has started.{" "}
            <Link to="/track/$bookingId" params={params} className="font-semibold text-honey">
              Track this booking
            </Link>
          </p>
        ) : (
          <div className="space-y-2.5">
            <h2 className="text-[15px] font-bold">How would you like to pay?</h2>
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[22px] bg-card p-3.5 shadow-card ring-2 ring-primary">
              <span className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
                <Banknote className="size-5" />
              </span>
              <span>
                <span className="block font-display text-[15px] font-bold">Cash on completion</span>
                <span className="block text-xs text-muted-foreground">Pay {worker.name.split(" ")[0]} directly when the work is done</span>
              </span>
              <span className="grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-4" />
              </span>
            </div>
            <p className="pt-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Online payment · coming soon</p>
            <ul className="divide-y rounded-[22px] bg-card px-3.5 opacity-55 shadow-card" aria-label="Payment methods not available yet">
              {ONLINE.map(({ label, icon: Icon }) => (
                <li key={label} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 py-3">
                  <span className="grid size-9 place-items-center rounded-full bg-secondary text-muted-foreground">
                    <Icon className="size-4" />
                  </span>
                  <span className="text-sm font-semibold">{label}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {open && (
        <StickyBar>
          <Btn
            className="w-full"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              await chooseCash(booking.id);
              setSaving(false);
            }}
          >
            {saving ? (
              <>
                <Loader2 className="size-5 animate-spin" /> Saving…
              </>
            ) : (
              `Pay ${rupees(total)} in cash`
            )}
          </Btn>
        </StickyBar>
      )}
    </div>
  );
}
