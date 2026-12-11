import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, Clock, KeyRound, MapPin, MessageCircle, Navigation, PartyPopper, Send, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Shell } from "@/components/wb/Shell";
import { StatusPill } from "@/components/wb/JobCard";
import { JobMap } from "@/components/wb/JobMap";
import { inr, useStore } from "@/lib/store";
import { COMMISSION, STEPS } from "@/lib/demo-data";

export const Route = createFileRoute("/jobs/$id")({
  head: () => ({
    meta: [
      { title: "Job details · WorkBee Partner" },
      { name: "description", content: "Job details, route and progress." },
      { property: "og:title", content: "Job details · WorkBee Partner" },
      { property: "og:description", content: "Job details, route and progress." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JobDetail,
  notFoundComponent: () => <div className="p-10 text-center">Job not found. <Link to="/jobs" className="font-semibold underline">Back to jobs</Link></div>,
  errorComponent: () => <div className="p-10 text-center">This job couldn't load.</div>,
});

function JobDetail() {
  const { id } = Route.useParams();
  const router = useRouter();
  const { jobs, advance, verify: verifyOtp } = useStore();
  const [busy, setBusy] = useState(false);
  const job = jobs.find((j) => j.id === id);
  const [otp, setOtp] = useState("");
  const [tries, setTries] = useState(0);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [chat, setChat] = useState(false);
  const [msgs, setMsgs] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  if (!job) return <div className="p-10 text-center">Job not found. <Link to="/jobs" className="font-semibold underline">Back to jobs</Link></div>;
  const s = job.step;
  const attemptsUsed = Math.max(tries, job.otpAttempts ?? 0);
  const maps = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(job.address)}`;
  const inFlow = job.status === "accepted" || job.status === "ongoing" || job.status === "completed";

  const verify = async () => {
    if (attemptsUsed >= 3 || otp.length !== 4) return;
    setBusy(true);
    setVerifyError(null);
    const r = await verifyOtp(job.id, otp);
    setBusy(false);
    setOtp("");
    if (r.ok) {
      toast.success("Right place verified! Customer OTP matched.");
      return;
    }
    setTries((prev) => prev + 1);
    const errMsg = r.error || "Wrong place or incorrect 4-digit OTP. Ask customer for their code.";
    setVerifyError(errMsg);
    toast.error(errMsg);
  };
  const go = async (to: number, msg?: string, note?: string) => {
    setBusy(true);
    const r = await advance(job.id, to, note);
    setBusy(false);
    if (!r.ok) return void toast.error(r.error);
    if (msg) toast(msg);
  };

  const fallbackPreview = (
    <svg viewBox="0 0 360 170" className="w-full" role="img" aria-label="Route preview to customer">
      <defs><pattern id="g" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" className="fill-none stroke-border" /></pattern></defs>
      <rect width="360" height="170" fill="url(#g)" />
      <motion.path d="M50 130 C 120 130, 110 50, 190 70 S 280 40, 310 45" className="fill-none stroke-charcoal" strokeWidth="4" strokeDasharray="1 0" strokeLinecap="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4 }} />
      <circle cx="50" cy="130" r="14" className="fill-primary/40"><animate attributeName="r" values="8;18;8" dur="2s" repeatCount="indefinite" /></circle>
      <circle cx="50" cy="130" r="7" className="fill-charcoal" />
      <circle cx="310" cy="45" r="9" className="fill-accent stroke-card" strokeWidth="3" />
    </svg>
  );

  return (
    <Shell nav={false}>
      <div className="flex items-center gap-3 px-5 pt-5">
        <button aria-label="Back" onClick={() => router.history.back()} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-card shadow-soft"><ArrowLeft className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">Booking {job.code}</p>
          <h1 className="truncate font-display text-xl font-extrabold">{job.title}</h1>
        </div>
        <StatusPill status={job.status} />
      </div>

      {/* Route preview */}
      <section className="mx-5 mt-5 overflow-hidden rounded-[28px] bg-secondary shadow-soft">
        <JobMap address={job.address} area={job.area} fallback={fallbackPreview} />
        <div className="flex items-center justify-between bg-card px-4 py-3">
          <div className="text-sm"><p className="font-display font-bold">{job.distanceKm} km · ~{Math.round(job.distanceKm * 4 + 3)} min</p><p className="text-xs text-muted-foreground">Route preview · open Maps for live directions</p></div>
          <a href={maps} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-2xl bg-charcoal px-3 py-2 text-sm font-semibold text-primary"><Navigation className="h-4 w-4" />Navigate</a>
        </div>
      </section>

      <section className="mx-5 mt-4 space-y-3 rounded-[28px] bg-card p-5 shadow-soft">
        <div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">Customer</p><p className="font-semibold">{job.customer}</p></div>
        <div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">Service</p><p className="font-semibold">{job.category}</p></div>
        <div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">Estimated amount</p><p className="font-display text-lg font-extrabold">{inr(job.amount)}</p></div>
        <p className="flex items-start gap-2 text-sm"><Clock className="mt-0.5 h-4 w-4 shrink-0" />{job.when}</p>
        <p className="flex items-start gap-2 text-sm"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{job.address}</p>
        <p className="text-sm text-muted-foreground">{job.description}</p>
        {job.instructions && <p className="rounded-2xl bg-secondary p-3 text-sm"><b>Instructions: </b>{job.instructions}</p>}
        {inFlow && job.status !== "completed" && (
          <button onClick={() => setChat(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-muted py-3 font-semibold"><MessageCircle className="h-4 w-4" />Message {job.customer}</button>
        )}
      </section>

      {inFlow && (
        <section className="mx-5 mt-4 rounded-[28px] bg-card p-5 shadow-soft">
          <h2 className="font-display text-lg font-bold">Progress</h2>
          <ol className="mt-4">
            {STEPS.map((label, i) => (
              <li key={label} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <motion.span animate={{ scale: i === s ? [1, 1.15, 1] : 1 }} transition={{ repeat: i === s && s < 5 ? Infinity : 0, duration: 1.6 }}
                    className={"flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold " + (i <= s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                    {i < s || s === 5 ? <Check className="h-4 w-4" /> : i + 1}
                  </motion.span>
                  {i < STEPS.length - 1 && <span className={"h-7 w-0.5 " + (i < s ? "bg-primary" : "bg-muted")} />}
                </div>
                <p className={"pt-1 text-sm " + (i <= s ? "font-semibold" : "text-muted-foreground")}>{label}</p>
              </li>
            ))}
          </ol>

          <div className="mt-4 space-y-4">
            {job.status !== "completed" && s === 0 && <Big disabled={busy} onClick={() => go(1, "Customer notified you're on the way")}>Start trip</Big>}
            {s === 1 && <Big disabled={busy} onClick={() => go(2, "Customer notified you've arrived")}>I've Arrived</Big>}
            {job.status !== "completed" && !job.otpVerified && s < 3 && (
              <div className="rounded-3xl border border-primary/40 bg-secondary/60 p-4">
                <p className="flex items-center gap-2 text-sm font-bold">
                  <KeyRound className="h-4 w-4 text-primary" /> Verify Customer Location (4-Digit OTP)
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Ask {job.customer} for their 4-digit OTP after reaching their address. Matching confirms you reached the right place; wrong code means wrong location.
                </p>
                <div className="mt-3 flex gap-2">
                  <input
                    inputMode="numeric"
                    maxLength={4}
                    value={otp}
                    onChange={(e) => {
                      setOtp(e.target.value.replace(/\D/g, ""));
                      if (verifyError) setVerifyError(null);
                    }}
                    placeholder="4-digit OTP"
                    aria-label="Arrival code"
                    className="w-full rounded-2xl bg-card px-4 py-3 text-center font-display text-2xl font-bold tracking-[0.5em] outline-hidden focus:ring-3 focus:ring-ring"
                    disabled={attemptsUsed >= 3}
                  />
                  <button
                    onClick={verify}
                    disabled={busy || otp.length !== 4 || attemptsUsed >= 3}
                    className="rounded-2xl bg-charcoal px-5 font-semibold text-primary disabled:opacity-40"
                  >
                    {busy ? "..." : "Verify"}
                  </button>
                </div>
                {verifyError && (
                  <div className="mt-3 flex items-start gap-2 rounded-2xl bg-destructive/15 p-3 text-xs font-semibold text-destructive">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{verifyError}</span>
                  </div>
                )}
                {attemptsUsed >= 3 && !verifyError && (
                  <p className="mt-2 text-xs font-semibold text-destructive">
                    Wrong place / max attempts reached. Confirm address and ask customer to generate a new 4-digit OTP.
                  </p>
                )}
              </div>
            )}
            {(job.otpVerified || s >= 3) && job.status !== "completed" && (
              <div className="flex items-center gap-2 rounded-2xl bg-success/15 p-3 text-xs font-semibold text-success">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Right place verified via customer OTP!</span>
              </div>
            )}
            {s === 3 && <Big disabled={busy} onClick={() => go(4)}>Start Work</Big>}
            {s === 4 && (
              <div className="space-y-3">
                <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Completion notes (what was done)" aria-label="Completion notes"
                  className="h-24 w-full rounded-2xl bg-muted p-3 text-sm outline-hidden focus:ring-3 focus:ring-ring" />
                <Big onClick={() => go(5, undefined, note.trim())} disabled={busy || note.trim().length < 3}>Mark as Completed</Big>
              </div>
            )}
            {s === 5 && (
              <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="relative overflow-hidden rounded-3xl bg-sun p-5 text-center text-charcoal">
                <Confetti />
                <PartyPopper className="mx-auto h-8 w-8" />
                <p className="mt-2 font-display text-xl font-extrabold">Job completed!</p>
                <p className="text-sm">You'll earn {inr(job.amount * (1 - COMMISSION))} once payment is confirmed.</p>
              </motion.div>
            )}
          </div>
        </section>
      )}

      <AnimatePresence>
        {chat && (
          <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setChat(false)}>
            <motion.div initial={{ y: 400 }} animate={{ y: 0 }} exit={{ y: 400 }} className="flex h-[70vh] w-full max-w-[440px] flex-col rounded-t-[28px] bg-card p-5" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-display text-lg font-bold">Chat with {job.customer}</h3>
              <p className="text-xs text-muted-foreground">Phone numbers stay private.</p>
              <div className="mt-3 flex-1 space-y-2 overflow-y-auto">
                {job.instructions && <p className="max-w-[80%] rounded-2xl bg-muted p-3 text-sm">{job.instructions}</p>}
                {msgs.map((m, i) => <p key={i} className="ml-auto max-w-[80%] rounded-2xl bg-primary p-3 text-sm text-primary-foreground">{m}</p>)}
              </div>
              <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { setMsgs([...msgs, draft.trim()]); setDraft(""); } }}>
                <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type a message" aria-label="Message" className="flex-1 rounded-2xl bg-muted px-4 py-3 text-sm outline-hidden" />
                <button aria-label="Send" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-charcoal text-primary"><Send className="h-4 w-4" /></button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Shell>
  );
}

function Big({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <motion.button whileTap={{ scale: 0.97 }} onClick={onClick} disabled={disabled}
      className="w-full rounded-2xl bg-sun py-4 font-display text-lg font-extrabold text-charcoal shadow-soft disabled:opacity-40">{children}</motion.button>
  );
}

function Confetti() {
  const bits = Array.from({ length: 18 }, (_, i) => i);
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {bits.map((i) => (
        <motion.span key={i} className={"absolute top-0 h-2 w-1.5 rounded-sm " + (i % 3 === 0 ? "bg-charcoal" : i % 3 === 1 ? "bg-card" : "bg-accent")}
          style={{ left: `${(i * 37) % 100}%` }} initial={{ y: -10, rotate: 0 }} animate={{ y: 180, rotate: 360 }} transition={{ duration: 1.6 + (i % 4) * 0.2, delay: (i % 5) * 0.08 }} />
      ))}
    </div>
  );
}
