import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Bell, Briefcase, CalendarClock, ShieldCheck, Wallet } from "lucide-react";
import { PageHeader, Shell } from "@/components/wb/Shell";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications · WorkBee Partner" },
      { name: "description", content: "Job requests, reminders and payment updates." },
      { property: "og:title", content: "Notifications · WorkBee Partner" },
      { property: "og:description", content: "Job requests, reminders and payment updates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Notifications,
});

const icons = { job: Briefcase, payment: Wallet, schedule: CalendarClock, verify: ShieldCheck };

function Notifications() {
  const { notes, markAllRead } = useStore();
  const router = useRouter();
  return (
    <Shell nav={false}>
      <PageHeader title="Notifications"
        back={<button aria-label="Back" onClick={() => router.history.back()} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-card shadow-soft"><ArrowLeft className="h-5 w-5" /></button>}
        right={<button onClick={markAllRead} className="text-sm font-semibold text-accent">Mark all read</button>} />
      <div className="space-y-3 px-5">
        {notes.map((n) => {
          const I = icons[n.kind] ?? Bell;
          return (
            <div key={n.id} className={"grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-3xl p-4 " + (n.read ? "bg-card/60" : "bg-card shadow-soft")}>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/25"><I className="h-5 w-5" /></span>
              <div className="min-w-0"><p className="font-semibold">{n.title}{!n.read && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-destructive" />}</p><p className="text-sm text-muted-foreground">{n.body}</p><p className="mt-1 text-xs text-muted-foreground">{n.time}</p></div>
            </div>
          );
        })}
      </div>
    </Shell>
  );
}
