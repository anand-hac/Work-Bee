import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, List, Map as MapIcon, MapPin, SearchX, SlidersHorizontal } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";

import { LocationSheet } from "@/components/workbee/LocationSheet";
import { SearchBox } from "@/components/workbee/SearchBox";
import { BottomSheet, Btn, Chip, EmptyState } from "@/components/workbee/ui";
import { WbMap } from "@/components/workbee/WbMap";
import { CompactCard, MapPreviewCard } from "@/components/workbee/WorkerCards";
import { CATEGORIES, RADIUS_OPTIONS, WORKERS } from "@/lib/workbee/catalog";
import { distanceKm } from "@/lib/workbee/geo";
import {
  activeFilterCount,
  DEFAULT_FILTERS,
  filterWorkers,
  isSortId,
  SORTS,
  sortWorkers,
  type Filters,
  type SortId,
} from "@/lib/workbee/discovery";
import { useApp, workersNear } from "@/lib/workbee/store";
import type { CategoryId } from "@/lib/workbee/types";
import { cn } from "@/lib/utils";

interface ExploreSearch {
  q?: string;
  category?: string;
  sort?: string;
  view?: string;
}

export const Route = createFileRoute("/explore")({
  validateSearch: (s: Record<string, unknown>): ExploreSearch => {
    const out: ExploreSearch = {};
    for (const key of ["q", "category", "sort", "view"] as const) {
      const v = s[key];
      if (typeof v === "string" && v) out[key] = v;
    }
    return out;
  },
  head: () => ({
    meta: [
      { title: "Explore professionals — WorkBee" },
      { name: "description", content: "Search, filter and sort local professionals by profession, distance, rating, price and availability." },
      { property: "og:title", content: "Explore professionals — WorkBee" },
      { property: "og:description", content: "Search, filter and sort local professionals by profession, distance, rating, price and availability." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Explore,
});

const LANGS = ["English", "Hindi", "Kannada", "Tamil", "Telugu", "Marathi", "Malayalam"];

function Explore() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { location } = useApp();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [sheet, setSheet] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [text, setText] = useState(search.q ?? "");

  const category = CATEGORIES.find((c) => c.id === search.category)?.id;
  const sort: SortId = isSortId(search.sort) ? search.sort : "recommended";
  const mapView = search.view === "map";
  const patch = (p: ExploreSearch) => navigate({ to: ".", search: (prev) => ({ ...prev, ...p }), replace: true });
  const drop = (key: keyof ExploreSearch) =>
    navigate({
      to: ".",
      search: (prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      },
      replace: true,
    });

  const nearPool = workersNear(location);
  const usingGlobalFallback = nearPool.length === 0 && WORKERS.length > 0;
  const basePool = usingGlobalFallback
    ? WORKERS.map((worker) => ({ worker, distanceKm: distanceKm(worker, location) })).sort((a, b) => a.distanceKm - b.distanceKm)
    : nearPool;
  const activeFilters = usingGlobalFallback ? { ...filters, radius: Number.POSITIVE_INFINITY } : filters;
  const results = sortWorkers(filterWorkers(basePool, activeFilters, { category, q: search.q }), sort);
  const count = activeFilterCount(filters);
  const picked = results.find((r) => r.worker.id === selected);

  return (
    <div className="pb-32">
      <header className="px-5 pt-4">
        <button
          type="button"
          onClick={() => setLocOpen(true)}
          aria-label={`Change location, currently ${location.label}`}
          className="flex items-center gap-1 rounded-md outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
        >
          <MapPin className="size-4 fill-primary text-brand-black" aria-hidden="true" />
          <span className="text-[13px] font-semibold">{location.label}</span>
          <span className="text-[13px] text-muted-foreground">· {location.detail}</span>
          <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
        </button>
        <h1 className="mt-1 text-[26px] font-extrabold">Explore</h1>
      </header>

      <div className="sticky top-0 z-20 bg-background/92 px-5 pt-3 pb-3 backdrop-blur-md">
        <SearchBox
          value={text}
          onChange={setText}
          onSearch={(q) => (q ? patch({ q }) : drop("q"))}
          trailing={
            <button
              type="button"
              onClick={() => setSheet(true)}
              aria-label={count ? `Filters, ${count} active` : "Filters"}
              className="relative grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-black text-primary outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <SlidersHorizontal className="size-[18px]" />
              {count > 0 && (
                <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground ring-2 ring-background">
                  {count}
                </span>
              )}
            </button>
          }
        />
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Profession">
        <Chip active={!category} onClick={() => drop("category")}>
          All
        </Chip>
        {CATEGORIES.map((c) => (
          <Chip key={c.id} active={category === c.id} onClick={() => (category === c.id ? drop("category") : patch({ category: c.id }))}>
            <img src={c.image} alt="" className="-ml-2.5 size-6 rounded-full" />
            {c.name}
          </Chip>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2 px-5" role="group" aria-label="Search radius">
        <span className="text-xs font-semibold text-muted-foreground">Within</span>
        <div className="flex flex-1 rounded-full bg-secondary p-1">
          {RADIUS_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={filters.radius === r}
              onClick={() => setFilters({ ...filters, radius: r })}
              className="relative flex-1 rounded-full py-1.5 text-xs font-semibold outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              {filters.radius === r && (
                <motion.span layoutId="radius-pill" className="absolute inset-0 rounded-full bg-card shadow-card" transition={{ type: "spring", stiffness: 420, damping: 34 }} />
              )}
              <span className="relative">{r} km</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-5">
        <p className="truncate text-[13px] text-muted-foreground" aria-live="polite">
          <span className="font-display text-base font-extrabold text-foreground">{results.length}</span>{" "}
          {results.length === 1 ? "professional" : "professionals"}
        </p>
        <label className="relative">
          <span className="sr-only">Sort by</span>
          <select
            value={sort}
            onChange={(e) => patch({ sort: e.target.value })}
            className="h-9 appearance-none rounded-full bg-card pr-8 pl-3.5 text-[13px] font-semibold shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-2.5 right-2.5 size-4 text-muted-foreground" aria-hidden="true" />
        </label>
        <div className="flex rounded-full bg-card p-1 shadow-card" role="group" aria-label="View">
          {[
            { id: "list", icon: List, label: "List view" },
            { id: "map", icon: MapIcon, label: "Map view" },
          ].map(({ id, icon: Icon, label }) => {
            const on = (id === "map") === mapView;
            return (
              <button
                key={id}
                type="button"
                aria-label={label}
                aria-pressed={on}
                onClick={() => (id === "map" ? patch({ view: "map" }) : drop("view"))}
                className={cn("grid size-7 place-items-center rounded-full outline-hidden focus-visible:ring-3 focus-visible:ring-ring", on && "bg-primary text-primary-foreground")}
              >
                <Icon className="size-4" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4">
        {results.length === 0 ? (
          <EmptyState
            icon={<SearchX className="size-7" />}
            title="No professionals match"
            body="Try a wider radius, another profession or fewer filters."
            action={
              <Btn
                size="md"
                variant="ink"
                onClick={() => {
                  setFilters({ ...DEFAULT_FILTERS, radius: 50 });
                  setText("");
                  navigate({ to: ".", search: {}, replace: true });
                }}
              >
                Clear search and filters
              </Btn>
            }
          />
        ) : mapView ? (
          <div className="relative mx-5 overflow-hidden rounded-[28px] shadow-card">
            <WbMap
              className="h-[440px] w-full"
              center={location}
              radiusKm={filters.radius}
              selectedId={selected}
              onSelect={(id) => id !== "me" && setSelected(id)}
              markers={[
                { id: "me", lat: location.lat, lng: location.lng, kind: "customer", label: "Your location" },
                ...results.map(({ worker: w }) => ({
                  id: w.id,
                  lat: w.lat,
                  lng: w.lng,
                  kind: w.availableNow ? ("worker" as const) : ("busy" as const),
                  photo: w.photo,
                  label: `${w.name}, ${w.profession}`,
                })),
              ]}
            />
            <div className="absolute inset-x-3 bottom-3">
              <AnimatePresence>{picked && <MapPreviewCard key={picked.worker.id} {...picked} onClose={() => setSelected(null)} />}</AnimatePresence>
            </div>
          </div>
        ) : (
          <ul className="space-y-3 px-5">
            <AnimatePresence initial={false} mode="popLayout">
              {results.map((r) => (
                <motion.li
                  key={r.worker.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.22 }}
                >
                  <CompactCard {...r} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>

      <FilterSheet
        open={sheet}
        onOpenChange={setSheet}
        value={filters}
        category={category}
        onApply={(f, c) => {
          setFilters(f);
          if (c) patch({ category: c });
          else drop("category");
          setSheet(false);
        }}
      />
      <LocationSheet open={locOpen} onOpenChange={setLocOpen} />
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="mt-5 first:mt-0">
      <legend className="mb-2 text-[13px] font-bold">{title}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between rounded-[18px] bg-card px-4 py-3 text-sm font-semibold shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
    >
      {label}
      <span className={cn("flex h-6 w-11 items-center rounded-full p-0.5 transition-colors", on ? "bg-success" : "bg-border")}>
        <motion.span layout className={cn("size-5 rounded-full bg-card shadow-card", on && "ml-auto")} />
      </span>
    </button>
  );
}

function FilterSheet({
  open,
  onOpenChange,
  value,
  category,
  onApply,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  value: Filters;
  category: CategoryId | undefined;
  onApply: (f: Filters, category: CategoryId | undefined) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [cat, setCat] = useState(category);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(value);
      setCat(category);
    }
  }
  const set = (p: Partial<Filters>) => setDraft((d) => ({ ...d, ...p }));
  const flip = (key: "skills" | "languages", v: string) => {
    const next = draft[key].includes(v) ? draft[key].filter((x) => x !== v) : [...draft[key], v];
    set(key === "skills" ? { skills: next } : { languages: next });
  };
  const skills = cat ? (CATEGORIES.find((c) => c.id === cat)?.skills ?? []) : [];

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Filters"
      description="Narrow down who you see."
      footer={
        <>
          <Btn
            variant="soft"
            className="flex-1"
            onClick={() => {
              setDraft(DEFAULT_FILTERS);
              setCat(undefined);
            }}
          >
            Reset
          </Btn>
          <Btn className="flex-[1.4]" onClick={() => onApply(draft, cat)}>
            Apply filters
          </Btn>
        </>
      }
    >
      <Group title="Profession">
        <Chip active={!cat} onClick={() => setCat(undefined)}>
          Any
        </Chip>
        {CATEGORIES.map((c) => (
          <Chip
            key={c.id}
            active={cat === c.id}
            onClick={() => {
              setCat(c.id);
              set({ skills: [] });
            }}
          >
            {c.name}
          </Chip>
        ))}
      </Group>
      <Group title="Distance">
        {RADIUS_OPTIONS.map((r) => (
          <Chip key={r} active={draft.radius === r} onClick={() => set({ radius: r })}>
            {r} km
          </Chip>
        ))}
      </Group>
      <Group title="Experience">
        {[0, 3, 5, 10].map((n) => (
          <Chip key={n} active={draft.minExp === n} onClick={() => set({ minExp: n })}>
            {n === 0 ? "Any" : `${n}+ years`}
          </Chip>
        ))}
      </Group>
      <Group title="Rating">
        {[0, 4.5, 4.7, 4.8].map((n) => (
          <Chip key={n} active={draft.minRating === n} onClick={() => set({ minRating: n })}>
            {n === 0 ? "Any" : `${n}+`}
          </Chip>
        ))}
      </Group>
      <Group title="Starting price">
        {[0, 299, 399, 499].map((n) => (
          <Chip key={n} active={draft.maxPrice === n} onClick={() => set({ maxPrice: n })}>
            {n === 0 ? "Any" : `Up to ₹${n}`}
          </Chip>
        ))}
      </Group>
      <div className="mt-5 space-y-2">
        <Toggle label="Available now" on={draft.availableNow} onChange={(v) => set({ availableNow: v })} />
        <Toggle label="Verified only" on={draft.verified} onChange={(v) => set({ verified: v })} />
      </div>
      <Group title="Skills">
        {skills.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">Pick a profession to choose skills.</p>
        ) : (
          skills.map((s) => (
            <Chip key={s} active={draft.skills.includes(s)} onClick={() => flip("skills", s)}>
              {s}
            </Chip>
          ))
        )}
      </Group>
      <Group title="Languages">
        {LANGS.map((l) => (
          <Chip key={l} active={draft.languages.includes(l)} onClick={() => flip("languages", l)}>
            {l}
          </Chip>
        ))}
      </Group>
    </BottomSheet>
  );
}
