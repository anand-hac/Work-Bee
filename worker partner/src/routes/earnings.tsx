import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Download, Landmark } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader, Shell } from "@/components/wb/Shell";
import { Counter } from "@/components/wb/Counter";
import { inr, useStore } from "@/lib/store";
import { COMMISSION, computeWeeklyEarnings } from "@/lib/demo-data";

export const Route = createFileRoute("/earnings")({
  head: () => ({
    meta: [
      { title: "Earnings · WorkBee Partner" },
      { name: "description", content: "Your earnings, commission breakdown and payouts." },
      { property: "og:title", content: "Earnings · WorkBee Partner" },
      { property: "og:description", content: "Your earnings, commission breakdown and payouts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Earnings,
});

const FILTERS = ["Today", "This week", "This month"] as const;

function Earnings() {
  const { jobs } = useStore();
  const [f, setF] = useState<(typeof FILTERS)[number]>("This week");
  const done = jobs.filter((j) => j.status === "completed");
  const gross = done.reduce((s, j) => s + j.amount, 0);
  const net = gross * (1 - COMMISSION);
  const weekly = computeWeeklyEarnings(jobs);
  const maxBar = Math.max(500, ...weekly.map((w) => w.v));
  const pts = weekly.map((w, i) => `${(i / (weekly.length - 1)) * 300 + 10},${120 - (w.v / maxBar) * 100}`).join(" ");
  const csv = () => {
    const rows = [["Job ID", "Service", "Date", "Gross", "Commission", "Net", "Status"], ...done.map((j) => [j.id, j.title, j.when, j.amount, j.amount * COMMISSION, j.amount * (1 - COMMISSION), "Awaiting confirmation"])];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "workbee-earnings.csv"; a.click();
  };
  return (
    <Shell>
      <PageHeader title="Earnings" right={<button onClick={csv} aria-label="Download earnings" className="flex h-11 w-11 items-center justify-center rounded-2xl bg-card shadow-soft"><Download className="h-5 w-5" /></button>} />
      <div className="space-y-5 px-5">
        <section className="rounded-[28px] bg-charcoal p-5">
          <p className="text-sm text-card/70">Net earnings</p>
          <p className="font-display text-4xl font-extrabold text-primary"><Counter value={net} prefix="₹" /></p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-card/10 p-3"><p className="text-xs text-card/60">This month</p><p className="font-display text-lg font-bold text-card">{inr(net)}</p></div>
            <div className="rounded-2xl bg-card/10 p-3"><p className="text-xs text-card/60">Available balance</p><p className="font-display text-lg font-bold text-card">₹0</p><p className="text-[10px] text-card/50">Pending confirmation</p></div>
          </div>
        </section>
        <div className="flex gap-2">
          {FILTERS.map((x) => (
            <button key={x} onClick={() => setF(x)} className={"rounded-full px-4 py-2 text-sm font-semibold " + (f === x ? "bg-primary text-primary-foreground" : "bg-card shadow-soft")}>{x}</button>
          ))}
        </div>
        <section className="rounded-[28px] bg-card p-4 shadow-soft">
          <svg viewBox="0 0 320 130" className="w-full" role="img" aria-label="Earnings chart">
            <motion.polyline key={f} points={pts} className="fill-none stroke-accent" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1 }} />
          </svg>
          <div className="flex justify-between px-1 text-[10px] text-muted-foreground">{weekly.map((w) => <span key={w.d}>{w.d}</span>)}</div>
        </section>
        <section>
          <h2 className="mb-3 font-display font-bold">Transactions</h2>
          <div className="space-y-3">
            {done.map((j, i) => (
              <motion.div key={j.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="rounded-3xl bg-card p-4 shadow-soft">
                <div className="flex justify-between"><p className="font-display font-bold">{j.title}</p><p className="font-display font-extrabold">{inr(j.amount * (1 - COMMISSION))}</p></div>
                <p className="text-xs text-muted-foreground">{j.id} · {j.when}</p>
                <div className="mt-2 flex justify-between text-xs"><span>Gross {inr(j.amount)} · Fee {inr(j.amount * COMMISSION)}</span><span className="font-semibold text-warning">Awaiting confirmation</span></div>
              </motion.div>
            ))}
            {done.length === 0 && <p className="text-sm text-muted-foreground">No completed jobs yet.</p>}
          </div>
        </section>
        <button onClick={() => toast("Payouts open once payments are connected")} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sun py-4 font-display font-extrabold text-charcoal"><Landmark className="h-5 w-5" />Request payout</button>
      </div>
    </Shell>
  );
}
