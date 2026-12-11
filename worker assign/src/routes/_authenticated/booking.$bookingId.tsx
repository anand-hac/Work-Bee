import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarClock, LifeBuoy, MapPin, Navigation, ReceiptText, RotateCcw, Star, Wallet, Wrench } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";

import { BillCard, LocationOtpCard, paymentLabel, StatusBadge, Timeline } from "@/components/workbee/booking-bits";
import { BottomSheet, Btn, btnClass, Chip, EmptyState, Field, inputClass, ScreenHeader } from "@/components/workbee/ui";
import { BookingWorkerCard } from "@/components/workbee/WorkerCards";
import { prettyDay, prettyTime } from "@/lib/workbee/dates";
import { categoryById, workerById } from "@/lib/workbee/catalog";
import { buildBill, rupees } from "@/lib/workbee/pricing";
import { canCancel } from "@/lib/workbee/status";
import { addReview, cancelBooking, useApp } from "@/lib/workbee/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/booking/$bookingId")({
  head: () => ({
    meta: [
      { title: "Booking details — WorkBee" },
      { name: "description", content: "Status, professional, address, schedule and payment for your WorkBee booking." },
      { property: "og:title", content: "Booking details — WorkBee" },
      { property: "og:description", content: "Status, professional, address, schedule and payment for your WorkBee booking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: BookingDetail,
});

const REASONS = ["Plans changed", "Booked by mistake", "Found someone else", "Need a different time"];

function BookingDetail() {
  const { bookingId } = Route.useParams();
  const booking = useApp().bookings.find((b) => b.id === bookingId);
  const worker = booking ? workerById(booking.workerId) : undefined;
  const [sheet, setSheet] = useState<"cancel" | "review" | "receipt" | null>(null);
  const [reason, setReason] = useState(REASONS[0] ?? "");
  const [stars, setStars] = useState(0);
  const [text, setText] = useState("");
  const [starError, setStarError] = useState("");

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
  const params = { bookingId: booking.id };
  const live = booking.status !== "completed" && booking.status !== "cancelled";
  const paid = booking.payment.status === "paid";
  const payable = (booking.status === "in_progress" || booking.status === "completed") && booking.payment.status === "unpaid";

  return (
    <div className="pb-10">
      <ScreenHeader title="Booking details" subtitle={booking.id} right={<StatusBadge status={booking.status} />} />
      <div className="space-y-4 px-5 pt-2">
        <BookingWorkerCard
          worker={worker}
          right={
            <Link to="/worker/$workerId" params={{ workerId: worker.id }} className={btnClass("soft", "sm")}>
              Profile
            </Link>
          }
        />

        <LocationOtpCard booking={booking} workerName={worker.name} />

        {booking.status === "cancelled" ? (
          <div className="rounded-[24px] bg-danger-soft p-4">
            <p className="font-display font-bold text-destructive">Booking cancelled</p>
            <p className="mt-1 text-sm">{booking.cancelReason ?? "No reason given"}</p>
            <p className="mt-3 text-[13px] text-muted-foreground">
              <b className="text-foreground">Refund status:</b> no payment was taken for this booking, so nothing is owed back.
            </p>
          </div>
        ) : (
          <section className="rounded-[24px] bg-card p-4 shadow-card" aria-label="Job progress">
            <h2 className="mb-4 text-[15px] font-bold">Job progress</h2>
            <Timeline booking={booking} />
          </section>
        )}

        <dl className="divide-y rounded-[24px] bg-card px-4 shadow-card">
          {[
            { icon: Wrench, label: "Service", value: `${categoryById(booking.categoryId).name} · ${booking.skill}` },
            { icon: ReceiptText, label: "Work", value: booking.description },
            ...(booking.instructions ? [{ icon: ReceiptText, label: "Instructions", value: booking.instructions }] : []),
            { icon: MapPin, label: "Address", value: `${booking.address.label} — ${booking.address.line}` },
            { icon: CalendarClock, label: "Date and time", value: `${prettyDay(booking.date)}, ${booking.slot}` },
            { icon: Wallet, label: "Payment", value: paymentLabel(booking) },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 py-3.5">
              <span className="grid size-9 place-items-center rounded-full bg-accent text-honey">
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-semibold break-words">{value}</dd>
              </div>
            </div>
          ))}
        </dl>

        {booking.status !== "cancelled" && <BillCard booking={booking} />}

        {booking.review && (
          <div className="rounded-[24px] bg-card p-4 shadow-card">
            <p className="text-xs text-muted-foreground">Your review</p>
            <p className="mt-1 flex gap-0.5" aria-label={`${booking.review.rating} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} className={cn("size-4", n <= (booking.review?.rating ?? 0) ? "fill-gold text-gold" : "text-border")} />
              ))}
            </p>
            {booking.review.text && <p className="mt-2 text-sm">{booking.review.text}</p>}
          </div>
        )}

        <div className="space-y-3 pt-1">
          {live && (
            <Link to="/track/$bookingId" params={params} className={btnClass("primary", "lg", "w-full")}>
              <Navigation className="size-5" /> Track Worker
            </Link>
          )}
          {payable && (
            <Link to="/pay/$bookingId" params={params} className={btnClass("primary", "lg", "w-full")}>
              <Wallet className="size-5" /> Pay {rupees(buildBill(booking.estimate).total)}
            </Link>
          )}
          <div className="grid grid-cols-2 gap-3">
            {paid && (
              <Btn variant="ink" size="md" onClick={() => setSheet("receipt")}>
                <ReceiptText className="size-4" /> Receipt
              </Btn>
            )}
            {booking.status === "completed" && !booking.review && (
              <Btn variant="ink" size="md" onClick={() => setSheet("review")}>
                <Star className="size-4" /> Rate work
              </Btn>
            )}
            {!live && (
              <Link to="/assign/$workerId" params={{ workerId: worker.id }} className={btnClass("soft", "md")}>
                <RotateCcw className="size-4" /> Book again
              </Link>
            )}
            <Link to="/support" className={btnClass("soft", "md")}>
              <LifeBuoy className="size-4" /> Get help
            </Link>
            {canCancel(booking.status) && (
              <Btn variant="danger" size="md" onClick={() => setSheet("cancel")}>
                Cancel booking
              </Btn>
            )}
          </div>
        </div>
      </div>

      <BottomSheet
        open={sheet === "cancel"}
        onOpenChange={(o) => !o && setSheet(null)}
        title="Cancel this booking?"
        description={`${worker.name} will be told the visit is off.`}
        footer={
          <>
            <Btn variant="soft" className="flex-1" onClick={() => setSheet(null)}>
              Keep booking
            </Btn>
            <Btn
              variant="danger"
              className="flex-1"
              onClick={() => {
                setSheet(null);
                void cancelBooking(booking.id, reason).then((ok) => ok && toast("Booking cancelled"));
              }}
            >
              Cancel booking
            </Btn>
          </>
        }
      >
        <div className="flex flex-wrap gap-2" role="group" aria-label="Reason">
          {REASONS.map((r) => (
            <Chip key={r} active={reason === r} onClick={() => setReason(r)}>
              {r}
            </Chip>
          ))}
        </div>
      </BottomSheet>

      <BottomSheet
        open={sheet === "review"}
        onOpenChange={(o) => !o && setSheet(null)}
        title={`How was ${worker.name.split(" ")[0]}'s work?`}
        footer={
          <Btn
            className="w-full"
            onClick={() => {
              if (stars === 0) {
                setStarError("Tap a star to rate the work.");
                return;
              }
              setSheet(null);
              void addReview(booking.id, stars, text.trim()).then((ok) => ok && toast.success("Thanks for your review"));
            }}
          >
            Submit review
          </Btn>
        }
      >
        <Field group label="Your rating" error={starError}>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <motion.button
                key={n}
                type="button"
                whileTap={{ scale: 0.8 }}
                aria-label={`${n} star${n > 1 ? "s" : ""}`}
                aria-pressed={stars === n}
                onClick={() => {
                  setStars(n);
                  setStarError("");
                }}
                className="rounded-full outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
              >
                <Star className={cn("size-10", n <= stars ? "fill-gold text-gold" : "text-border")} />
              </motion.button>
            ))}
          </div>
        </Field>
        <div className="mt-4">
          <Field label="Anything to add? (optional)">
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={300} className={cn(inputClass, "resize-none")} />
          </Field>
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === "receipt"} onOpenChange={(o) => !o && setSheet(null)} title="Receipt">
        <div className="relative overflow-hidden rounded-[24px] bg-card p-4 shadow-card">
          <p className="text-xs text-muted-foreground">Booking {booking.id}</p>
          <p className="mt-1 font-display text-[17px] font-bold">{paymentLabel(booking)}</p>
          {booking.payment.at && <p className="text-[13px] text-muted-foreground">{prettyTime(booking.payment.at)}</p>}
        </div>
        <div className="mt-3">
          <BillCard booking={booking} />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">This is a payment summary, not a tax invoice.</p>
      </BottomSheet>
    </div>
  );
}
