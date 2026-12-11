import { Clock, MapPin, Search, Sparkles, Wrench, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { CITY, SEARCH_HINTS } from "@/lib/workbee/catalog";
import { suggest, type Suggestion } from "@/lib/workbee/search";
import { addRecentSearch, clearRecentSearches, setLocation, useApp } from "@/lib/workbee/store";
import { cn } from "@/lib/utils";

/** Search by profession, skill, area or PIN code, with recent searches and suggestions. */
export function SearchBox({
  value,
  onChange,
  onSearch,
  trailing,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  onSearch: (q: string) => void;
  trailing?: ReactNode;
  className?: string;
}) {
  const { recentSearches } = useApp();
  const reduce = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const [hint, setHint] = useState(0);

  // The placeholder cycles only while the box is idle and motion is allowed.
  useEffect(() => {
    if (reduce || focused || value) return;
    const t = setInterval(() => setHint((h) => (h + 1) % SEARCH_HINTS.length), 2600);
    return () => clearInterval(t);
  }, [reduce, focused, value]);

  const suggestions = suggest(value);
  const open = focused && (suggestions.length > 0 || (!value && recentSearches.length > 0));

  const run = (q: string) => {
    addRecentSearch(q);
    onChange(q);
    onSearch(q);
    setFocused(false);
  };

  const pick = (s: Suggestion) => {
    if (s.kind === "area") {
      setLocation({ label: s.area.name, detail: `${CITY} ${s.area.pin}`, lat: s.area.lat, lng: s.area.lng, source: "pin" });
      toast(`Location set to ${s.area.name}`);
      onChange("");
      setFocused(false);
      return;
    }
    run(s.label);
  };

  return (
    <div className={cn("relative", className)}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          run(value);
          (document.activeElement as HTMLElement | null)?.blur();
        }}
        className={cn(
          "flex h-14 items-center gap-2 rounded-[20px] bg-card pr-2 pl-4 shadow-card ring-1 transition-shadow",
          focused ? "ring-2 ring-ring" : "ring-transparent",
        )}
      >
        <Search className="size-5 shrink-0 text-honey" aria-hidden="true" />
        <div className="relative h-full min-w-0 flex-1">
          <input
            type="search"
            value={value}
            aria-label="Search professionals, skills, areas or PIN code"
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            className="peer h-full w-full bg-transparent text-[15px] outline-hidden [&::-webkit-search-cancel-button]:hidden"
          />
          {!value && (
            <span className="pointer-events-none absolute inset-0 flex items-center overflow-hidden text-[15px] text-muted-foreground" aria-hidden="true">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={hint}
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -14, opacity: 0 }}
                  transition={{ duration: 0.28 }}
                  className="truncate"
                >
                  {SEARCH_HINTS[hint]}
                </motion.span>
              </AnimatePresence>
            </span>
          )}
        </div>
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange("");
              onSearch("");
            }}
            className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          >
            <X className="size-4" />
          </button>
        )}
        {trailing}
      </form>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            onMouseDown={(e) => e.preventDefault()}
            className="absolute inset-x-0 top-[calc(100%+8px)] z-30 overflow-hidden rounded-[22px] bg-card p-2 shadow-float"
          >
            {!value && (
              <>
                <div className="flex items-center justify-between px-3 pt-1.5 pb-1">
                  <p className="text-xs font-semibold text-muted-foreground">Recent searches</p>
                  <button type="button" onClick={clearRecentSearches} className="text-xs font-semibold text-honey">
                    Clear
                  </button>
                </div>
                {recentSearches.map((r) => (
                  <Row key={r} icon={<Clock className="size-4" />} label={r} onClick={() => run(r)} />
                ))}
              </>
            )}
            {suggestions.map((s) => (
              <Row
                key={`${s.kind}-${s.label}`}
                icon={
                  s.kind === "area" ? <MapPin className="size-4" /> : s.kind === "skill" ? <Wrench className="size-4" /> : <Sparkles className="size-4" />
                }
                label={s.label}
                note={s.kind === "area" ? "Set as location" : s.kind === "skill" ? s.category.name : "Profession"}
                onClick={() => pick(s)}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Row({ icon, label, note, onClick }: { icon: ReactNode; label: string; note?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl px-3 py-2.5 text-left outline-hidden hover:bg-secondary focus-visible:bg-secondary"
    >
      <span className="grid size-8 place-items-center rounded-full bg-accent text-honey">{icon}</span>
      <span className="truncate text-sm font-medium">{label}</span>
      {note && <span className="text-xs text-muted-foreground">{note}</span>}
    </button>
  );
}
