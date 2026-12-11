import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Bell, ChevronDown, Eye, MapPin, MapPinOff, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

import { LocationSheet } from "@/components/workbee/LocationSheet";
import { BeeMark } from "@/components/workbee/Logo";
import { SearchBox } from "@/components/workbee/SearchBox";
import { Btn, btnClass, EmptyState, Photo, Rating, SectionHeader, Verified } from "@/components/workbee/ui";
import { CompactCard, FeaturedCard, VerticalCard } from "@/components/workbee/WorkerCards";
import { greeting } from "@/lib/workbee/dates";
import { CATEGORIES, categoryById, workerById, WORKERS } from "@/lib/workbee/catalog";
import { distanceKm, formatKm } from "@/lib/workbee/geo";
import { IMG } from "@/lib/workbee/images";
import { rupees } from "@/lib/workbee/pricing";
import { useApp, workersNear } from "@/lib/workbee/store";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "WorkBee — Trusted local professionals near you" },
      { name: "description", content: "Find electricians, plumbers, cleaners and other trusted professionals around you, and assign work in a few taps." },
      { property: "og:title", content: "WorkBee — Trusted local professionals near you" },
      { property: "og:description", content: "Find electricians, plumbers, cleaners and other trusted professionals around you, and assign work in a few taps." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const seeAll = "shrink-0 text-[13px] font-semibold text-honey";
const rise = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-40px" },
  transition: { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] as const },
};

