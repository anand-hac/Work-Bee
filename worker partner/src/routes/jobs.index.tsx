import { createFileRoute } from "@tanstack/react-router";
import { AnimatePresence } from "framer-motion";
import { PageHeader, Shell } from "@/components/wb/Shell";
import { RequestCard } from "@/components/wb/RequestCard";
import { JobRow } from "@/components/wb/JobCard";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/jobs/")({
  head: () => ({
    meta: [
      { title: "Jobs · WorkBee Partner" },
      { name: "description", content: "New requests and your accepted jobs." },
      { property: "og:title", content: "Jobs · WorkBee Partner" },
      { property: "og:description", content: "New requests and your accepted jobs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Jobs,
});

function Jobs() {
  const { jobs, online } = useStore();
  const pending = jobs.filter((j) => j.status === "pending");
  const active = jobs.filter((j) => j.status === "accepted" || j.status === "ongoing");
  return (
    <Shell>
      <PageHeader title="Jobs" />
      <section className="px-5">
        <h2 className="mb-3 font-display font-bold">Incoming requests ({online ? pending.length : 0})</h2>
        {online && pending.length > 0 ? (
          <div className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2">
            <AnimatePresence>{pending.map((j) => <RequestCard key={j.id} job={j} />)}</AnimatePresence>
          </div>
        ) : (
          <p className="rounded-3xl bg-card p-5 text-sm text-muted-foreground shadow-soft">{online ? "No new requests right now." : "You're offline. Go online from Home to receive requests."}</p>
        )}
      </section>
      <section className="mt-6 space-y-3 px-5">
        <h2 className="font-display font-bold">Your assignments</h2>
        {active.length ? active.map((j) => <JobRow key={j.id} job={j} />) : <p className="text-sm text-muted-foreground">Accepted jobs will appear here.</p>}
      </section>
    </Shell>
  );
}
