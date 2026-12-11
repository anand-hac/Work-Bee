import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Hourglass, Navigation, ReceiptText, Wallet } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";

import { LocationOtpCard, StatusBadge, Timeline } from "@/components/workbee/booking-bits";
import { btnClass, EmptyState, IconBtn, Photo, Rating, Verified } from "@/components/workbee/ui";
import { WbMap } from "@/components/workbee/WbMap";
import { workerById } from "@/lib/workbee/catalog";
import { distanceKm, formatKm } from "@/lib/workbee/geo";
import { stageIndex, TRACK_STAGES } from "@/lib/workbee/status";
import { refreshLive, useApp } from "@/lib/workbee/store";

export const Route = createFileRoute("/_authenticated/track/$bookingId")({
  head: () => ({
    meta: [
      { title: "Track worker — WorkBee" },
      { name: "description", content: "Follow the progress of your WorkBee booking and verify your professional's arrival." },
      { property: "og:title", content: "Track worker — WorkBee" },
      { property: "og:description", content: "Follow the progress of your WorkBee booking and verify your professional's arrival." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Track,
});

function Track() {
  const { bookingId } = Route.useParams();
  const router = useRouter();
  const booking = useApp().bookings.find((b) => b.id === bookingId);
  const worker = booking ? workerById(booking.workerId) : undefined;

  // Check for updates more often while this screen is open.
  useEffect(() => {
    const timer = setInterval(() => void refreshLive(), 4000);
    return () => clearInterval(timer);
  }, []);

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

  const status = booking.status;
  const stage = TRACK_STAGES[stageIndex(status)];
  const pending = status === "finding" || status === "request_sent";
  const arrived = stageIndex(status) >= stageIndex("arrived");

  return (
    <div>
      <div className="sticky top-0 z-0 h-[42dvh]">
        <WbMap
          className="size-full"
          center={booking.address}
          zoom={13}
          route={[
            [worker.lng, worker.lat],
            [booking.address.lng, booking.address.lat],
          ]}
          markers={[
            { id: "me", lat: booking.address.lat, lng: booking.address.lng, kind: "customer", label: "Your address" },
            ...(arrived ? [] : [{ id: "worker", lat: worker.lat, lng: worker.lng, kind: "moving" as const, photo: worker.photo, label: `${worker.name}'s base` }]),
          ]}
        />
        <div className="absolute inset-x-4 top-4">
          <IconBtn label="Go back" onClick={() => router.history.back()}>
            <ArrowLeft className="size-5" />
          </IconBtn>
        </div>
      </div>

      <div className="relative z-10 -mt-7 min-h-[62dvh] rounded-t-[30px] bg-background px-5 pt-3 pb-10 shadow-float">
        <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-border" />
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Booking {booking.id}</p>
            <AnimatePresence mode="wait">
              <motion.h1 key={status} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="truncate text-[22px] font-extrabold">
                {status === "cancelled" ? "Booking cancelled" : (stage?.label ?? "")}
              </motion.h1>
            </AnimatePresence>
            <p className="text-[13px] text-muted-foreground">{status === "cancelled" ? booking.cancelReason : stage?.hint}</p>
          </div>
          <StatusBadge status={status} className="shrink-0" />
        </div>

        <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-[24px] bg-card p-3 shadow-card">
          <Photo src={worker.photo} alt={worker.name} className="size-16 rounded-2xl object-top" />
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <p className="truncate font-display text-[16px] font-bold">{worker.name}</p>
              {worker.verified && <Verified />}
            </div>
            <p className="truncate text-[13px] text-muted-foreground">{worker.profession}</p>
            <Rating value={worker.rating} count={worker.reviewCount} className="text-xs" />
          </div>
        </div>

        {pending && (
          <p className="mt-3 flex items-center gap-2.5 rounded-[22px] bg-accent p-4 text-sm font-medium">
            <Hourglass className="size-5 shrink-0 text-honey" />
            Waiting for {worker.name} to accept. This screen updates by itself.
          </p>
        )}

        {!pending && !arrived && status !== "cancelled" && (
          <div className="mt-3 rounded-[22px] bg-brand-black p-4 text-on-photo">
            <p className="text-xs opacity-70">From {worker.name.split(" ")[0]}'s base to your address</p>
            <p className="font-display text-[24px] font-extrabold text-primary">{formatKm(distanceKm(worker, booking.address))}</p>
            <p className="text-[11px] opacity-60">Straight-line distance. Live location is not shared yet, so progress shows in the steps below.</p>
          </div>
        )}

        <LocationOtpCard booking={booking} workerName={worker.name} />

        <section className="mt-4 rounded-[24px] bg-card p-4 shadow-card" aria-label="Tracking stages">
          <h2 className="mb-4 text-[15px] font-bold">Progress</h2>
          <Timeline booking={booking} />
        </section>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link to="/booking/$bookingId" params={{ bookingId: booking.id }} className={btnClass("soft", "md")}>
            <Navigation className="size-4" /> View booking
          </Link>
          {(status === "in_progress" || status === "completed") && booking.payment.status === "unpaid" ? (
            <Link to="/pay/$bookingId" params={{ bookingId: booking.id }} className={btnClass("primary", "md")}>
              <Wallet className="size-4" /> Pay now
            </Link>
          ) : (
            <Link to="/" className={btnClass("soft", "md")}>
              Home
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
