import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, CalendarX2, ChevronDown, CircleHelp, Siren, Ticket, UserX, Wallet } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";

import { BottomSheet, Btn, btnClass, EmptyState, Field, inputClass, ScreenHeader } from "@/components/workbee/ui";
import { prettyTime } from "@/lib/workbee/dates";
import { CONFIG, FAQS, workerById } from "@/lib/workbee/catalog";
import { createTicket, useApp } from "@/lib/workbee/store";
import type { SupportTicket } from "@/lib/workbee/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "Help and support — WorkBee" },
      { name: "description", content: "Answers to common questions, complaints about bookings, payments or professionals, and support tickets." },
      { property: "og:title", content: "Help and support — WorkBee" },
      { property: "og:description", content: "Answers to common questions, complaints about bookings, payments or professionals, and support tickets." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Support,
});

const TYPES: { id: SupportTicket["type"]; label: string; note: string; icon: typeof Wallet }[] = [
  { id: "booking", label: "Booking complaint", note: "Late, missed or wrong visit", icon: CalendarX2 },
  { id: "payment", label: "Payment complaint", note: "Charges, refunds, receipts", icon: Wallet },
  { id: "worker", label: "Worker complaint", note: "Behaviour or quality of work", icon: UserX },
  { id: "problem", label: "Report a problem", note: "Something in the app is broken", icon: AlertTriangle },
];

const STATUS: Record<SupportTicket["status"], string> = { open: "Open", in_review: "In review", resolved: "Resolved" };

function Support() {
  const { tickets, bookings, userId } = useApp();
  const [sending, setSending] = useState(false);
  const phone = CONFIG["support_phone"];
  const email = CONFIG["support_email"];
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [type, setType] = useState<SupportTicket["type"] | null>(null);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const current = TYPES.find((t) => t.id === type);

  const submit = async () => {
    if (!type) return;
    const e: Record<string, string> = {};
    if (subject.trim().length < 4) e["subject"] = "Add a short subject.";
    if (description.trim().length < 15) e["description"] = "Tell us what happened in at least 15 characters.";
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setSending(true);
    const ticket = await createTicket({ type, subject: subject.trim(), description: description.trim(), ...(bookingId ? { bookingId } : {}) });
    setSending(false);
    if (!ticket) return;
    setType(null);
    setSubject("");
    setDescription("");
    setBookingId("");
    toast.success(`Ticket ${ticket.id} created`);
  };

  return (
    <div className="pb-10">
      <ScreenHeader title="Help and support" />
      <div className="space-y-6 px-5 pt-2">
        <section aria-label="Emergency assistance" className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3.5 rounded-[24px] bg-danger-soft p-4">
          <span className="grid size-11 place-items-center rounded-full bg-destructive text-destructive-foreground">
            <Siren className="size-5" />
          </span>
          <div>
            <h2 className="text-[15px] font-bold">Emergency assistance</h2>
            <p className="text-[13px] text-ink-soft">
              If you are in immediate danger, call{" "}
              <a href="tel:112" className="font-bold text-destructive underline">
                112
              </a>
              , India's national emergency number.
            </p>
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-[17px] font-extrabold">Tell us what went wrong</h2>
          <div className="grid grid-cols-2 gap-3">
            {TYPES.map(({ id, label, note, icon: Icon }) => (
              <motion.button
                key={id}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  if (!userId) {
                    toast("Sign in to raise a ticket");
                    return;
                  }
                  setType(id);
                  setErrors({});
                }}
                className="rounded-[22px] bg-card p-3.5 text-left shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
              >
                <span className="grid size-10 place-items-center rounded-full bg-accent text-honey">
                  <Icon className="size-5" />
                </span>
                <span className="mt-2.5 block font-display text-[14.5px] leading-tight font-bold">{label}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{note}</span>
              </motion.button>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-[17px] font-extrabold">Your tickets</h2>
          {!userId ? (
            <EmptyState
              className="mx-0"
              icon={<Ticket className="size-7" />}
              title="Sign in to see your tickets"
              body="Complaints and reports are linked to your account."
              action={<Link to="/auth" className={btnClass("primary", "md")}>Sign in</Link>}
            />
          ) : tickets.length === 0 ? (
            <EmptyState className="mx-0" icon={<Ticket className="size-7" />} title="No tickets yet" body="Complaints and reports you raise are tracked here." />
          ) : (
            <ul className="space-y-2.5">
              {tickets.map((t) => (
                <motion.li key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-[22px] bg-card p-4 shadow-card">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate font-display text-[15px] font-bold">{t.subject}</p>
                    <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-[11.5px] font-bold text-honey">{STATUS[t.status]}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[13px] text-muted-foreground">{t.description}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t.id} · {TYPES.find((x) => x.id === t.type)?.label} · {prettyTime(t.createdAt)}
                    {t.bookingId ? ` · ${t.bookingId}` : ""}
                  </p>
                </motion.li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 flex items-center gap-2 text-[17px] font-extrabold">
            <CircleHelp className="size-5 text-honey" /> Common questions
          </h2>
          <ul className="divide-y overflow-hidden rounded-[24px] bg-card shadow-card">
            {FAQS.map((f, i) => {
              const on = openFaq === i;
              return (
                <li key={f.q}>
                  <button
                    type="button"
                    aria-expanded={on}
                    onClick={() => setOpenFaq(on ? null : i)}
                    className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-left text-[14.5px] font-semibold outline-hidden focus-visible:bg-secondary"
                  >
                    {f.q}
                    <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", on && "rotate-180")} />
                  </button>
                  <AnimatePresence initial={false}>
                    {on && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                        <p className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-[24px] border border-dashed border-gold/70 p-4">
          <h2 className="text-[15px] font-bold">Contact WorkBee</h2>
          {phone || email ? (
            <p className="mt-1 space-x-3 text-sm">
              {phone && (
                <a href={`tel:${phone}`} className="font-semibold text-honey underline">
                  {phone}
                </a>
              )}
              {email && (
                <a href={`mailto:${email}`} className="font-semibold text-honey underline">
                  {email}
                </a>
              )}
            </p>
          ) : (
            <p className="mt-1 text-[13px] text-muted-foreground">A support phone number and email have not been added yet. Raise a ticket above and we will follow up.</p>
          )}
        </section>
      </div>

      <BottomSheet
        open={type !== null}
        onOpenChange={(o) => !o && setType(null)}
        title={current?.label ?? "New ticket"}
        description="We will track this as a support ticket."
        footer={
          <Btn className="w-full" onClick={() => void submit()} disabled={sending}>
            Submit ticket
          </Btn>
        }
      >
        <div className="space-y-4">
          <Field label="Subject" error={errors["subject"]}>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={80} aria-invalid={Boolean(errors["subject"])} className={inputClass} />
          </Field>
          {type !== "problem" && (
            <Field label="Related booking (optional)">
              <select value={bookingId} onChange={(e) => setBookingId(e.target.value)} className={inputClass}>
                <option value="">Not about a specific booking</option>
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id} · {workerById(b.workerId)?.name} · {b.skill}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="What happened?" error={errors["description"]}>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              maxLength={600}
              aria-invalid={Boolean(errors["description"])}
              className={cn(inputClass, "resize-none")}
            />
          </Field>
        </div>
      </BottomSheet>
    </div>
  );
}
