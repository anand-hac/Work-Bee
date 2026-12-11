import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Briefcase, CalendarClock, Clock3, Images, Languages, MapPin, MessageSquareText, Navigation, UserX, Wallet } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Availability, Btn, btnClass, EmptyState, FavoriteButton, IconBtn, Photo, Rating, StickyBar, Verified } from "@/components/workbee/ui";
import { addDays, dayKey, prettyDay, slotPassed } from "@/lib/workbee/dates";
import { ratingBreakdown, SLOTS, workerById } from "@/lib/workbee/catalog";
import { distanceKm, formatKm } from "@/lib/workbee/geo";
import { isSlotFree } from "@/lib/workbee/matching";
import { rupees } from "@/lib/workbee/pricing";
import { busySlots, markViewed, useApp } from "@/lib/workbee/store";
import type { PortfolioItem, Worker } from "@/lib/workbee/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/worker/$workerId")({
  head: () => ({
    meta: [
      { title: "Professional profile — WorkBee" },
      { name: "description", content: "Skills, portfolio, availability and customer reviews for a WorkBee professional." },
      { property: "og:title", content: "Professional profile — WorkBee" },
      { property: "og:description", content: "Skills, portfolio, availability and customer reviews for a WorkBee professional." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WorkerProfile,
});

const TABS = ["About", "Portfolio", "Availability", "Reviews"] as const;
type Tab = (typeof TABS)[number];

function WorkerProfile() {
  const { workerId } = Route.useParams();
  const router = useRouter();
  const { location } = useApp();
  const worker = workerById(workerId);
  const [tab, setTab] = useState<Tab>("About");
  const [date, setDate] = useState(() => dayKey(new Date()));
  const [slot, setSlot] = useState<string | null>(null);

  useEffect(() => {
    if (worker) markViewed(worker.id);
  }, [worker]);

  if (!worker) {
    return (
      <div className="pt-24">
        <EmptyState
          icon={<UserX className="size-7" />}
          title="Profile not found"
          body="This professional is no longer listed."
          action={<Link to="/explore" className={btnClass("primary", "md")}>Browse professionals</Link>}
        />
      </div>
    );
  }

  const dist = distanceKm(worker, location);
  const inRange = dist <= worker.serviceRadiusKm;

  return (
    <div className="pb-32">
      <div className="relative">
        <Photo
          src={worker.photo}
          alt={`${worker.name}, ${worker.profession}`}
          priority
          className="h-[400px] w-full object-top [view-transition-name:worker-photo]"
        />
        <div className="photo-scrim absolute inset-0" />
        <div className="absolute inset-x-4 top-4 flex items-center justify-between">
          <IconBtn label="Go back" onClick={() => router.history.back()} className="bg-card/90 backdrop-blur-sm">
            <ArrowLeft className="size-5" />
          </IconBtn>
          <FavoriteButton workerId={worker.id} name={worker.name} className="size-10" />
        </div>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="absolute inset-x-5 bottom-14 text-on-photo"
        >
          <Availability on={worker.availableNow} className="bg-card/90 backdrop-blur-sm" />
          <div className="mt-2 flex items-center gap-1.5">
            <h1 className="truncate text-[28px] leading-tight font-extrabold">{worker.name}</h1>
            {worker.verified && <Verified className="size-6" />}
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm opacity-90">
            {worker.profession}
            <Rating value={worker.rating} count={worker.reviewCount} className="text-sm" />
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden="true" />
              {formatKm(dist)}
            </span>
          </p>
        </motion.div>
      </div>

      <motion.dl
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.18 }}
        className="relative mx-5 -mt-9 grid grid-cols-3 divide-x rounded-[24px] bg-card py-4 shadow-float"
      >
        {[
          { icon: Clock3, value: `${worker.experienceYears} yrs`, label: "Experience" },
          { icon: Briefcase, value: worker.completedJobs.toLocaleString("en-IN"), label: "Jobs done" },
          { icon: MessageSquareText, value: String(worker.reviewCount), label: "Reviews" },
        ].map(({ icon: Icon, value, label }) => (
          <div key={label} className="px-2 text-center">
            <Icon className="mx-auto size-4 text-honey" aria-hidden="true" />
            <dd className="mt-1 font-display text-[18px] font-extrabold">{value}</dd>
            <dt className="text-xs text-muted-foreground">{label}</dt>
          </div>
        ))}
      </motion.dl>

      <div role="tablist" aria-label="Profile sections" className="sticky top-0 z-20 mt-4 flex bg-background/92 px-5 backdrop-blur-md">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "relative flex-1 py-3 text-[13.5px] font-semibold outline-hidden transition-colors focus-visible:ring-3 focus-visible:ring-ring",
              tab === t ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {t}
            {tab === t && <motion.span layoutId="profile-tab" className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-primary" />}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          role="tabpanel"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          className="px-5 pt-5"
        >
          {tab === "About" && <About worker={worker} inRange={inRange} />}
          {tab === "Portfolio" && <Portfolio items={worker.portfolio} />}
          {tab === "Availability" && <AvailabilityTab worker={worker} date={date} slot={slot} onDate={(d) => (setDate(d), setSlot(null))} onSlot={setSlot} />}
          {tab === "Reviews" && <Reviews worker={worker} />}
        </motion.div>
      </AnimatePresence>

      <StickyBar>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2.5">
          <div className="min-w-0">
            <p className="text-[11px] text-muted-foreground">Estimated from</p>
            <p className="font-display text-[20px] leading-tight font-extrabold">{rupees(worker.startingPrice)}</p>
          </div>
          {slot ? (
            <Link to="/assign/$workerId" params={{ workerId: worker.id }} search={{ date, slot }} className={btnClass("ink", "md")}>
              Schedule Work
            </Link>
          ) : (
            <Btn
              variant="ink"
              size="md"
              onClick={() => {
                setTab("Availability");
                toast("Pick a date and time to schedule");
              }}
            >
              Schedule Work
            </Btn>
          )}
          <Link to="/assign/$workerId" params={{ workerId: worker.id }} className={btnClass("primary", "md")}>
            Assign Work
          </Link>
        </div>
      </StickyBar>
    </div>
  );
}

function Block({ icon: Icon, title, children }: { icon: typeof MapPin; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5 first:mt-0">
      <h2 className="mb-2 flex items-center gap-2 text-[15px] font-bold">
        <Icon className="size-4 text-honey" aria-hidden="true" />
        {title}
      </h2>
      {children}
    </section>
  );
}

const pill = "rounded-full bg-card px-3.5 py-2 text-[13px] font-medium shadow-card";

function About({ worker, inRange }: { worker: Worker; inRange: boolean }) {
  return (
    <>
      <p className="text-[15px] leading-relaxed text-ink-soft">{worker.about}</p>
      <Block icon={Briefcase} title="Skills">
        <div className="flex flex-wrap gap-2">
          {worker.skills.map((s) => (
            <span key={s} className={pill}>
              {s}
            </span>
          ))}
        </div>
      </Block>
      <Block icon={Languages} title="Languages">
        <p className="text-sm text-ink-soft">{worker.languages.join(" · ")}</p>
      </Block>
      <Block icon={MapPin} title="Working areas">
        <div className="flex flex-wrap gap-2">
          {worker.areas.map((a) => (
            <span key={a} className="rounded-full bg-accent px-3.5 py-2 text-[13px] font-medium">
              {a}
            </span>
          ))}
        </div>
      </Block>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-[22px] bg-card p-4 shadow-card">
          <Navigation className="size-5 text-honey" aria-hidden="true" />
          <p className="mt-2 font-display text-[18px] font-extrabold">{worker.serviceRadiusKm} km</p>
          <p className="text-xs text-muted-foreground">Service radius</p>
          <p className={cn("mt-1.5 text-xs font-semibold", inRange ? "text-success" : "text-destructive")}>
            {inRange ? "Covers your location" : "Outside your location"}
          </p>
        </div>
        <div className="rounded-[22px] bg-card p-4 shadow-card">
          <Wallet className="size-5 text-honey" aria-hidden="true" />
          <p className="mt-2 font-display text-[18px] font-extrabold">{rupees(worker.startingPrice)}</p>
          <p className="text-xs text-muted-foreground">Starting price</p>
          <p className="mt-1.5 text-xs text-muted-foreground">Final quote after inspection</p>
        </div>
      </div>
    </>
  );
}

function BeforeAfter({ item }: { item: PortfolioItem }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="relative aspect-[4/3] overflow-hidden">
      <Photo src={item.image} alt={`${item.title}, after`} className="absolute inset-0 size-full" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <Photo src={item.before ?? item.image} alt={`${item.title}, before`} className="absolute inset-0 size-full" />
      </div>
      <span className="absolute top-3 left-3 rounded-full bg-brand-black/70 px-2.5 py-1 text-[11px] font-bold text-on-photo">Before</span>
      <span className="absolute top-3 right-3 rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground">After</span>
      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-on-photo" style={{ left: `${pos}%` }}>
        <span className="absolute top-1/2 left-1/2 grid size-9 -translate-1/2 place-items-center rounded-full bg-card text-xs font-bold shadow-float">⇆</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label={`Compare before and after for ${item.title}`}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}

function Portfolio({ items }: { items: PortfolioItem[] }) {
  if (items.length === 0) {
    return <EmptyState className="mx-0" icon={<Images className="size-7" />} title="No projects shared yet" body="Photos of finished work will appear here once this professional adds them." />;
  }
  return (
    <div className="space-y-4">
      {items.map((item) => (
        <motion.article key={item.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="overflow-hidden rounded-[26px] bg-card shadow-card">
          {item.before ? <BeforeAfter item={item} /> : <Photo src={item.image} alt={item.title} className="aspect-[4/3] w-full" />}
          <div className="p-4">
            <h3 className="text-[16px] font-bold">{item.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
            {item.before && <p className="mt-2 text-xs font-semibold text-honey">Drag across the photo to compare</p>}
          </div>
        </motion.article>
      ))}
    </div>
  );
}

function AvailabilityTab({
  worker,
  date,
  slot,
  onDate,
  onSlot,
}: {
  worker: Worker;
  date: string;
  slot: string | null;
  onDate: (d: string) => void;
  onSlot: (s: string) => void;
}) {
  const today = new Date();
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const busy = busySlots();
  return (
    <>
      <h2 className="mb-3 flex items-center gap-2 text-[15px] font-bold">
        <CalendarClock className="size-4 text-honey" aria-hidden="true" />
        {today.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
      </h2>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Booking date">
        {days.map((d) => {
          const key = dayKey(d);
          const works = worker.workingDays.includes(d.getDay());
          const on = key === date;
          return (
            <button
              key={key}
              type="button"
              disabled={!works}
              aria-pressed={on}
              aria-label={d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
              onClick={() => onDate(key)}
              className={cn(
                "relative flex h-[72px] w-14 shrink-0 flex-col items-center justify-center rounded-[20px] outline-hidden transition-colors focus-visible:ring-3 focus-visible:ring-ring",
                on ? "bg-brand-black text-on-photo" : "bg-card shadow-card",
                !works && "opacity-40 shadow-none",
              )}
            >
              <span className="text-[11px] font-medium opacity-70">{d.toLocaleDateString("en-IN", { weekday: "short" })}</span>
              <span className="font-display text-[19px] font-extrabold">{d.getDate()}</span>
              {on && <motion.span layoutId="day-dot" className="absolute bottom-1.5 size-1.5 rounded-full bg-primary" />}
            </button>
          );
        })}
      </div>
      <h3 className="mt-5 mb-2.5 text-[13px] font-bold">Time slots · {prettyDay(date)}</h3>
      <div className="grid grid-cols-3 gap-2.5">
        {SLOTS.map((s) => {
          const free = isSlotFree(worker, date, s, busy) && !slotPassed(date, s);
          return (
            <button
              key={s}
              type="button"
              disabled={!free}
              aria-pressed={slot === s}
              onClick={() => onSlot(s)}
              className={cn(
                "h-12 rounded-2xl text-[13px] font-semibold outline-hidden transition-colors focus-visible:ring-3 focus-visible:ring-ring",
                slot === s ? "bg-primary text-primary-foreground shadow-glow" : "bg-card shadow-card",
                !free && "bg-muted text-muted-foreground line-through shadow-none",
              )}
            >
              {s}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Crossed-out times are taken, past, or outside working hours.</p>
    </>
  );
}

function Reviews({ worker }: { worker: Worker }) {
  const bars = ratingBreakdown(worker);
  return (
    <>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5 rounded-[24px] bg-card p-4 shadow-card">
        <div className="text-center">
          <p className="font-display text-[40px] leading-none font-extrabold">{worker.rating.toFixed(1)}</p>
          <Rating value={worker.rating} className="mt-1 justify-center" />
          <p className="mt-0.5 text-xs text-muted-foreground">{worker.reviewCount} reviews</p>
        </div>
        <ul className="space-y-1.5" aria-label="Rating distribution">
          {bars.map((pct, i) => (
            <li key={i} className="grid grid-cols-[14px_minmax(0,1fr)_32px] items-center gap-2 text-xs text-muted-foreground">
              <span>{5 - i}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                <motion.span
                  className="block h-full rounded-full bg-gold"
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.7, delay: i * 0.06, ease: "easeOut" }}
                />
              </span>
              <span className="text-right">{pct}%</span>
            </li>
          ))}
        </ul>
      </div>
      <h2 className="mt-6 mb-3 text-[15px] font-bold">Recent reviews</h2>
      <ul className="space-y-3">
        {worker.reviews.map((r) => (
          <li key={r.id} className="rounded-[22px] bg-card p-4 shadow-card">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-accent font-display font-bold text-honey">{r.author.charAt(0)}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{r.author}</p>
                <p className="text-xs text-muted-foreground">{r.when}</p>
              </div>
              <Rating value={r.rating} />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">{r.text}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
