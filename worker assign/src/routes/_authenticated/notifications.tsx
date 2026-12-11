import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell, BellOff, CheckCheck } from "lucide-react";
import { motion } from "motion/react";

import { EmptyState, ScreenHeader } from "@/components/workbee/ui";
import { prettyTime } from "@/lib/workbee/dates";
import { markAllRead, useApp } from "@/lib/workbee/store";
import type { AppNotification } from "@/lib/workbee/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — WorkBee" },
      { name: "description", content: "Updates about your WorkBee bookings and professionals." },
      { property: "og:title", content: "Notifications — WorkBee" },
      { property: "og:description", content: "Updates about your WorkBee bookings and professionals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Notifications,
});

function Body({ n }: { n: AppNotification }) {
  return (
    <>
      <span className={cn("grid size-10 place-items-center rounded-full", n.read ? "bg-secondary text-muted-foreground" : "bg-primary text-primary-foreground")}>
        <Bell className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-2">
          <span className="truncate font-display text-[15px] font-bold">{n.title}</span>
          {!n.read && <span className="size-2 shrink-0 rounded-full bg-destructive" aria-label="Unread" role="img" />}
        </span>
        <span className="mt-0.5 block text-[13px] text-muted-foreground">{n.body}</span>
        <span className="mt-1 block text-xs text-muted-foreground">{prettyTime(n.at)}</span>
      </span>
    </>
  );
}

const card = "grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-[22px] bg-card p-3.5 shadow-card";

function Notifications() {
  const { notifications } = useApp();
  const unread = notifications.some((n) => !n.read);
  return (
    <div className="pb-10">
      <ScreenHeader
        title="Notifications"
        right={
          unread && (
            <button type="button" onClick={markAllRead} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[13px] font-semibold text-honey outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
              <CheckCheck className="size-4" /> Mark all read
            </button>
          )
        }
      />
      {notifications.length === 0 ? (
        <div className="pt-8">
          <EmptyState icon={<BellOff className="size-7" />} title="Nothing new" body="Booking updates will show up here." />
        </div>
      ) : (
        <ul className="space-y-2.5 px-5 pt-2">
          {notifications.map((n, i) => (
            <motion.li key={n.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 6) * 0.04 }}>
              {n.bookingId ? (
                <Link to="/booking/$bookingId" params={{ bookingId: n.bookingId }} className={cn(card, "outline-hidden focus-visible:ring-3 focus-visible:ring-ring")}>
                  <Body n={n} />
                </Link>
              ) : (
                <div className={card}>
                  <Body n={n} />
                </div>
              )}
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
