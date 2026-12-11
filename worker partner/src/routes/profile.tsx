import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Camera, Clock, Languages, LogOut, MapPin, Moon, Plus, ShieldAlert, ShieldCheck, Star, Trash2 } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { PageHeader, Shell } from "@/components/wb/Shell";
import { useStore } from "@/lib/store";
import workerImg from "@/assets/worker-fallback.png";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile · WorkBee Partner" },
      { name: "description", content: "Your profile, skills, portfolio and reviews." },
      { property: "og:title", content: "Profile · WorkBee Partner" },
      { property: "og:description", content: "Your profile, skills, portfolio and reviews." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Profile,
});

const TABS = ["About", "Skills", "Portfolio", "Reviews"] as const;

function Profile() {
  const { jobs, live, worker, partnerProfile, savePartnerProfile, uploadPartnerImage, signOut } = useStore();
  const name = partnerProfile.fullName || (worker?.full_name ?? "New Partner");
  const vs = partnerProfile.verificationStatus || (worker?.verification_status ?? "unverified");
  const [tab, setTab] = useState<(typeof TABS)[number]>("About");
  const [uploading, setUploading] = useState(false);
  const done = jobs.filter((j) => j.status === "completed").length;
  const toggleDark = () => document.documentElement.classList.toggle("dark");

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadPartnerImage("avatar", file);
      await savePartnerProfile({ avatarUrl: url });
      toast.success("Profile photo updated");
    } catch {
      toast.error("Could not update profile photo");
    } finally {
      setUploading(false);
    }
  };

  const handleAddPortfolio = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadPartnerImage("portfolio", file);
      savePartnerProfile({
        portfolio: [
          ...partnerProfile.portfolio,
          { id: String(Date.now()), src: url, title: file.name.replace(/\.[^.]+$/, "") },
        ],
      });
      toast.success("Work photo added");
    } catch {
      toast.error("Could not add work photo");
    } finally {
      setUploading(false);
    }
  };

  const daysText = partnerProfile.workingDays.length ? partnerProfile.workingDays.join(", ") : "Mon–Sat";

  return (
    <Shell>
      <PageHeader title="Profile" right={<button type="button" onClick={toggleDark} aria-label="Toggle dark mode" className="flex h-11 w-11 items-center justify-center rounded-2xl bg-card shadow-soft"><Moon className="h-5 w-5" /></button>} />
      <section className="mx-5 rounded-[28px] bg-sun p-5 text-center text-charcoal shadow-soft">
        <div className="relative mx-auto w-fit">
          <img src={partnerProfile.avatarUrl || workerImg} alt={name} className="h-28 w-28 rounded-full border-4 border-card object-cover" />
          <label aria-label="Change profile photo" className="absolute right-0 bottom-0 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-charcoal text-primary shadow-soft">
            <Camera className="h-4 w-4" />
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => void handleAvatarChange(e)} />
          </label>
        </div>
        <h2 className="mt-3 font-display text-2xl font-extrabold">{name}</h2>
        <p className="text-sm font-medium">{partnerProfile.profession} · {partnerProfile.city}</p>
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-card/70 px-3 py-1 text-xs font-bold">{vs === "verified" ? <><ShieldCheck className="h-3.5 w-3.5 text-success" />Verified</> : <><ShieldAlert className="h-3.5 w-3.5 text-warning" />{vs === "in_review" ? "Verification in review" : "Not verified yet"}</>}</span>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[[String(done), "Jobs"], [`${partnerProfile.experienceYears} yrs`, "Experience"], ["—", "Rating"]].map(([v, l]) => (
            <div key={l} className="rounded-2xl bg-card/60 p-2"><p className="font-display text-lg font-extrabold">{v}</p><p className="text-[11px]">{l}</p></div>
          ))}
        </div>
      </section>
      <div className="mx-5 mt-5 grid grid-cols-4 rounded-2xl bg-card p-1 shadow-soft">
        {TABS.map((t) => (
          <button type="button" key={t} onClick={() => setTab(t)} className="relative rounded-xl py-2 text-sm font-semibold">
            {tab === t && <motion.span layoutId="ptab" className="absolute inset-0 rounded-xl bg-primary" />}
            <span className="relative">{t}</span>
          </button>
        ))}
      </div>
      <section className="mx-5 mt-4">
        {tab === "About" && (
          <div className="space-y-3 rounded-[28px] bg-card p-5 text-sm shadow-soft">
            <p className="text-muted-foreground">{partnerProfile.bio}</p>
            <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0" />{partnerProfile.areas} · {partnerProfile.serviceRadiusKm} km radius</p>
            <p className="flex items-center gap-2"><Languages className="h-4 w-4 shrink-0" />{partnerProfile.languages}</p>
            <p className="flex items-center gap-2"><Clock className="h-4 w-4 shrink-0" />{daysText}, {partnerProfile.startTime} – {partnerProfile.endTime}</p>
            <p className="font-display font-bold">Starting at ₹{partnerProfile.startingPrice}</p>
          </div>
        )}
        {tab === "Skills" && (
          <div className="flex flex-wrap gap-2">
            {partnerProfile.skills.map((s) => <span key={s} className="rounded-full bg-card px-4 py-2 text-sm font-semibold shadow-soft">{s}</span>)}
          </div>
        )}
        {tab === "Portfolio" && (
          <div className="grid grid-cols-2 gap-3">
            {partnerProfile.portfolio.map((p) => (
              <figure key={p.id} className="relative overflow-hidden rounded-3xl bg-card shadow-soft">
                <img src={p.src} onError={(e) => { if (p.fallback) { e.currentTarget.onerror = null; e.currentTarget.src = p.fallback; } }} alt={p.title} loading="lazy" className="aspect-square w-full object-cover" />
                <figcaption className="p-2 text-xs font-semibold">{p.title}</figcaption>
                <button type="button" aria-label={"Delete " + p.title} onClick={() => savePartnerProfile({ portfolio: partnerProfile.portfolio.filter((x) => x.id !== p.id) })} className="absolute right-2 top-2 rounded-full bg-card/90 p-1.5"><Trash2 className="h-4 w-4" /></button>
              </figure>
            ))}
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-3xl border-2 border-dashed border-border text-sm font-semibold text-muted-foreground">
              <Plus className="h-6 w-6" />{uploading ? "Uploading…" : "Add project"}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => void handleAddPortfolio(e)} />
            </label>
          </div>
        )}
        {tab === "Reviews" && (
          <div className="rounded-[28px] bg-card p-6 text-center shadow-soft">
            <Star className="mx-auto h-8 w-8 text-primary" />
            <p className="mt-2 font-display font-bold">No reviews yet</p>
            <p className="text-sm text-muted-foreground">Reviews appear here after customers rate completed jobs.</p>
          </div>
        )}
      </section>
      <div className="mx-5 mt-5"><Link to="/onboarding" className="block rounded-2xl bg-charcoal py-3 text-center font-semibold text-primary">Edit profile & verification</Link>
        {live ? (
          <button type="button" onClick={() => void signOut()} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-card py-3 font-semibold shadow-soft"><LogOut className="h-4 w-4" />Sign out</button>
        ) : (
          <Link to="/auth" className="mt-3 block rounded-2xl bg-card py-3 text-center font-semibold shadow-soft">Sign in</Link>
        )}
      </div>
    </Shell>
  );
}
