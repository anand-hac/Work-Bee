import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarClock, MapPin, Navigation, ReceiptText, Wrench } from "lucide-react";
import { motion } from "motion/react";

import { LocationOtpCard, StatusBadge } from "@/components/workbee/booking-bits";
import { btnClass, EmptyState } from "@/components/workbee/ui";
import { BookingWorkerCard } from "@/components/workbee/WorkerCards";
import { prettyDay } from "@/lib/workbee/dates";
import { categoryById, workerById } from "@/lib/workbee/catalog";
import { buildBill, rupees } from "@/lib/workbee/pricing";
import { useApp } from "@/lib/workbee/store";

export const Route = createFileRoute("/_authenticated/confirmed/$bookingId")({
  head: () => ({
    meta: [
      { title: "Booking confirmed — WorkBee" },
      { name: "description", content: "Your WorkBee booking is confirmed. Track your professional or view the booking." },
      { property: "og:title", content: "Booking confirmed — WorkBee" },
      { property: "og:description", content: "Your WorkBee booking is confirmed. Track your professional or view the booking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Confirmed,
});

function Confirmed() {
  const { bookingId } = Route.useParams();
  const booking = useApp().bookings.find((b) => b.id === bookingId);
  const worker = booking ? workerById(booking.workerId) : undefined;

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
  const pending = booking.status === "finding" || booking.status === "request_sent";
  const details = [
    { icon: Wrench, label: "Service", value: `${categoryById(booking.categoryId).name} · ${booking.skill}` },
    { icon: MapPin, label: "Address", value: `${booking.address.label} — ${booking.address.line}` },
    { icon: CalendarClock, label: "Date and time", value: `${prettyDay(booking.date)}, ${booking.slot}` },
    { icon: ReceiptText, label: "Estimated amount", value: rupees(buildBill(booking.estimate).total) },
  ];

  return (
    <div className="px-5 pt-10 pb-10">
      <div className="relative mx-auto grid size-28 place-items-center">
        {[0, 1].map((i) => (
          <motion.span
            key={i}
            className="absolute inset-0 rounded-full bg-success/20"
            initial={{ scale: 0.6, opacity: 0.8 }}
            animate={{ scale: 1.5 + i * 0.3, opacity: 0 }}
            transition={{ duration: 1.4, delay: 0.3 + i * 0.25, ease: "easeOut" }}
          />
        ))}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 16 }}
          className="grid size-24 place-items-center rounded-full bg-success shadow-float"
        >
          <svg viewBox="0 0 48 48" className="size-12" aria-hidden="true">
            <motion.path
              d="M12 25 L21 34 L37 15"
              fill="none"
              stroke="var(--on-photo)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.35, duration: 0.45, ease: "easeOut" }}
            />
          </svg>
        </motion.div>
      </div>

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="mt-6 text-center">
        <h1 className="text-[26px] font-extrabold">{pending ? "Request sent" : booking.status === "cancelled" ? "Booking cancelled" : "Booking confirmed"}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {pending
            ? `Waiting for ${worker.name} to accept. We will notify you as soon as they reply.`
            : booking.status === "cancelled"
              ? (booking.cancelReason ?? "This booking is no longer active.")
              : `${worker.name} accepted your request.`}
        </p>
        <div className="mt-4 inline-flex items-center gap-3 rounded-full bg-card py-2 pr-2 pl-4 shadow-card">
          <span className="text-xs text-muted-foreground">Booking ID</span>
          <span className="font-display font-extrabold tracking-wide">{booking.id}</span>
          <StatusBadge status={booking.status} />
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65 }} className="mt-7 space-y-3">
        <BookingWorkerCard worker={worker} />
        <LocationOtpCard booking={booking} workerName={worker.name} />
        <dl className="divide-y rounded-[24px] bg-card px-4 shadow-card">
          {details.map(({ icon: Icon, label, value }) => (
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
      </motion.div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.85 }} className="mt-7 space-y-3">
        <Link to="/track/$bookingId" params={params} className={btnClass("primary", "lg", "w-full")}>
          <Navigation className="size-5" /> Track Worker
        </Link>
        <div className="grid grid-cols-2 gap-3">
          <Link to="/booking/$bookingId" params={params} className={btnClass("ink", "md")}>
            View Booking
          </Link>
          <Link to="/" className={btnClass("soft", "md")}>
            Return Home
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
