import { Link } from "@tanstack/react-router";
import { Briefcase, Clock3, MapPin, X } from "lucide-react";
import { motion } from "motion/react";
import type { MouseEvent, ReactNode } from "react";

import { formatKm } from "@/lib/workbee/geo";
import { rupees } from "@/lib/workbee/pricing";
import type { Worker } from "@/lib/workbee/types";
import { cn } from "@/lib/utils";

import { Availability, btnClass, FavoriteButton, Photo, Rating, Verified } from "./ui";

/** Names the tapped photo so it flies into the profile header during the screen change. */
function tagPhoto(e: MouseEvent<HTMLElement>) {
  const img = e.currentTarget.querySelector<HTMLElement>("[data-photo]");
  img?.style.setProperty("view-transition-name", "worker-photo");
}

function WorkerLink({ worker, className, children }: { worker: Worker; className?: string; children: ReactNode }) {
  return (
    <Link
      to="/worker/$workerId"
      params={{ workerId: worker.id }}
      onClick={tagPhoto}
      aria-label={`${worker.name}, ${worker.profession}`}
      className={cn("block outline-hidden focus-visible:ring-3 focus-visible:ring-ring", className)}
    >
      {children}
    </Link>
  );
}

interface CardProps {
  worker: Worker;
  distanceKm: number;
}

const jobs = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

