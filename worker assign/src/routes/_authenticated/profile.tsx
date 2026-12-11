import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  ClipboardList,
  ChevronRight,
  CreditCard,
  FileText,
  Globe,
  Heart,
  History,
  LifeBuoy,
  Lock,
  LogOut,
  MapPin,
  Moon,
  Pencil,
  ReceiptText,
  Trash2,
  UserRound,
} from "lucide-react";
import { motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { paymentLabel } from "@/components/workbee/booking-bits";
import { BottomSheet, Btn, Chip, EmptyState, Field, inputClass } from "@/components/workbee/ui";
import { CompactCard } from "@/components/workbee/WorkerCards";
import { prettyTime } from "@/lib/workbee/dates";
import { AREAS, CITY, LANGUAGES, workerById } from "@/lib/workbee/catalog";
import { distanceKm } from "@/lib/workbee/geo";
import { buildBill, rupees } from "@/lib/workbee/pricing";
import { addAddress, removeAddress, setLanguage, setTheme, signOut, updateProfile, useApp } from "@/lib/workbee/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Your profile — WorkBee" },
      { name: "description", content: "Your WorkBee details, saved addresses, favourite professionals, payments and settings." },
      { property: "og:title", content: "Your profile — WorkBee" },
      { property: "og:description", content: "Your WorkBee details, saved addresses, favourite professionals, payments and settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Profile,
});

type Sheet = "edit" | "addresses" | "favorites" | "methods" | "payments" | "language" | "privacy" | "terms" | null;

const rowClass =
  "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-left outline-hidden focus-visible:bg-secondary";

function RowBody({ icon, label, note }: { icon: ReactNode; label: string; note?: string | undefined }) {
  return (
    <>
      <span className="grid size-9 place-items-center rounded-full bg-accent text-honey">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[14.5px] font-semibold">{label}</span>
        {note && <span className="block truncate text-xs text-muted-foreground">{note}</span>}
      </span>
      <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
    </>
  );
}

