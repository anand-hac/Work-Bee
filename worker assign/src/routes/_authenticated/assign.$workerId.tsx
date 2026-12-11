import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { Check, Home, LocateFixed, MapPin, MapPinned, Sparkles, UserCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { BeeMark } from "@/components/workbee/Logo";
import { Btn, Chip, Field, inputClass, Photo, ScreenHeader, StickyBar } from "@/components/workbee/ui";
import { WbMap } from "@/components/workbee/WbMap";
import { BookingWorkerCard } from "@/components/workbee/WorkerCards";
import { addDays, dayKey, prettyDay, slotPassed } from "@/lib/workbee/dates";
import { CATEGORIES, categoryById, SLOTS, workerById } from "@/lib/workbee/catalog";
import { distanceKm, formatKm } from "@/lib/workbee/geo";
import { isSlotFree } from "@/lib/workbee/matching";
import { buildBill, rupees } from "@/lib/workbee/pricing";
import { busySlots, candidatesFor, submitBooking, useApp, type BookingDraft, type SubmitStage } from "@/lib/workbee/store";
import type { CategoryId, SavedAddress } from "@/lib/workbee/types";
import { cn } from "@/lib/utils";

interface AssignSearch {
  date?: string;
  slot?: string;
}

export const Route = createFileRoute("/_authenticated/assign/$workerId")({
  validateSearch: (s: Record<string, unknown>): AssignSearch => {
    const out: AssignSearch = {};
    const date = s["date"];
    const slot = s["slot"];
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) out.date = date;
    if (typeof slot === "string" && SLOTS.includes(slot)) out.slot = slot;
    return out;
  },
  head: () => ({
    meta: [
      { title: "Assign work — WorkBee" },
      { name: "description", content: "Describe the job, choose where and when, and assign it to a WorkBee professional." },
      { property: "og:title", content: "Assign work — WorkBee" },
      { property: "og:description", content: "Describe the job, choose where and when, and assign it to a WorkBee professional." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Assign,
});

const STEPS = ["Select service", "Describe work", "Location", "Schedule", "Assignment method", "Confirmation"];
type AddressMode = "saved" | "gps" | "map";

function Assign() {
  const { workerId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const router = useRouter();
  const { addresses, location } = useApp();
  const worker = workerById(workerId);

  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [categoryId, setCategoryId] = useState<CategoryId | null>(worker?.categoryId ?? null);
  const [skill, setSkill] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [mode, setMode] = useState<AddressMode>(addresses.length > 0 ? "saved" : "map");
  const [addressId, setAddressId] = useState(addresses[0]?.id ?? "");
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(addresses.length > 0 ? null : { lat: location.lat, lng: location.lng });
  const [line, setLine] = useState("");
  const [locating, setLocating] = useState(false);
  const [date, setDate] = useState(search.date ?? dayKey(new Date()));
  const [slot, setSlot] = useState(search.slot ?? "");
  const [method, setMethod] = useState<"specific" | "auto">(worker ? "specific" : "auto");
  const [stage, setStage] = useState<SubmitStage | null>(null);
  const [failed, setFailed] = useState<keyof typeof FAILURES | null>(null);

  const category = categoryId ? categoryById(categoryId) : null;
  const specific = method === "specific" && worker !== undefined;
  const address: SavedAddress | null =
    mode === "saved"
      ? (addresses.find((a) => a.id === addressId) ?? null)
      : point
        ? { id: mode, label: mode === "gps" ? "Current location" : "Pinned location", line: line.trim(), ...point }
        : null;
  const busy = busySlots();
  const slotFree = (s: string) => !slotPassed(date, s) && (!specific || isSlotFree(worker, date, s, busy));
  const estimate = specific ? worker.startingPrice : (category?.fromPrice ?? 0);
  const bill = buildBill(estimate);

  const validate = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (step === 0) {
      if (!categoryId) e["category"] = "Choose the kind of service you need.";
      if (!skill) e["skill"] = "Choose what needs doing.";
    }
    if (step === 1 && description.trim().length < 10) e["description"] = "Describe the work in at least 10 characters.";
    if (step === 2) {
      if (!address) e["address"] = mode === "saved" ? "Choose an address." : mode === "gps" ? "Tap the button to use your location." : "Tap the map to drop a pin.";
      else if (mode !== "saved" && line.trim().length < 5) e["line"] = "Add your flat or house number and street.";
      else if (specific && distanceKm(worker, address) > worker.serviceRadiusKm) {
        e["address"] = `${worker.name} travels up to ${worker.serviceRadiusKm} km and this address is ${formatKm(distanceKm(worker, address))} away. Pick another address, or choose automatic matching later.`;
      }
    }
    if (step === 3) {
      if (!slot) e["slot"] = "Choose a time slot.";
      else if (!slotFree(slot)) e["slot"] = "That time is no longer free. Choose another.";
    }
    return e;
  };

  const go = (n: number) => {
    setDir(n > step ? 1 : -1);
    setErrors({});
    setStep(n);
    window.scrollTo({ top: 0 });
  };

  const next = () => {
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    go(step + 1);
  };

  const locate = () => {
    if (!("geolocation" in navigator)) {
      toast.error("This device does not share its location.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        toast.error("Could not get your location. Allow location access and try again.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const confirm = async () => {
    if (!categoryId || !address) return;
    const draft: BookingDraft = {
      workerId: specific ? worker.id : null,
      categoryId,
      skill,
      description: description.trim(),
      instructions: instructions.trim(),
      address,
      date,
      slot,
      method: specific ? "specific" : "auto",
    };
    setFailed(null);
    const res = await submitBooking(draft, setStage);
    if (res.ok) {
      await navigate({ to: "/confirmed/$bookingId", params: { bookingId: res.booking.id }, replace: true });
    } else {
      setStage(null);
      setFailed(res.reason);
    }
  };

  const previewMatch =
    step === 5 && !specific && categoryId && address
      ? candidatesFor({ workerId: null, categoryId, skill, description, instructions, address, date, slot, method: "auto" })[0]
      : undefined;

  return (
    <div className="pb-32">
      <ScreenHeader
        title="Assign work"
        subtitle={`Step ${step + 1} of ${STEPS.length} · ${STEPS[step]}`}
        onBack={() => (step === 0 ? router.history.back() : go(step - 1))}
      />
      <div className="flex gap-1.5 px-5" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label="Progress">
        {STEPS.map((s, i) => (
          <span key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
            <motion.span className="block h-full rounded-full bg-primary" initial={false} animate={{ width: i <= step ? "100%" : "0%" }} transition={{ duration: 0.35 }} />
          </span>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false} custom={dir}>
        <motion.div
          key={step}
          custom={dir}
          initial={{ opacity: 0, x: dir * 36 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir * -36 }}
          transition={{ duration: 0.22 }}
          className="px-5 pt-6"
        >
          <h2 className="text-[24px] leading-tight font-extrabold">{HEADINGS[step]}</h2>

          {step === 0 && (
            <div className="mt-5 space-y-5">
              {worker && <BookingWorkerCard worker={worker} note={`Selected professional · ${worker.profession}`} />}
              <Field group label="Service category" error={errors["category"]}>
                {worker ? (
                  <div className="flex items-center gap-3 rounded-[20px] bg-card p-2.5 shadow-card">
                    <Photo src={categoryById(worker.categoryId).image} alt="" className="size-12 rounded-2xl" />
                    <span className="font-display font-bold">{categoryById(worker.categoryId).name}</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2.5">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={categoryId === c.id}
                        onClick={() => {
                          setCategoryId(c.id);
                          setSkill("");
                        }}
                        className={cn(
                          "rounded-[20px] bg-card p-2 text-center shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                          categoryId === c.id && "ring-2 ring-primary",
                        )}
                      >
                        <Photo src={c.image} alt="" className="aspect-square w-full rounded-2xl" />
                        <span className="mt-1.5 block text-xs leading-tight font-semibold">{c.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </Field>
              {category && (
                <Field group label="What needs doing?" error={errors["skill"]}>
                  <div className="flex flex-wrap gap-2">
                    {(worker ? worker.skills : category.skills).map((s) => (
                      <Chip key={s} active={skill === s} onClick={() => setSkill(s)}>
                        {s}
                      </Chip>
                    ))}
                  </div>
                </Field>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="mt-5 space-y-5">
              <Field label="Work description" error={errors["description"]}>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  maxLength={500}
                  aria-invalid={Boolean(errors["description"])}
                  placeholder="For example: the bedroom fan makes a grinding noise and wobbles at high speed."
                  className={cn(inputClass, "resize-none")}
                />
              </Field>
              <Field label="Additional instructions (optional)">
                <input
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  maxLength={200}
                  placeholder="Gate code, parking, pets…"
                  className={inputClass}
                />
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="mt-5">
              <div className="flex rounded-full bg-secondary p-1" role="group" aria-label="Address source">
                {(
                  [
                    { id: "saved", label: "Saved", icon: Home },
                    { id: "gps", label: "Current GPS", icon: LocateFixed },
                    { id: "map", label: "Pick on map", icon: MapPinned },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={mode === id}
                    onClick={() => {
                      setMode(id);
                      setPoint(id === "map" ? { lat: location.lat, lng: location.lng } : null);
                      setErrors({});
                    }}
                    className="relative flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-semibold outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    {mode === id && <motion.span layoutId="addr-pill" className="absolute inset-0 rounded-full bg-card shadow-card" />}
                    <Icon className="relative size-3.5" />
                    <span className="relative">{label}</span>
                  </button>
                ))}
              </div>

              {mode === "saved" && (
                <ul className="mt-4 space-y-2.5">
                  {addresses.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        aria-pressed={addressId === a.id}
                        onClick={() => setAddressId(a.id)}
                        className={cn(
                          "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[22px] bg-card p-3.5 text-left shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                          addressId === a.id && "ring-2 ring-primary",
                        )}
                      >
                        <span className="grid size-10 place-items-center rounded-full bg-accent text-honey">
                          <MapPin className="size-5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-display text-[15px] font-bold">{a.label}</span>
                          <span className="block truncate text-[13px] text-muted-foreground">{a.line}</span>
                        </span>
                        <span className={cn("grid size-6 place-items-center rounded-full", addressId === a.id ? "bg-primary text-primary-foreground" : "bg-secondary")}>
                          {addressId === a.id && <Check className="size-4" />}
                        </span>
                      </button>
                    </li>
                  ))}
                  {addresses.length === 0 && <li className="text-sm text-muted-foreground">No saved addresses yet. Use GPS or the map.</li>}
                </ul>
              )}

              {mode === "gps" && !point && (
                <Btn variant="ink" className="mt-4 w-full" onClick={locate} disabled={locating}>
                  <LocateFixed className={cn("size-5", locating && "animate-spin")} />
                  {locating ? "Finding you…" : "Use my current location"}
                </Btn>
              )}

              {mode !== "saved" && point && (
                <div className="mt-4 space-y-4">
                  <div className="overflow-hidden rounded-[24px] shadow-card">
                    <WbMap
                      className="h-52 w-full"
                      center={point}
                      zoom={14}
                      markers={[{ id: "me", ...point, kind: "customer", label: "Job location" }]}
                      {...(mode === "map" ? { onPick: setPoint } : {})}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {mode === "map" ? "Tap the map to move the pin to your door." : "This is where your device says you are."}
                  </p>
                  <Field label="Address details" error={errors["line"]}>
                    <input
                      value={line}
                      onChange={(e) => setLine(e.target.value)}
                      aria-invalid={Boolean(errors["line"])}
                      placeholder="Flat / house no., street, landmark"
                      className={inputClass}
                    />
                  </Field>
                </div>
              )}
              {errors["address"] && (
                <p role="alert" className="mt-3 rounded-2xl bg-danger-soft px-4 py-3 text-[13px] font-medium text-destructive">
                  {errors["address"]}
                </p>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="mt-5">
              <div className="flex gap-2" role="group" aria-label="Day">
                {[0, 1].map((n) => {
                  const key = dayKey(addDays(new Date(), n));
                  return (
                    <Chip key={n} active={date === key} onClick={() => (setDate(key), setSlot(""))}>
                      {n === 0 ? "Today" : "Tomorrow"}
                    </Chip>
                  );
                })}
                <label className={cn("relative inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold shadow-card", date > dayKey(addDays(new Date(), 1)) ? "bg-ink text-ink-foreground" : "bg-card")}>
                  {date > dayKey(addDays(new Date(), 1)) ? prettyDay(date) : "Choose date"}
                  <input
                    type="date"
                    aria-label="Choose date"
                    min={dayKey(new Date())}
                    max={dayKey(addDays(new Date(), 30))}
                    value={date}
                    onChange={(e) => {
                      if (e.target.value) {
                        setDate(e.target.value);
                        setSlot("");
                      }
                    }}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
              </div>
              <Field group label={`Available time slots · ${prettyDay(date)}`} error={errors["slot"]}>
                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  {SLOTS.map((s) => {
                    const free = slotFree(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        disabled={!free}
                        aria-pressed={slot === s}
                        onClick={() => setSlot(s)}
                        className={cn(
                          "h-12 rounded-2xl text-[13px] font-semibold outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                          slot === s ? "bg-primary text-primary-foreground shadow-glow" : "bg-card shadow-card",
                          !free && "bg-muted text-muted-foreground line-through shadow-none",
                        )}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </Field>
              {specific && <p className="mt-3 text-xs text-muted-foreground">Showing times {worker.name} is free.</p>}
            </div>
          )}

          {step === 4 && (
            <div className="mt-5 space-y-3" role="radiogroup" aria-label="Assignment method">
              <MethodCard
                active={specific}
                disabled={!worker}
                onClick={() => setMethod("specific")}
                icon={<UserCheck className="size-5" />}
                title={worker ? `Assign to ${worker.name}` : "Select a specific worker"}
                body={worker ? "Your request goes only to this professional." : "Open a professional's profile and tap Assign Work to use this."}
              />
              <MethodCard
                active={!specific}
                onClick={() => setMethod("auto")}
                icon={<Sparkles className="size-5" />}
                title="Find the best available worker"
                body="WorkBee ranks everyone free in your slot by skills, distance, availability, rating, experience and reliability."
              />
            </div>
          )}

          {step === 5 && category && address && (
            <div className="mt-5 space-y-3">
              {specific ? (
                <BookingWorkerCard worker={worker} />
              ) : previewMatch ? (
                <BookingWorkerCard worker={previewMatch.worker} note={`Best match right now · ${formatKm(previewMatch.distanceKm)} away`} />
              ) : (
                <p className="rounded-[22px] bg-danger-soft p-4 text-sm font-medium text-destructive">
                  No professional is free for this service, address and time. Go back and try another slot.
                </p>
              )}
              <dl className="divide-y rounded-[24px] bg-card px-4 shadow-card">
                <Row label="Service" value={`${category.name} · ${skill}`} />
                <Row label="Work" value={description.trim()} />
                {instructions.trim() && <Row label="Instructions" value={instructions.trim()} />}
                <Row label="Address" value={`${address.label} — ${address.line}`} />
                <Row label="Schedule" value={`${prettyDay(date)}, ${slot}`} />
                <Row label="Assignment" value={specific ? "Specific professional" : "Automatic matching"} />
              </dl>
              <dl className="rounded-[24px] bg-card p-4 shadow-card">
                <Money label="Service charge (estimate)" value={bill.service} />
                <Money label="Platform fee" value={bill.platformFee} />
                <Money label="Tax" value={bill.tax} />
                <div className="mt-2 flex items-center justify-between border-t pt-3">
                  <dt className="font-display font-bold">Estimated amount</dt>
                  <dd className="font-display text-[20px] font-extrabold">{rupees(bill.total)}</dd>
                </div>
              </dl>
              <p className="text-xs text-muted-foreground">You pay after the work is done. The final amount follows the professional's quote.</p>
              {failed && (
                <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-[13px] font-medium text-destructive">
                  {FAILURES[failed]}
                </p>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <StickyBar>
        {step < 5 ? (
          <Btn className="w-full" onClick={next}>
            Continue
          </Btn>
        ) : (
          <div className="flex gap-3">
            {failed && (
              <Btn variant="soft" className="flex-1" onClick={() => go(3)}>
                Change time
              </Btn>
            )}
            <Btn className="flex-[1.6]" onClick={confirm} disabled={stage !== null || (!specific && !previewMatch)}>
              Confirm Assignment
            </Btn>
          </div>
        )}
      </StickyBar>

      <AnimatePresence>{stage && <Matching stage={stage} />}</AnimatePresence>
      {!worker && workerId !== "auto" && (
        <p className="px-5 pt-4 text-center text-xs text-muted-foreground">
          That professional was not found, so WorkBee will match you automatically.{" "}
          <Link to="/explore" className="font-semibold text-honey">
            Browse professionals
          </Link>
        </p>
      )}
    </div>
  );
}

const FAILURES = {
  no_worker: "No professional is free for that time. Nothing was booked. Try another time slot.",
  slot_taken: "That time was just taken by someone else. Nothing was booked. Choose another time.",
  out_of_range: "That address is outside the professional's service area. Nothing was booked.",
  error: "Something went wrong and nothing was booked. Please try again.",
};

const HEADINGS = [
  "What do you need help with?",
  "Tell us about the work",
  "Where should they come?",
  "When works for you?",
  "Who should do it?",
  "Check and confirm",
];

function MethodCard({
  active,
  disabled,
  onClick,
  icon,
  title,
  body,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  icon: ReactNode;
  title: string;
  body: string;
}) {
  return (
    <motion.button
      type="button"
      role="radio"
      aria-checked={active}
      disabled={disabled}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={cn(
        "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3.5 rounded-[24px] bg-card p-4 text-left shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-50",
        active && "ring-2 ring-primary",
      )}
    >
      <span className={cn("grid size-11 place-items-center rounded-full", active ? "bg-primary text-primary-foreground" : "bg-accent text-honey")}>{icon}</span>
      <span>
        <span className="block font-display text-[16px] font-bold">{title}</span>
        <span className="mt-1 block text-[13px] leading-snug text-muted-foreground">{body}</span>
      </span>
      <span className={cn("mt-1 grid size-6 place-items-center rounded-full", active ? "bg-primary text-primary-foreground" : "bg-secondary")}>
        {active && <Check className="size-4" />}
      </span>
    </motion.button>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[92px_minmax(0,1fr)] gap-3 py-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words">{value}</dd>
    </div>
  );
}

function Money({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between py-1 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{rupees(value)}</dd>
    </div>
  );
}

function Matching({ stage }: { stage: SubmitStage }) {
  const text =
    stage.stage === "finding"
      ? { title: "Finding the right professional", body: "Checking skills, distance and who is free in your slot." }
      : { title: `Sending your request to ${stage.worker.name}`, body: "One moment…" };
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="status"
      aria-live="polite"
      className="app-fixed inset-y-0 z-50 flex flex-col items-center justify-center bg-background/96 px-8 text-center backdrop-blur-md"
    >
      <div className="relative grid size-40 place-items-center">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="absolute inset-0 rounded-full border-2 border-gold"
            animate={{ scale: [0.5, 1.25], opacity: [0.7, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.6, ease: "easeOut" }}
          />
        ))}
        {stage.stage === "finding" ? (
          <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}>
            <BeeMark size={76} flapping />
          </motion.div>
        ) : (
          <motion.img
            key={stage.worker.id}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            src={stage.worker.photo}
            alt=""
            className="size-24 rounded-full object-cover object-top shadow-float ring-4 ring-primary"
          />
        )}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={stage.stage} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
          <h2 className="mt-8 text-[22px] font-extrabold">{text.title}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{text.body}</p>
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}
