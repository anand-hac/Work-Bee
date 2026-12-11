import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, Lock, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { StatusBadge } from "@/components/workbee/booking-bits";
import { Btn, btnClass, Chip, EmptyState, inputClass, ScreenHeader } from "@/components/workbee/ui";
import { workerById } from "@/lib/workbee/catalog";
import { prettyDay } from "@/lib/workbee/dates";
import { listOpsJobs, opsAdvance, opsMarkPaid, opsRespond, opsVerifyArrival, type OpsJob } from "@/lib/workbee/ops";
import { rupees } from "@/lib/workbee/pricing";
import { nextStatus, STATUS_LABEL } from "@/lib/workbee/status";
import { useApp } from "@/lib/workbee/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/ops")({
  head: () => ({
    meta: [
      { title: "Operations desk — WorkBee" },
      { name: "description", content: "Accept requests, move jobs forward, check arrival codes and confirm payments." },
      { property: "og:title", content: "Operations desk — WorkBee" },
      { property: "og:description", content: "Accept requests, move jobs forward, check arrival codes and confirm payments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Ops,
});

const CODE_RESULT: Record<string, string> = {
  wrong: "Wrong code.",
  locked: "Too many wrong tries. The customer must get a new code.",
  expired: "The code expired. The customer must get a new one.",
};

function Ops() {
  const { isAdmin } = useApp();
  const [jobs, setJobs] = useState<OpsJob[] | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [working, setWorking] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setJobs(await listOpsJobs());
    } catch {
      toast.error("Could not load jobs.");
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    void load();
    const timer = setInterval(() => void load(), 15000);
    return () => clearInterval(timer);
  }, [isAdmin, load]);

  if (!isAdmin) {
    return (
      <div>
        <ScreenHeader title="Operations desk" />
        <div className="pt-10">
          <EmptyState
            icon={<Lock className="size-7" />}
            title="Staff only"
            body="This screen is for WorkBee staff with the admin role."
            action={<Link to="/" className={btnClass("primary", "md")}>Back to home</Link>}
          />
        </div>
      </div>
    );
  }

  const run = async (id: string, action: () => Promise<unknown>, done: string) => {
    setWorking(id);
    try {
      const res = await action();
      if (typeof res === "string" && CODE_RESULT[res]) toast.error(CODE_RESULT[res]);
      else toast.success(done);
    } catch {
      toast.error("That did not work. Refresh and try again.");
    }
    await load();
    setWorking(null);
  };

  const list = (jobs ?? []).filter((j) => showAll || (j.status !== "cancelled" && !(j.status === "completed" && j.paymentStatus === "paid")));

  return (
    <div className="pb-10">
      <ScreenHeader
        title="Operations desk"
        subtitle="Act on behalf of professionals"
        right={
          <button type="button" aria-label="Refresh jobs" onClick={() => void load()} className="grid size-10 place-items-center rounded-full bg-card shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
            <RefreshCw className="size-4" />
          </button>
        }
      />
      <div className="flex gap-2 px-5">
        <Chip active={!showAll} onClick={() => setShowAll(false)}>
          Needs action
        </Chip>
        <Chip active={showAll} onClick={() => setShowAll(true)}>
          All jobs
        </Chip>
      </div>
      {jobs === null ? (
        <p className="px-5 pt-8 text-center text-sm text-muted-foreground">Loading jobs…</p>
      ) : list.length === 0 ? (
        <div className="pt-8">
          <EmptyState icon={<ClipboardList className="size-7" />} title="Nothing waiting" body="New customer requests will appear here." />
        </div>
      ) : (
        <ul className="space-y-3 px-5 pt-4">
          {list.map((j) => {
            const worker = workerById(j.workerId);
            const off = working === j.id;
            return (
              <li key={j.id} className="rounded-[24px] bg-card p-4 shadow-card">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-display text-[15px] font-extrabold">{j.id}</p>
                  <StatusBadge status={j.status} />
                </div>
                <p className="mt-1.5 text-sm font-semibold">
                  {worker?.name ?? j.workerId} · {j.skill}
                </p>
                <p className="text-[13px] text-muted-foreground">
                  {j.customer} · {prettyDay(j.date)}, {j.slot}
                </p>
                <p className="mt-1 text-[13px] text-muted-foreground">{j.address}</p>
                <p className="mt-1 line-clamp-2 text-[13px]">{j.description}</p>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {rupees(j.estimate)} estimate · payment {j.paymentStatus.replace("_", " ")}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {j.status === "request_sent" && (
                    <>
                      <Btn size="sm" disabled={off} onClick={() => run(j.id, () => opsRespond(j.id, true), "Request accepted")}>
                        Accept
                      </Btn>
                      <Btn size="sm" variant="danger" disabled={off} onClick={() => run(j.id, () => opsRespond(j.id, false), "Request declined")}>
                        Decline
                      </Btn>
                    </>
                  )}
                  {j.status !== "request_sent" && nextStatus(j.status) && (
                    <Btn size="sm" variant="ink" disabled={off} onClick={() => run(j.id, () => opsAdvance(j.id), "Job updated")}>
                      Mark “{STATUS_LABEL[nextStatus(j.status) ?? j.status]}”
                    </Btn>
                  )}
                  {(j.status === "in_progress" || j.status === "completed") && j.paymentStatus !== "paid" && (
                    <Btn size="sm" variant="soft" disabled={off} onClick={() => run(j.id, () => opsMarkPaid(j.id), "Payment recorded")}>
                      Cash received
                    </Btn>
                  )}
                </div>
                {j.status === "verifying" && (
                  <form
                    className="mt-3 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const code = codes[j.id] ?? "";
                      if (!/^\d{4}$/.test(code)) {
                        toast.error("Enter the customer's 4-digit code.");
                        return;
                      }
                      void run(j.id, () => opsVerifyArrival(j.id, code), "Arrival verified, work started");
                      setCodes((c) => ({ ...c, [j.id]: "" }));
                    }}
                  >
                    <input
                      value={codes[j.id] ?? ""}
                      onChange={(e) => setCodes((c) => ({ ...c, [j.id]: e.target.value.replace(/\D/g, "").slice(0, 4) }))}
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={`Arrival code for ${j.id}`}
                      placeholder="Customer's code"
                      className={cn(inputClass, "bg-secondary py-2.5 shadow-none")}
                    />
                    <Btn type="submit" size="sm" className="h-auto shrink-0" disabled={off}>
                      Verify
                    </Btn>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