function Profile() {
  const app = useApp();
  const { profile, addresses, favorites, bookings, theme, language, location, notifications, isAdmin } = app;
  const navigate = useNavigate();
  const [sheet, setSheet] = useState<Sheet>(null);
  const close = (o: boolean) => !o && setSheet(null);
  const paidBookings = bookings.filter((b) => b.payment.status === "paid");
  const favWorkers = favorites.map(workerById).filter((w) => w !== undefined);
  const unread = notifications.filter((n) => !n.read).length;

  const row = (id: Exclude<Sheet, null>, icon: ReactNode, label: string, note?: string) => (
    <li key={id}>
      <button type="button" onClick={() => setSheet(id)} className={rowClass}>
        <RowBody icon={icon} label={label} note={note} />
      </button>
    </li>
  );

  return (
    <div className="pb-32">
      <div className="relative overflow-hidden bg-honey px-5 pt-6 pb-16 text-brand-black">
        <span className="absolute -top-16 -right-12 size-52 rounded-full bg-on-photo/25" />
        <h1 className="relative text-[26px] font-extrabold">Profile</h1>
      </div>

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="relative mx-5 -mt-10 rounded-[28px] bg-card p-4 shadow-float">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5">
          <span className="grid size-[72px] place-items-center rounded-full bg-primary font-display text-[28px] font-extrabold text-primary-foreground">
            {profile.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-[20px] font-extrabold">{profile.name}</p>
            <p className="truncate text-[13px] text-muted-foreground">{profile.email || profile.phone || "Add your contact details"}</p>
          </div>
          <Btn size="sm" variant="ink" onClick={() => setSheet("edit")}>
            <Pencil className="size-3.5" /> Edit profile
          </Btn>
        </div>
        <dl className="mt-4 grid grid-cols-3 divide-x border-t pt-3.5 text-center">
          {[
            ["Bookings", bookings.length],
            ["Favourites", favorites.length],
            ["Addresses", addresses.length],
          ].map(([label, n]) => (
            <div key={label}>
              <dd className="font-display text-[19px] font-extrabold">{n}</dd>
              <dt className="text-xs text-muted-foreground">{label}</dt>
            </div>
          ))}
        </dl>
      </motion.div>

      <h2 className="mt-6 mb-2 px-5 text-xs font-bold tracking-wide text-muted-foreground uppercase">Account</h2>
      <ul className="mx-5 divide-y overflow-hidden rounded-[24px] bg-card shadow-card">
        {row("edit", <UserRound className="size-4" />, "Personal details", profile.phone || "Name, email and phone")}
        {row("addresses", <MapPin className="size-4" />, "Saved addresses", `${addresses.length} saved`)}
        {row("favorites", <Heart className="size-4" />, "Favorite workers", `${favorites.length} saved`)}
        <li>
          <Link to="/bookings" search={{ tab: "completed" }} className={rowClass}>
            <RowBody icon={<History className="size-4" />} label="Booking history" note="Completed and cancelled jobs" />
          </Link>
        </li>
      </ul>

      <h2 className="mt-6 mb-2 px-5 text-xs font-bold tracking-wide text-muted-foreground uppercase">Payments</h2>
      <ul className="mx-5 divide-y overflow-hidden rounded-[24px] bg-card shadow-card">
        {row("methods", <CreditCard className="size-4" />, "Payment methods", "None saved")}
        {row("payments", <ReceiptText className="size-4" />, "Payment history", `${paidBookings.length} payment${paidBookings.length === 1 ? "" : "s"}`)}
      </ul>

      <h2 className="mt-6 mb-2 px-5 text-xs font-bold tracking-wide text-muted-foreground uppercase">Settings</h2>
      <ul className="mx-5 divide-y overflow-hidden rounded-[24px] bg-card shadow-card">
        <li>
          <Link to="/notifications" className={rowClass}>
            <RowBody icon={<Bell className="size-4" />} label="Notifications" note={unread ? `${unread} unread` : "All caught up"} />
          </Link>
        </li>
        {row("language", <Globe className="size-4" />, "Language", language)}
        <li>
          <button
            type="button"
            role="switch"
            aria-checked={theme === "dark"}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className={rowClass}
          >
            <span className="grid size-9 place-items-center rounded-full bg-accent text-honey">
              <Moon className="size-4" />
            </span>
            <span className="text-[14.5px] font-semibold">Dark mode</span>
            <span className={cn("flex h-6 w-11 items-center rounded-full p-0.5 transition-colors", theme === "dark" ? "bg-primary" : "bg-border")}>
              <motion.span layout className={cn("size-5 rounded-full bg-card shadow-card", theme === "dark" && "ml-auto")} />
            </span>
          </button>
        </li>
        <li>
          <Link to="/support" className={rowClass}>
            <RowBody icon={<LifeBuoy className="size-4" />} label="Help and support" note="FAQ, complaints and tickets" />
          </Link>
        </li>
        {row("privacy", <Lock className="size-4" />, "Privacy")}
        {row("terms", <FileText className="size-4" />, "Terms")}
      </ul>
      {isAdmin && (
        <div className="mx-5 mt-6 overflow-hidden rounded-[24px] bg-card shadow-card">
          <Link to="/ops" className={rowClass}>
            <RowBody icon={<ClipboardList className="size-4" />} label="Operations desk" note="Accept requests and update jobs" />
          </Link>
        </div>
      )}
      <div className="mx-5 mt-6">
        <Btn
          variant="danger"
          className="w-full"
          onClick={async () => {
            await signOut();
            await navigate({ to: "/auth", replace: true });
          }}
        >
          <LogOut className="size-4" /> Sign out
        </Btn>
      </div>

      <EditSheet key={sheet === "edit" ? "open" : "closed"} open={sheet === "edit"} onOpenChange={close} />
      <AddressSheet open={sheet === "addresses"} onOpenChange={close} />

      <BottomSheet open={sheet === "favorites"} onOpenChange={close} title="Favorite workers">
        {favWorkers.length === 0 ? (
          <EmptyState className="mx-0" icon={<Heart className="size-7" />} title="No favourites yet" body="Tap the heart on any professional to keep them here." />
        ) : (
          <ul className="space-y-3">
            {favWorkers.map((w) => (
              <li key={w.id}>
                <CompactCard worker={w} distanceKm={distanceKm(w, location)} />
              </li>
            ))}
          </ul>
        )}
      </BottomSheet>

      <BottomSheet open={sheet === "methods"} onOpenChange={close} title="Payment methods">
        <EmptyState
          className="mx-0"
          icon={<CreditCard className="size-7" />}
          title="No saved methods"
          body="Payment is by cash on completion for now. Saved cards and UPI will appear here when online payment is added."
        />
      </BottomSheet>

      <BottomSheet open={sheet === "payments"} onOpenChange={close} title="Payment history">
        {paidBookings.length === 0 ? (
          <EmptyState className="mx-0" icon={<ReceiptText className="size-7" />} title="No payments yet" body="Payments you make for bookings will be listed here." />
        ) : (
          <ul className="space-y-2.5">
            {paidBookings.map((b) => (
              <li key={b.id}>
                <Link
                  to="/booking/$bookingId"
                  params={{ bookingId: b.id }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[20px] bg-card p-3.5 shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {workerById(b.workerId)?.name} · {b.skill}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {paymentLabel(b)}
                      {b.payment.at ? ` · ${prettyTime(b.payment.at)}` : ""}
                    </span>
                  </span>
                  <span className="font-display font-extrabold">{rupees(buildBill(b.estimate).total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </BottomSheet>

      <BottomSheet open={sheet === "language"} onOpenChange={close} title="Language" description="Your choice is saved. Screens are in English for now; translations are not ready yet.">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Language">
          {LANGUAGES.map((l) => (
            <Chip
              key={l}
              active={language === l}
              onClick={() => {
                setLanguage(l);
                toast(`Language preference set to ${l}`);
              }}
            >
              {l}
            </Chip>
          ))}
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === "privacy"} onOpenChange={close} title="Privacy">
        <ul className="space-y-3 text-sm leading-relaxed text-ink-soft">
          <li>Professionals' phone numbers are never shown in search, profiles or bookings.</li>
          <li>Your exact address is shared only with the professional who accepts your booking.</li>
          <li>Your location is read from this device only when you tap a location button.</li>
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">The full privacy policy will be published here before launch.</p>
      </BottomSheet>

      <BottomSheet open={sheet === "terms"} onOpenChange={close} title="Terms">
        <p className="text-sm leading-relaxed text-ink-soft">
          The WorkBee terms of service have not been published yet. They will appear here before the app accepts real bookings.
        </p>
      </BottomSheet>
    </div>
  );
}

function EditSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { profile } = useApp();
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e["name"] = "Enter your name.";
    if (phone.trim() && !/^[6-9]\d{9}$/.test(phone.trim())) e["phone"] = "Enter a 10-digit mobile number.";
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    void updateProfile({ name: name.trim(), phone: phone.trim() }).then((ok) => {
      if (!ok) return;
      toast.success("Profile updated");
      onOpenChange(false);
    });
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Personal details"
      footer={
        <Btn className="w-full" onClick={save}>
          Save details
        </Btn>
      }
    >
      <div className="space-y-4">
        <Field label="Full name" error={errors["name"]}>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" aria-invalid={Boolean(errors["name"])} className={inputClass} />
        </Field>
        <Field label="Email (from your sign-in)">
          <input value={profile.email} readOnly className={cn(inputClass, "bg-secondary text-muted-foreground shadow-none")} />
        </Field>
        <Field label="Mobile number" error={errors["phone"]}>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
            inputMode="numeric"
            autoComplete="tel-national"
            aria-invalid={Boolean(errors["phone"])}
            className={inputClass}
          />
        </Field>
      </div>
    </BottomSheet>
  );
}

function AddressSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { addresses } = useApp();
  const [label, setLabel] = useState("");
  const [line, setLine] = useState("");
  const [areaId, setAreaId] = useState(AREAS[0]?.id ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const add = () => {
    const e: Record<string, string> = {};
    if (label.trim().length < 2) e["label"] = "Give this address a name, like Home.";
    if (line.trim().length < 5) e["line"] = "Add the flat or house number and street.";
    setErrors(e);
    const area = AREAS.find((a) => a.id === areaId);
    if (Object.keys(e).length > 0 || !area) return;
    void addAddress({ label: label.trim(), line: `${line.trim()}, ${area.name}, ${CITY} ${area.pin}`, lat: area.lat, lng: area.lng }).then((ok) => {
      if (!ok) return;
      setLabel("");
      setLine("");
      toast.success("Address saved");
    });
  };

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Saved addresses">
      <ul className="space-y-2.5">
        {addresses.map((a) => (
          <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[20px] bg-card p-3.5 shadow-card">
            <span className="grid size-10 place-items-center rounded-full bg-accent text-honey">
              <MapPin className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-[15px] font-bold">{a.label}</span>
              <span className="block truncate text-[13px] text-muted-foreground">{a.line}</span>
            </span>
            <button
              type="button"
              aria-label={`Remove ${a.label} address`}
              onClick={() => {
                void removeAddress(a.id).then((ok) => ok && toast(`${a.label} removed`));
              }}
              className="grid size-9 place-items-center rounded-full bg-danger-soft text-destructive outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
        {addresses.length === 0 && <li className="py-3 text-center text-sm text-muted-foreground">No saved addresses yet.</li>}
      </ul>

      <h3 className="mt-6 mb-3 text-[15px] font-bold">Add an address</h3>
      <div className="space-y-4">
        <Field label="Name" error={errors["label"]}>
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={30} placeholder="Home, Work, Parents…" aria-invalid={Boolean(errors["label"])} className={inputClass} />
        </Field>
        <Field label="Flat / house no. and street" error={errors["line"]}>
          <input value={line} onChange={(e) => setLine(e.target.value)} maxLength={120} aria-invalid={Boolean(errors["line"])} className={inputClass} />
        </Field>
        <Field label="Area">
          <select value={areaId} onChange={(e) => setAreaId(e.target.value)} className={inputClass}>
            {AREAS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · {a.pin}
              </option>
            ))}
          </select>
        </Field>
        <Btn variant="ink" className="w-full" onClick={add}>
          Save address
        </Btn>
      </div>
    </BottomSheet>
  );
}