/** A. Compact horizontal discovery card, for lists. */
export function CompactCard({ worker, distanceKm, rank }: CardProps & { rank?: number }) {
  return (
    <motion.div whileTap={{ scale: 0.98 }} className="relative">
      <WorkerLink worker={worker} className="flex gap-3.5 rounded-3xl bg-card p-3 shadow-card">
        <div className="relative shrink-0">
          <Photo data-photo="" src={worker.photo} alt={worker.name} className="h-[104px] w-[88px] rounded-[18px]" />
          {rank !== undefined && (
            <span className="absolute -top-1.5 -left-1.5 grid size-7 place-items-center rounded-full bg-primary font-display text-[13px] font-extrabold text-primary-foreground shadow-card">
              {rank}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 py-0.5 pr-9">
          <div className="flex items-center gap-1">
            <h3 className="truncate text-[15px] font-bold">{worker.name}</h3>
            {worker.verified && <Verified />}
          </div>
          <p className="truncate text-[13px] text-muted-foreground">
            {worker.profession} · {worker.experienceYears} yrs · {jobs(worker.completedJobs)} jobs
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Rating value={worker.rating} count={worker.reviewCount} />
            <span className="inline-flex items-center gap-1 text-[13px] text-muted-foreground">
              <MapPin className="size-3.5" aria-hidden="true" />
              {formatKm(distanceKm)}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Availability on={worker.availableNow} />
            <p className="text-[13px] text-muted-foreground">
              from <span className="font-display text-[15px] font-extrabold text-foreground">{rupees(worker.startingPrice)}</span>
            </p>
          </div>
        </div>
      </WorkerLink>
      <FavoriteButton workerId={worker.id} name={worker.name} className="absolute top-3 right-3 bg-secondary shadow-none" />
    </motion.div>
  );
}

/** B. Premium vertical card, for carousels. */
export function VerticalCard({ worker, distanceKm, priority }: CardProps & { priority?: boolean }) {
  return (
    <motion.div whileTap={{ scale: 0.97 }} className="relative w-[196px] shrink-0 snap-start">
      <WorkerLink worker={worker} className="overflow-hidden rounded-[26px] bg-card shadow-card">
        <div className="relative">
          <Photo data-photo="" src={worker.photo} alt={worker.name} {...(priority ? { priority } : {})} className="aspect-[4/5] w-full" />
          <div className="photo-scrim absolute inset-0" />
          <Availability on={worker.availableNow} className="absolute top-3 left-3 bg-card/90 backdrop-blur-sm" />
          <div className="absolute inset-x-3 bottom-3 text-on-photo">
            <div className="flex items-center gap-1">
              <h3 className="truncate text-[16px] font-bold">{worker.name}</h3>
              {worker.verified && <Verified />}
            </div>
            <p className="truncate text-[13px] opacity-85">{worker.profession}</p>
          </div>
        </div>
        <div className="space-y-2 p-3.5">
          <div className="flex items-center justify-between">
            <Rating value={worker.rating} count={worker.reviewCount} />
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3.5" aria-hidden="true" />
              {formatKm(distanceKm)}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="size-3.5" aria-hidden="true" />
              {worker.experienceYears} yrs
            </span>
            <span className="inline-flex items-center gap-1">
              <Briefcase className="size-3.5" aria-hidden="true" />
              {jobs(worker.completedJobs)} jobs
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Starts at <span className="font-display text-[15px] font-extrabold text-foreground">{rupees(worker.startingPrice)}</span>
          </p>
        </div>
      </WorkerLink>
      <FavoriteButton workerId={worker.id} name={worker.name} className="absolute top-2.5 right-2.5" />
    </motion.div>
  );
}

/** C. Featured professional card: one worker, given the whole width. */
export function FeaturedCard({ worker, distanceKm, reason }: CardProps & { reason: string }) {
  return (
    <motion.div whileTap={{ scale: 0.985 }} className="relative mx-5">
      <WorkerLink worker={worker} className="relative overflow-hidden rounded-[28px] bg-brand-black text-on-photo shadow-float">
        <div className="absolute -top-16 -left-10 size-48 rounded-full bg-primary/25 blur-3xl" />
        <div className="relative grid grid-cols-[minmax(0,1fr)_136px] gap-3">
          <div className="min-w-0 py-5 pl-5">
            <span className="inline-flex rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground">{reason}</span>
            <div className="mt-3 flex items-center gap-1.5">
              <h3 className="truncate text-[20px] font-extrabold">{worker.name}</h3>
              {worker.verified && <Verified className="size-[18px]" />}
            </div>
            <p className="text-[13px] opacity-75">
              {worker.profession} · {formatKm(distanceKm)} away
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
              <Rating value={worker.rating} count={worker.reviewCount} />
              <span className="opacity-75">{worker.experienceYears} yrs</span>
              <span className="opacity-75">{jobs(worker.completedJobs)} jobs</span>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <span className="rounded-full bg-on-photo/12 px-3 py-1.5 text-[13px]">
                from <b className="font-display text-primary">{rupees(worker.startingPrice)}</b>
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs opacity-85">
                <span className={cn("size-1.5 rounded-full", worker.availableNow ? "bg-success pulse-live" : "bg-on-photo/50")} />
                {worker.availableNow ? "Available now" : "Busy"}
              </span>
            </div>
          </div>
          <Photo data-photo="" src={worker.photo} alt={worker.name} className="h-full min-h-[196px] w-full rounded-l-[28px] bg-brand-black" />
        </div>
      </WorkerLink>
      <FavoriteButton workerId={worker.id} name={worker.name} className="absolute top-3 right-3" />
    </motion.div>
  );
}

/** D. Map preview card: shown when a marker is tapped. */
export function MapPreviewCard({ worker, distanceKm, onClose }: CardProps & { onClose: () => void }) {
  return (
    <motion.div
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 40, opacity: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      className="rounded-[26px] bg-card p-3 shadow-float"
    >
      <div className="flex gap-3">
        <Photo src={worker.photo} alt={worker.name} className="size-[76px] shrink-0 rounded-[18px]" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <h3 className="truncate text-[15px] font-bold">{worker.name}</h3>
            {worker.verified && <Verified />}
          </div>
          <p className="truncate text-[13px] text-muted-foreground">
            {worker.profession} · {formatKm(distanceKm)} · {worker.experienceYears} yrs
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <Rating value={worker.rating} count={worker.reviewCount} />
            <Availability on={worker.availableNow} />
          </div>
        </div>
        <button
          type="button"
          aria-label="Close preview"
          onClick={onClose}
          className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <p className="mr-auto text-[13px] text-muted-foreground">
          from <span className="font-display text-base font-extrabold text-foreground">{rupees(worker.startingPrice)}</span>
        </p>
        <Link to="/worker/$workerId" params={{ workerId: worker.id }} className={btnClass("soft", "sm")}>
          Profile
        </Link>
        <Link to="/assign/$workerId" params={{ workerId: worker.id }} className={btnClass("primary", "sm")}>
          Assign work
        </Link>
      </div>
    </motion.div>
  );
}

/** E. Booking worker card: who is doing the job, inside bookings and the assign flow. */
export function BookingWorkerCard({ worker, note, right }: { worker: Worker; note?: string; right?: ReactNode }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[22px] bg-card p-3 shadow-card">
      <Photo src={worker.photo} alt={worker.name} className="size-14 rounded-2xl" />
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <p className="truncate font-display text-[15px] font-bold">{worker.name}</p>
          {worker.verified && <Verified />}
        </div>
        <p className="truncate text-[13px] text-muted-foreground">{note ?? worker.profession}</p>
        <Rating value={worker.rating} count={worker.reviewCount} className="mt-0.5 text-xs" />
      </div>
      {right}
    </div>
  );
}
