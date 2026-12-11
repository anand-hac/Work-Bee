import { motion, AnimatePresence } from "framer-motion";
import { Check, Clock, MapPin, X, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import type { Job } from "@/lib/demo-data";
import { inr, useStore } from "@/lib/store";

const REASONS = ["Too far away", "Not available at that time", "Outside my skills", "Other"];

export function RequestCard({ job }: { job: Job }) {
  const { respond } = useStore();
  const [left, setLeft] = useState(90);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  const accept = async () => {
    setBusy(true);
    const r = await respond(job.id, true);
    setBusy(false);
    if (!r.ok) return void toast.error(r.error);
    toast.success(`Job ${job.code} accepted`, { description: `Added to your upcoming jobs` });
  };
  const reject = async (reason: string) => {
    setSheet(false);
    const r = await respond(job.id, false, reason);
    if (!r.ok) return void toast.error(r.error);
    toast(`Request declined`, { description: reason });
  };
  const pct = (left / 90) * 100;
  return (
    <>
      <motion.article layout initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -80, opacity: 0 }}
        className="w-[300px] shrink-0 snap-start rounded-3xl bg-card p-4 shadow-soft">
        <div className="flex items-start justify-between">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sun"><Zap className="h-6 w-6" /></div>
          <div className="text-right">
            <p className="text-[11px] font-semibold text-muted-foreground">Respond in</p>
            <p className={"font-display text-lg font-extrabold " + (left < 20 ? "text-destructive" : "")}>{left}s</p>
          </div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <motion.div className="h-full bg-accent" animate={{ width: pct + "%" }} transition={{ ease: "linear", duration: 1 }} />
        </div>
        <Link to="/jobs/$id" params={{ id: job.id }}>
          <p className="mt-3 text-xs font-semibold text-muted-foreground">{job.customer} · {job.category}</p>
          <h3 className="font-display text-lg font-bold leading-tight">{job.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{job.description}</p>
        </Link>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.area} · {job.distanceKm} km</span>
          <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{job.when}</span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <p className="font-display text-2xl font-extrabold">{inr(job.amount)}</p>
          <div className="flex gap-2">
            <button aria-label="Reject job" onClick={() => setSheet(true)} disabled={left === 0}
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-muted disabled:opacity-40"><X className="h-5 w-5" /></button>
            <button onClick={accept} disabled={busy || left === 0}
              className="flex h-11 items-center gap-1.5 rounded-2xl bg-charcoal px-4 font-semibold text-primary disabled:opacity-50">
              <Check className="h-4 w-4" />{busy ? "Accepting…" : "Accept"}
            </button>
          </div>
        </div>
      </motion.article>
      <AnimatePresence>
        {sheet && (
          <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSheet(false)}>
            <motion.div initial={{ y: 300 }} animate={{ y: 0 }} exit={{ y: 300 }} transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="w-full max-w-[440px] rounded-t-[28px] bg-card p-6 pb-10" onClick={(e) => e.stopPropagation()}>
              <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-muted" />
              <h3 className="font-display text-xl font-bold">Why are you declining?</h3>
              <p className="text-sm text-muted-foreground">Optional — helps us send better requests.</p>
              <div className="mt-4 grid gap-2">
                {REASONS.map((r) => (
                  <button key={r} onClick={() => reject(r)} className="rounded-2xl bg-muted px-4 py-3 text-left font-medium">{r}</button>
                ))}
                <button onClick={() => reject("No reason given")} className="py-2 text-sm font-semibold text-muted-foreground">Skip</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
