import { Link } from "@tanstack/react-router";
import { Clock, MapPin, Zap } from "lucide-react";
import type { Job } from "@/lib/demo-data";
import { inr } from "@/lib/store";

const statusStyle: Record<string, string> = {
  pending: "bg-primary/25 text-foreground",
  accepted: "bg-secondary text-foreground",
  ongoing: "bg-accent/30 text-foreground",
  completed: "bg-success/15 text-success",
  cancelled: "bg-destructive/10 text-destructive",
  rejected: "bg-muted text-muted-foreground",
};

export function StatusPill({ status }: { status: string }) {
  return <span className={"rounded-full px-2.5 py-1 text-[11px] font-bold capitalize " + (statusStyle[status] ?? "")}>{status}</span>;
}

export function JobRow({ job }: { job: Job }) {
  return (
    <Link to="/jobs/$id" params={{ id: job.id }} className="block rounded-3xl bg-card p-4 shadow-soft transition-transform active:scale-[0.98]">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/25"><Zap className="h-5 w-5" /></div>
        <div className="min-w-0">
          <p className="truncate font-display font-bold">{job.title}</p>
          <p className="truncate text-xs text-muted-foreground">{job.code} · {job.customer}</p>
        </div>
        <div className="text-right">
          <p className="font-display font-extrabold">{inr(job.amount)}</p>
          <StatusPill status={job.status} />
        </div>
      </div>
      <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{job.when}</span>
        <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.area} · {job.distanceKm} km</span>
      </div>
    </Link>
  );
}