function Home() {
  const { profile, location, notifications, recentlyViewed, syncError } = useApp();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [locOpen, setLocOpen] = useState(false);

  const near = workersNear(location);
  const allWorkersByDistance = WORKERS.map((worker) => ({
    worker,
    distanceKm: distanceKm(worker, location),
  })).sort((a, b) => a.distanceKm - b.distanceKm);
  const visibleFeed = near.length > 0 ? near : allWorkersByDistance;
  const unread = notifications.filter((n) => !n.read).length;
  const topRated = [...visibleFeed].sort((a, b) => b.worker.rating - a.worker.rating || b.worker.reviewCount - a.worker.reviewCount).slice(0, 3);
  const availableNow = visibleFeed.filter((n) => n.worker.availableNow);
  const recommended =
    [...visibleFeed].filter((n) => n.worker.verified).sort((a, b) => b.worker.completedJobs - a.worker.completedJobs)[0] ??
    visibleFeed[0];
  const trusted = visibleFeed.filter((n) => n.worker.verified && n.worker.id !== recommended?.worker.id);
  const viewed = recentlyViewed.map(workerById).filter((w) => w !== undefined);
  const popular = (["electrician", "plumber", "cleaner", "ac-technician"] as const).map(categoryById);
  const firstName = profile.name.split(" ")[0] ?? profile.name;

  return (
    <div className="pb-32">
      {/* Header */}
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 pt-4">
        <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-card shadow-card">
            <BeeMark size={32} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] text-muted-foreground">
              {greeting()} <span className="font-semibold text-foreground">{firstName}</span>
            </p>
            <button
              type="button"
              onClick={() => setLocOpen(true)}
              aria-label={`Change location, currently ${location.label}`}
              className="flex max-w-full items-center gap-1 rounded-md outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <MapPin className="size-4 shrink-0 fill-primary text-brand-black" aria-hidden="true" />
              <span className="truncate font-display text-[16px] font-extrabold">{location.label}</span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/notifications"
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
            className="relative grid size-11 place-items-center rounded-full bg-card shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          >
            <Bell className="size-5" />
            {unread > 0 && <span className="absolute top-2.5 right-2.5 size-2.5 rounded-full bg-destructive ring-2 ring-card" />}
          </Link>
          <Link
            to="/profile"
            aria-label="Your profile"
            className="grid size-11 place-items-center overflow-hidden rounded-full bg-primary font-display text-base font-extrabold text-primary-foreground shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          >
            {firstName.charAt(0).toUpperCase()}
          </Link>
        </div>
      </header>

      {/* Search */}
      <div className="relative z-20 mt-5 px-5">
        <SearchBox value={q} onChange={setQ} onSearch={(term) => term && navigate({ to: "/explore", search: { q: term } })} />
      </div>

      {/* Hero */}
      <motion.section {...rise} className="mt-5 px-5" aria-label="Featured">
        <div className="relative overflow-hidden rounded-[30px] bg-honey text-brand-black shadow-float">
          <motion.span
            className="absolute -top-14 -right-10 size-52 rounded-full bg-on-photo/30"
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          />
          <span className="absolute right-24 -bottom-12 size-32 rounded-full bg-orange/60 blur-xl" />
          <span className="absolute top-5 left-[46%] size-2.5 rounded-full bg-brand-black/20" />
          <span className="absolute bottom-7 left-[52%] size-1.5 rounded-full bg-brand-black/30" />
          <div className="relative grid grid-cols-[minmax(0,1fr)_128px] items-end">
            <div className="py-5 pl-5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-black px-2.5 py-1 text-[11px] font-bold text-primary">
                <ShieldCheck className="size-3.5" /> {near.length} pros around you
              </span>
              <h2 className="mt-3 text-[23px] leading-[1.12] font-extrabold">Your Home Deserves Expert Care</h2>
              <p className="mt-1.5 text-[13px] leading-snug font-medium opacity-75">Discover trusted professionals around you.</p>
              <Link to="/explore" className={btnClass("ink", "md", "mt-4 bg-brand-black text-on-photo")}>
                Explore Professionals <ArrowRight className="size-4" />
              </Link>
            </div>
            <motion.div
              className="relative h-[206px]"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            >
              <img
                src={IMG.hero}
                alt="A smiling home-service professional with a drill and tool belt"
                fetchPriority="high"
                className="absolute right-[-18px] bottom-[-8px] h-[226px] max-w-none drop-shadow-xl"
              />
            </motion.div>
          </div>
        </div>
      </motion.section>

      {/* Categories */}
      <section className="mt-7">
        <SectionHeader title="What do you need done?" action={<Link to="/explore" className={seeAll}>See all</Link>} />
        <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto px-5 pb-2">
          {CATEGORIES.map((c, i) => (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 6) * 0.04 }}
              whileTap={{ scale: 0.93 }}
              className="w-[92px] shrink-0 snap-start"
            >
              <Link to="/explore" search={{ category: c.id }} className="block rounded-[24px] outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
                <Photo src={c.image} alt="" className="aspect-square w-full rounded-[24px] shadow-card" />
                <p className="mt-2 text-center text-[12.5px] leading-tight font-semibold">{c.name}</p>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {syncError && (
        <div className="mx-5 mt-4 rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          {syncError}
        </div>
      )}

      {visibleFeed.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<MapPinOff className="size-7" />}
          title="No professionals available yet"
          body="Signed-up WorkBee Partners will appear here live once they log in and publish their profile."
          action={<Btn size="md" onClick={() => setLocOpen(true)}>Change location</Btn>}
        />
      ) : (
        <>
          {/* 1. Nearby / Registered Professionals: tall photo carousel */}
          <motion.section {...rise} className="mt-7">
            <SectionHeader
              title={near.length > 0 ? "Nearby Professionals" : "Registered Professionals"}
              subtitle={near.length > 0 ? `Serving ${location.label}` : "Live from WorkBee Partner"}
              action={<Link to="/map" className={seeAll}>View map</Link>}
            />
            <div className="no-scrollbar flex snap-x gap-3.5 overflow-x-auto px-5 pb-3">
              {visibleFeed.map((n, i) => (
                <VerticalCard key={n.worker.id} {...n} priority={i < 2} />
              ))}
            </div>
          </motion.section>

          {/* 2. Available now: live avatars */}
          {availableNow.length > 0 && (
            <motion.section {...rise} className="mt-6">
              <SectionHeader title="Available Right Now" subtitle="Free to take a job today" />
              <div className="no-scrollbar flex gap-4 overflow-x-auto px-5 pb-1">
                {availableNow.map(({ worker }) => (
                  <Link
                    key={worker.id}
                    to="/worker/$workerId"
                    params={{ workerId: worker.id }}
                    className="w-[72px] shrink-0 text-center outline-hidden"
                  >
                    <span className="relative mx-auto block size-[68px] rounded-full p-[3px] ring-2 ring-success">
                      <Photo src={worker.photo} alt={worker.name} className="size-full rounded-full object-top" />
                      <span className="absolute right-0.5 bottom-0.5 size-3.5 rounded-full bg-success ring-2 ring-background pulse-live" />
                    </span>
                    <span className="mt-1.5 block truncate text-xs font-semibold">{worker.name.split(" ")[0]}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{worker.profession}</span>
                  </Link>
                ))}
              </div>
            </motion.section>
          )}

          {/* 3. Top rated: ranked list */}
          <motion.section {...rise} className="mt-7">
            <SectionHeader
              title="Top Rated Workers"
              subtitle="Highest customer ratings near you"
              action={<Link to="/explore" search={{ sort: "rating" }} className={seeAll}>See all</Link>}
            />
            <div className="space-y-3 px-5">
              {topRated.map((n, i) => (
                <CompactCard key={n.worker.id} {...n} rank={i + 1} />
              ))}
            </div>
          </motion.section>

          {/* 4. Popular services: bento */}
          <motion.section {...rise} className="mt-7">
            <SectionHeader title="Popular Services" subtitle="What customers ask for most" />
            <div className="grid grid-cols-2 grid-rows-[112px_112px_96px] gap-3 px-5">
              {popular.map((c, i) => (
                <motion.div
                  key={c.id}
                  whileTap={{ scale: 0.97 }}
                  className={i === 0 ? "row-span-2" : i === 3 ? "col-span-2" : ""}
                >
                  <Link
                    to="/explore"
                    search={{ category: c.id }}
                    className="relative flex h-full flex-col justify-end overflow-hidden rounded-[26px] bg-card p-3.5 shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    <Photo
                      src={c.image}
                      alt=""
                      className={
                        i === 0
                          ? "absolute inset-0 size-full"
                          : i === 3
                            ? "absolute inset-y-0 right-0 h-full w-28"
                            : "absolute inset-y-0 right-0 h-full w-[68px]"
                      }
                    />
                    <div className={i === 0 ? "relative rounded-2xl bg-card/90 p-2.5 backdrop-blur-sm" : "relative max-w-[62%]"}>
                      <p className="font-display text-[15px] leading-tight font-bold">{c.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {i === 0 || i === 3 ? `${c.blurb} · ` : ""}from {rupees(c.fromPrice)}
                      </p>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </motion.section>

          {/* 5. Recommended: single featured card */}
          {recommended && (
            <motion.section {...rise} className="mt-7">
              <SectionHeader title="Recommended For You" subtitle="Most jobs completed near you" />
              <FeaturedCard {...recommended} reason="Top pick nearby" />
            </motion.section>
          )}

          {/* 6. Recently viewed: light pills */}
          <motion.section {...rise} className="mt-7">
            <SectionHeader title="Recently Viewed" />
            {viewed.length === 0 ? (
              <div className="mx-5 flex items-center gap-3 rounded-[22px] border border-dashed border-gold/60 px-4 py-4 text-[13px] text-muted-foreground">
                <Eye className="size-5 shrink-0 text-honey" />
                Profiles you open will wait for you here.
              </div>
            ) : (
              <div className="no-scrollbar flex gap-2.5 overflow-x-auto px-5 pb-1">
                {viewed.map((w) => (
                  <Link
                    key={w.id}
                    to="/worker/$workerId"
                    params={{ workerId: w.id }}
                    className="flex shrink-0 items-center gap-2.5 rounded-full bg-card py-1.5 pr-4 pl-1.5 shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    <Photo src={w.photo} alt="" className="size-10 rounded-full object-top" />
                    <span>
                      <span className="block text-[13px] leading-tight font-semibold">{w.name}</span>
                      <span className="block text-[11px] text-muted-foreground">{w.profession}</span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </motion.section>

          {/* 7. Trusted: honey panel */}
          {trusted.length > 0 && (
            <motion.section {...rise} className="mt-7 px-5">
              <div className="rounded-[30px] bg-accent p-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-full bg-success text-on-photo">
                    <ShieldCheck className="size-5" />
                  </span>
                  <div>
                    <h2 className="text-[18px] font-extrabold">Trusted Professionals</h2>
                    <p className="text-[13px] text-muted-foreground">Carry the WorkBee verified badge</p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  {trusted.slice(0, 4).map(({ worker, distanceKm }) => (
                    <Link
                      key={worker.id}
                      to="/worker/$workerId"
                      params={{ workerId: worker.id }}
                      className="rounded-[22px] bg-card p-2.5 shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                    >
                      <Photo src={worker.photo} alt={worker.name} className="aspect-[5/4] w-full rounded-2xl object-top" />
                      <div className="mt-2 flex items-center gap-1">
                        <p className="truncate font-display text-[13.5px] font-bold">{worker.name}</p>
                        <Verified className="size-3.5" />
                      </div>
                      <p className="truncate text-[11.5px] text-muted-foreground">
                        {worker.profession} · {formatKm(distanceKm)}
                      </p>
                      <Rating value={worker.rating} className="mt-0.5 text-xs" />
                    </Link>
                  ))}
                </div>
              </div>
            </motion.section>
          )}
        </>
      )}

      <LocationSheet open={locOpen} onOpenChange={setLocOpen} />
    </div>
  );
}
