import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarX2 } from "lucide-react";
import { motion } from "motion/react";

import { StatusBadge } from "@/components/workbee/booking-bits";
import { btnClass, EmptyState, Photo } from "@/components/workbee/ui";
import { prettyDay } from "@/lib/workbee/dates";
import { workerById } from "@/lib/workbee/catalog";
import { tabOf, type BookingTab } from "@/lib/workbee/status";
import { useApp } from "@/lib/workbee/store";

const TABS: { id: BookingTab; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "ongoing", label: "Ongoing" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

interface BookingsSearch {
  tab?: string;
}

export const Route = createFileRoute("/_authenticated/bookings")({
  validateSearch: (s: Record<string, unknown>): BookingsSearch => {
    const tab = s["tab"];
    return typeof tab === "string" ? { tab } : {};
  },
  head: () => ({
    meta: [
      { title: "Your bookings — WorkBee" },
      { name: "description", content: "Upcoming, ongoing, completed and cancelled WorkBee bookings." },
      { property: "og:title", content: "Your bookings — WorkBee" },
      { property: "og:description", content: "Upcoming, ongoing, completed and cancelled WorkBee bookings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Bookings,
});

function Bookings() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { bookings } = useApp();
  const tab = TABS.find((t) => t.id === search.tab)?.id ?? "upcoming";
  const list = bookings.filter((b) => tabOf(b.status) === tab);

  return (
    <div className="pb-32">
      <h1 className="px-5 pt-4 text-[26px] font-extrabold">Bookings</h1>
      <div role="tablist" aria-label="Booking status" className="sticky top-0 z-20 mt-3 flex bg-background/92 px-5 backdrop-blur-md">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => navigate({ to: ".", search: { tab: t.id }, replace: true })}
            className={`relative flex-1 py-3 text-[13px] font-semibold outline-hidden focus-visible:ring-3 focus-visible:ring-ring ${tab === t.id ? "text-foreground" : "text-muted-foreground"}`}
          >
            {t.label}
            {tab === t.id && <motion.span layoutId="bookings-tab" className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-primary" />}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {list.length === 0 ? (
          <EmptyState
            icon={<CalendarX2 className="size-7" />}
            title={`Nothing ${tab} yet`}
            body="Bookings in this state will show up here."
            action={<Link to="/explore" className={btnClass("primary", "md")}>Find a professional</Link>}
          />
        ) : (
          <ul className="space-y-3 px-5">
            {list.map((b) => {
              const worker = workerById(b.workerId);
              return (
                <motion.li key={b.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <Link
                    to="/booking/$bookingId"
                    params={{ bookingId: b.id }}
                    className="grid grid-cols-[auto_minmax(0,1fr)] gap-3.5 rounded-[24px] bg-card p-3.5 shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    {worker && <Photo src={worker.photo} alt={worker.name} className="size-16 rounded-2xl object-top" />}
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-display text-[15px] font-bold">{worker?.name ?? "Professional"}</p>
                        <StatusBadge status={b.status} className="shrink-0" />
                      </div>
                      <p className="truncate text-[13px] text-muted-foreground">{b.skill}</p>
                      <p className="mt-1 text-[13px] font-medium">
                        {prettyDay(b.date)}, {b.slot}
                      </p>
                      <p className="text-xs text-muted-foreground">{b.id}</p>
                    </div>
                  </Link>
                </motion.li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
