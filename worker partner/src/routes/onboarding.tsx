import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, LocateFixed } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { Bee } from "@/components/wb/BeeLogo";
import { useStore, type PortfolioItem } from "@/lib/store";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "Join · WorkBee Partner" },
      { name: "description", content: "Register as a WorkBee Partner in six quick steps." },
      { property: "og:title", content: "Join WorkBee Partner" },
      { property: "og:description", content: "Your Skills. Your Business. Your Opportunities." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Onboarding,
});

const STEPS = ["Personal", "Professional", "Location", "Portfolio", "Availability", "Verification"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Form = Record<string, string>;

function Field({ label, name, form, set, err, type = "text" }: { label: string; name: string; form: Form; set: (k: string, v: string) => void; err: Form; type?: string }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <input type={type} value={form[name] ?? ""} onChange={(e) => set(name, e.target.value)}
        className={"mt-1 w-full rounded-2xl bg-card px-4 py-3 shadow-soft outline-hidden focus:ring-3 focus:ring-ring " + (err[name] ? "ring-2 ring-destructive" : "")} />
      {err[name] && <span className="text-xs text-destructive">{err[name]}</span>}
    </label>
  );
}

function Onboarding() {
  const nav = useNavigate();
  const { partnerProfile, savePartnerProfile, uploadPartnerImage } = useStore();
  const [intro, setIntro] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(() => ({
    name: partnerProfile.fullName,
    phone: partnerProfile.phone,
    email: partnerProfile.email,
    address: partnerProfile.address,
    city: partnerProfile.city,
    pin: partnerProfile.pin,
    profession: partnerProfile.profession,
    skills: partnerProfile.skills.join(", "),
    exp: partnerProfile.experienceYears,
    langs: partnerProfile.languages,
    price: partnerProfile.startingPrice,
    radius: String(partnerProfile.serviceRadiusKm),
    areas: partnerProfile.areas,
    start: partnerProfile.startTime,
    end: partnerProfile.endTime,
    bio: partnerProfile.bio,
  }));
  const [err, setErr] = useState<Form>({});
  const [days, setDays] = useState<string[]>(partnerProfile.workingDays);
  const [loc, setLoc] = useState<string>(partnerProfile.locationText);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>(partnerProfile.portfolio);
  const [uploading, setUploading] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const validate = () => {
    const e: Form = {};
    const need = (k: string, m: string) => { if (!(form[k] ?? "").trim()) e[k] = m; };
    if (step === 0) {
      need("name", "Enter your full name");
      if (!/^[6-9]\d{9}$/.test(form["phone"] ?? "")) e["phone"] = "Enter a valid 10-digit mobile number";
      if (form["email"] && !/^\S+@\S+\.\S+$/.test(form["email"])) e["email"] = "Enter a valid email";
      need("city", "Enter your city");
      if (!/^\d{6}$/.test(form["pin"] ?? "")) e["pin"] = "PIN code must be 6 digits";
    }
    if (step === 1) { need("profession", "Enter your profession"); need("skills", "Add at least one skill"); need("price", "Enter a starting charge"); }
    setErr(e);
    return Object.keys(e).length === 0;
  };

  const handlePortfolioFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploading(true);
    try {
      const uploaded = await Promise.all(
        files.map(async (f) => ({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          src: await uploadPartnerImage("portfolio", f),
          title: f.name.replace(/\.[^.]+$/, ""),
        })),
      );
      setPortfolio((prev) => [...prev, ...uploaded]);
      toast.success(`${uploaded.length} photo(s) added`);
    } catch {
      toast.error("Could not process selected photo(s)");
    } finally {
      setUploading(false);
    }
  };

  const next = async () => {
    if (!validate()) return;
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }
    const skills = (form["skills"] ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setUploading(true);
    try {
      await savePartnerProfile({
        fullName: (form["name"] ?? "").trim(),
        phone: (form["phone"] ?? "").trim(),
        email: (form["email"] ?? "").trim(),
        address: (form["address"] ?? "").trim(),
        city: (form["city"] ?? "").trim(),
        pin: (form["pin"] ?? "").trim(),
        profession: (form["profession"] ?? "").trim(),
        skills: skills.length ? skills : partnerProfile.skills,
        experienceYears: (form["exp"] ?? "").trim() || "1",
        languages: (form["langs"] ?? "").trim() || partnerProfile.languages,
        startingPrice: (form["price"] ?? "").trim() || "299",
        serviceRadiusKm: Number(form["radius"]) || 15,
        areas: (form["areas"] ?? "").trim() || (form["city"] ?? "").trim(),
        locationText: loc,
        workingDays: days.length ? days : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        startTime: form["start"] || "09:00",
        endTime: form["end"] || "19:00",
        bio: (form["bio"] ?? "").trim() || `${(form["profession"] ?? "Service").trim()} serving ${(form["city"] ?? "your area").trim()}.`,
        portfolio,
        verificationStatus: "in_review",
      });
      toast.success("Profile published and submitted for review");
      nav({ to: "/profile" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save profile to Firebase. Please check connection and try again.");
    } finally {
      setUploading(false);
    }
  };

  const gps = () => {
    if (!navigator.geolocation) { toast.error("Location isn't available on this device"); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => setLoc(`${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`),
      () => toast.error("Location permission was denied"),
    );
  };

  if (intro) {
    return (
      <div className="mx-auto flex min-h-screen max-w-[440px] flex-col bg-sun px-6 pb-10 pt-16 text-charcoal">
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: [0, -10, 0], opacity: 1 }} transition={{ y: { repeat: Infinity, duration: 3 } }} className="mx-auto">
          <Bee size={140} />
        </motion.div>
        <h1 className="mt-10 font-display text-4xl font-extrabold leading-tight">Your Skills. Your Business. Your Opportunities.</h1>
        <p className="mt-4 text-charcoal/75">Get matched with customers nearby, manage your schedule and track every rupee you earn.</p>
        <div className="flex-1" />
        <button onClick={() => setIntro(false)} className="w-full rounded-2xl bg-charcoal py-4 font-display text-lg font-extrabold text-primary">Get Started</button>
        <Link to="/" className="mt-3 text-center text-sm font-semibold">Back to app</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-[440px] bg-background px-5 pb-10 pt-5">
      <div className="flex items-center gap-3">
        <button type="button" aria-label="Back" onClick={() => (step === 0 ? nav({ to: "/profile" }) : setStep(step - 1))} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-card shadow-soft"><ArrowLeft className="h-5 w-5" /></button>
        <div><p className="text-xs text-muted-foreground">Step {step + 1} of {STEPS.length}</p><h1 className="font-display text-xl font-extrabold">{STEPS[step]}</h1></div>
      </div>
      <div className="mt-4 grid grid-cols-6 gap-1.5">
        {STEPS.map((s, i) => <motion.span key={s} className="h-1.5 rounded-full" animate={{ backgroundColor: i <= step ? "var(--primary)" : "var(--muted)" }} />)}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0 }} className="mt-6 space-y-4">
          {step === 0 && (<>
            <Field label="Full name" name="name" form={form} set={set} err={err} />
            <Field label="Mobile number" name="phone" type="tel" form={form} set={set} err={err} />
            <Field label="Email (optional)" name="email" type="email" form={form} set={set} err={err} />
            <Field label="Address" name="address" form={form} set={set} err={err} />
            <div className="grid grid-cols-2 gap-3"><Field label="City" name="city" form={form} set={set} err={err} /><Field label="PIN code" name="pin" form={form} set={set} err={err} /></div>
          </>)}
          {step === 1 && (<>
            <Field label="Profession" name="profession" form={form} set={set} err={err} />
            <Field label="Skills (comma separated)" name="skills" form={form} set={set} err={err} />
            <Field label="About you" name="bio" form={form} set={set} err={err} />
            <Field label="Years of experience" name="exp" type="number" form={form} set={set} err={err} />
            <Field label="Languages" name="langs" form={form} set={set} err={err} />
            <Field label="Starting service charge (₹)" name="price" type="number" form={form} set={set} err={err} />
          </>)}
          {step === 2 && (<>
            <button type="button" onClick={gps} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-charcoal py-4 font-semibold text-primary"><LocateFixed className="h-5 w-5" />Use my current location</button>
            {loc && <p className="rounded-2xl bg-card p-3 text-sm shadow-soft">Location found: {loc}</p>}
            <label className="block"><span className="text-sm font-semibold">Service radius: {form["radius"]} km</span>
              <input type="range" min={1} max={30} value={form["radius"]} onChange={(e) => set("radius", e.target.value)} className="mt-2 w-full accent-[var(--honey)]" /></label>
            <Field label="Working areas" name="areas" form={form} set={set} err={err} />
          </>)}
          {step === 3 && (
            <div className="space-y-3">
              <label className="flex h-40 cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-border text-sm font-semibold text-muted-foreground">
                {uploading ? "Uploading…" : "Tap to add photos of your past work"}
                <input type="file" multiple accept="image/*" className="sr-only" onChange={(e) => void handlePortfolioFiles(e)} />
              </label>
              {portfolio.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {portfolio.map((p) => (
                    <img key={p.id} src={p.src} onError={(e) => { if (p.fallback) { e.currentTarget.onerror = null; e.currentTarget.src = p.fallback; } }} alt={p.title} className="aspect-square w-full rounded-2xl object-cover" />
                  ))}
                </div>
              )}
            </div>
          )}
          {step === 4 && (<>
            <p className="text-sm font-semibold">Working days</p>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((d) => <button type="button" key={d} onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])} className={"rounded-full px-4 py-2 text-sm font-semibold " + (days.includes(d) ? "bg-primary" : "bg-card shadow-soft")}>{d}</button>)}
            </div>
            <div className="grid grid-cols-2 gap-3"><Field label="Start time" name="start" type="time" form={form} set={set} err={err} /><Field label="End time" name="end" type="time" form={form} set={set} err={err} /></div>
          </>)}
          {step === 5 && (
            <div className="space-y-3 rounded-2xl bg-card p-4 shadow-soft text-sm">
              <p className="font-display font-bold">Ready to publish your partner profile</p>
              <p className="text-muted-foreground">Name: <span className="font-semibold text-foreground">{form["name"]}</span></p>
              <p className="text-muted-foreground">Profession: <span className="font-semibold text-foreground">{form["profession"]}</span> · From ₹{form["price"] || "299"}</p>
              <p className="text-muted-foreground">Phone: <span className="font-semibold text-foreground">{form["phone"]}</span> · {form["city"]} ({form["pin"]})</p>
              <p className="text-xs text-muted-foreground">Saving publishes your public details directly to the WorkBee customer app while keeping your phone, email, and address private.</p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
      <button type="button" disabled={uploading} onClick={() => void next()} className="mt-8 w-full rounded-2xl bg-sun py-4 font-display text-lg font-extrabold text-charcoal shadow-soft disabled:opacity-50">{step === STEPS.length - 1 ? "Save & Submit" : "Continue"}</button>
    </div>
  );
}
