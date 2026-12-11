import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Briefcase, CalendarClock, ChevronRight, MapPin, Star, TrendingUp, Wallet } from "lucide-react";
import { Shell } from "@/components/wb/Shell";
import { Bee, LogoMark } from "@/components/wb/BeeLogo";
import { Splash } from "@/components/wb/Splash";
import { Counter } from "@/components/wb/Counter";
import { RequestCard } from "@/components/wb/RequestCard";
import { JobRow } from "@/components/wb/JobCard";
import { inr, useStore } from "@/lib/store";
import { COMMISSION, computeWeeklyEarnings } from "@/lib/demo-data";
import workerImg from "@/assets/worker-fallback.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Home · WorkBee Partner" },
      { name: "description", content: "Go online, see nearby job requests and track today's earnings." },
      { property: "og:title", content: "WorkBee Partner" },
      { property: "og:description", content: "The worker app for nearby service jobs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } };

function Home() {
  const { online, setOnline, jobs, notes, splashSeen, setSplashSeen, live, worker, partnerProfile, firebaseUser, syncError } = useStore();
  const rawName = worker?.full_name || partnerProfile.fullName || firebaseUser?.name || "Partner";
  const firstName = rawName.split(" ")[0] || "Partner";
  const areaLabel = partnerProfile.areas.split(",")[0]?.trim() || partnerProfile.city || "Bengaluru";
  const pending = jobs.filter((j) => j.status === "pending");
  const upcoming = jobs.filter((j) => j.status === "accepted" || j.status === "ongoing");
  const done = jobs.filter((j) => j.status === "completed");
  const today = done.reduce((s, j) => s + j.amount * (1 - COMMISSION), 0);
  const unread = notes.filter((n) => !n.read).length;
  const weekly = computeWeeklyEarnings(jobs);
  const max = Math.max(1, ...weekly.map((w) => w.v));
  const filledSteps = [
    Boolean(partnerProfile.fullName.trim()),
    Boolean(partnerProfile.profession.trim() && partnerProfile.skills.length),
    Boolean(partnerProfile.areas.trim() || partnerProfile.city.trim()),
    Boolean(partnerProfile.workingDays.length),
    Boolean(partnerProfile.bio.trim() || partnerProfile.portfolio.length),
  ].filter(Boolean).length;
  const profilePct = Math.round((filledSteps / 5) * 100);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  return (
    <>
      <AnimatePresence>{!splashSeen && <Splash onDone={() => setSplashSeen(true)} />}</AnimatePresence>
      <Shell>
        <motion.div variants={{ show: { transition: { staggerChildren: 0.07 } } }} initial="hidden" animate="show" className="space-y-6 px-5 pt-5">
          <motion.header variants={item} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <LogoMark size={40} />
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-extrabold">{greet}, {firstName}!</p>
                <p className="truncate text-xs text-muted-foreground">Ready for today's opportunities?</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link to="/notifications" aria-label="Notifications" className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-card shadow-soft">
                <Bell className="h-5 w-5" />
                {unread > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-destructive" />}
              </Link>
              <Link to="/profile"><img src={partnerProfile.avatarUrl || workerImg} alt="Your profile" className="h-11 w-11 rounded-2xl object-cover" /></Link>
            </div>
          </motion.header>

          <motion.section variants={item} className="relative overflow-hidden rounded-[28px] bg-sun p-5 shadow-soft">
            <div className="pointer-events-none absolute -right-6 -top-6 h-32 w-32 rounded-full bg-card/20" />
            <p className="relative z-10 text-sm font-semibold text-charcoal/70">Your Work Status</p>
            <div className="relative z-10 mt-1 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-charcoal">{online ? "You're Online" : "You're Offline"}</h2>
                <p className="text-sm text-charcoal/75">{online ? "You're visible to nearby customers" : "You won't receive new job requests"}</p>
              </div>
              <button type="button" role="switch" aria-checked={online} aria-label="Online status" onClick={() => setOnline(!online)}
                className={"relative z-10 flex h-10 w-[72px] shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors " + (online ? "justify-end bg-charcoal" : "justify-start bg-card/60")}>
                <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 30 }} className="flex h-8 w-8 items-center justify-center rounded-full bg-primary">
                  <Bee size={22} flap={online} />
                </motion.span>
              </button>
            </div>
            <div className="relative z-10 mt-4 flex items-center gap-2 rounded-2xl bg-card/40 px-3 py-2 text-xs font-medium text-charcoal">
              <span className="relative flex h-2.5 w-2.5">
                {online && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />}
                <span className={"relative inline-flex h-2.5 w-2.5 rounded-full " + (online ? "bg-success" : "bg-muted-foreground")} />
              </span>
              <MapPin className="h-3.5 w-3.5" />
              {online ? `Location shared only while on active jobs · ${areaLabel}` : "Location sharing paused"}
            </div>
          </motion.section>

          <motion.section variants={item} className="grid grid-cols-3 gap-3">
            {[
              { icon: Wallet, label: "Earned", node: <Counter value={today} prefix="₹" /> },
              { icon: Briefcase, label: "Completed", node: <Counter value={done.length} /> },
              { icon: Star, label: "Upcoming", node: <Counter value={upcoming.length} /> },
            ].map((s) => (
              <div key={s.label} className="rounded-3xl bg-card p-3 shadow-soft">
                <s.icon className="h-4 w-4 text-accent" />
                <p className="mt-2 font-display text-xl font-extrabold">{s.node}</p>
                <p className="text-[11px] font-medium text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </motion.section>

          {!live && (
            <motion.div variants={item} className="rounded-2xl bg-card p-4 shadow-soft">
              <p className="text-sm font-semibold">Sign in to go live on WorkBee</p>
              <p className="mt-1 text-xs text-muted-foreground">Log in with Google or email so nearby customers can book you.</p>
              <Link to="/auth" className="mt-3 inline-flex rounded-xl bg-sun px-4 py-2 text-xs font-bold text-charcoal">Sign in now</Link>
            </motion.div>
          )}
          {syncError && (
            <motion.div variants={item} className="rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {syncError}
            </motion.div>
          )}

          <motion.section variants={item}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">New job requests</h2>
              <Link to="/jobs" className="flex items-center text-sm font-semibold text-accent">See all<ChevronRight className="h-4 w-4" /></Link>
            </div>
            {!online ? (
              <Empty text="Go online to start receiving requests." />
            ) : pending.length === 0 ? (
              <Empty text="No new requests right now. We'll notify you." />
            ) : (
              <div className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2">
                <AnimatePresence>{pending.map((j) => <RequestCard key={j.id} job={j} />)}</AnimatePresence>
              </div>
            )}
          </motion.section>

          <motion.section variants={item}>
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold"><CalendarClock className="h-5 w-5" />Upcoming jobs</h2>
            <div className="space-y-3">
              {upcoming.length ? upcoming.map((j) => <JobRow key={j.id} job={j} />) : <Empty text="No upcoming jobs yet." />}
            </div>
          </motion.section>

          <motion.section variants={item} className="rounded-[28px] bg-card p-5 shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">This week</p>
                <p className="font-display text-2xl font-extrabold">{inr(weekly.reduce((s, w) => s + w.v, 0))}</p>
              </div>
              <span className="flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-1 text-xs font-bold text-success"><TrendingUp className="h-3.5 w-3.5" />Live</span>
            </div>
            <div className="mt-4 flex h-28 items-end gap-2">
              {weekly.map((w) => (
                <div key={w.d} className="flex flex-1 flex-col items-center gap-1">
                  <motion.div initial={{ height: 0 }} animate={{ height: `${Math.max(w.v > 0 ? 12 : 4, (w.v / max) * 100)}%` }} transition={{ delay: 0.2, duration: 0.5 }}
                    className={"w-full rounded-xl " + (w.v > 0 ? "bg-sun" : "bg-secondary")} />
                  <span className="text-[10px] text-muted-foreground">{w.d}</span>
                </div>
              ))}
            </div>
          </motion.section>

          <motion.section variants={item} className="rounded-[28px] bg-charcoal p-5 text-primary-foreground">
            <div className="flex items-center justify-between text-card">
              <p className="font-display font-bold">Profile completion</p>
              <p className="font-display font-extrabold text-primary">{profilePct}%</p>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-card/15">
              <motion.div className="h-full rounded-full bg-sun" initial={{ width: 0 }} animate={{ width: `${profilePct}%` }} transition={{ delay: 0.5, duration: 0.8 }} />
            </div>
            <Link to="/onboarding" className="mt-3 inline-flex items-center text-sm font-semibold text-primary">{profilePct < 100 ? "Finish profile setup" : "Edit profile details"}<ChevronRight className="h-4 w-4" /></Link>
          </motion.section>
        </motion.div>
      </Shell>
    </>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3 rounded-3xl border-2 border-dashed border-border p-5 text-sm text-muted-foreground">
      <Bee size={36} flap={false} />{text}
    </div>
  );
}
