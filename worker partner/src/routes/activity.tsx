import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader, Shell } from "@/components/wb/Shell";
import { JobRow } from "@/components/wb/JobCard";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/activity")({
  head: () => ({
    meta: [
      { title: "Activity · WorkBee Partner" },
      { name: "description", content: "Your full job history." },
      { property: "og:title", content: "Activity · WorkBee Partner" },
      { property: "og:description", content: "Your full job history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Activity,
});

const F = ["all", "pending", "accepted", "ongoing", "completed", "cancelled", "rejected"] as const;

function Activity() {
  const { jobs } = useStore();
  const [f, setF] = useState<(typeof F)[number]>("all");
  const list = f === "all" ? jobs : jobs.filter((j) => j.status === f);
  return (
    <Shell>
      <PageHeader title="Activity" />
      <div className="-mx-0 flex gap-2 overflow-x-auto px-5 pb-3">
        {F.map((x) => (
          <button key={x} onClick={() => setF(x)} className={"shrink-0 rounded-full px-4 py-2 text-sm font-semibold capitalize " + (f === x ? "bg-primary text-primary-foreground" : "bg-card shadow-soft")}>{x}</button>
        ))}
      </div>
      <div className="space-y-3 px-5">
        {list.length ? list.map((j) => <JobRow key={j.id} job={j} />) : <p className="py-10 text-center text-sm text-muted-foreground">Nothing here yet.</p>}
      </div>
    </Shell>
  );
}
