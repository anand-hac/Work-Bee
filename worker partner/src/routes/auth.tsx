import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  isFirebaseConfigured,
  signInWithEmailFirebase,
  signInWithGoogleFirebase,
  signUpWithEmailFirebase,
} from "@/integrations/firebase/client";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/wb/BeeLogo";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in · WorkBee Partner" },
      { name: "description", content: "Sign in to your WorkBee Partner account." },
      { property: "og:title", content: "Sign in · WorkBee Partner" },
      { property: "og:description", content: "Sign in to your WorkBee Partner account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Auth,
});

const G = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
);

function Auth() {
  const nav = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (!isFirebaseConfigured()) {
        toast.error("Firebase is not configured.");
        return;
      }
      if (mode === "up") {
        await signUpWithEmailFirebase(email, password, name);
      } else {
        await signInWithEmailFirebase(email, password);
      }
      nav({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const googleSignIn = async () => {
    if (!isFirebaseConfigured()) {
      toast.error("Firebase is not configured.");
      return;
    }
    setBusy(true);
    try {
      await signInWithGoogleFirebase();
      nav({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Google sign-in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const input = "w-full rounded-2xl bg-card px-4 py-3 shadow-soft outline-hidden focus:ring-3 focus:ring-ring";
  return (
    <div className="mx-auto min-h-screen max-w-[440px] bg-background px-6 pt-14">
      <div className="flex justify-center"><LogoMark size={64} /></div>
      <h1 className="mt-6 text-center font-display text-3xl font-extrabold">{mode === "in" ? "Welcome back" : "Become a Partner"}</h1>
      <p className="mt-1 text-center text-sm text-muted-foreground">Your Skills. Your Business. Your Opportunities.</p>
      <div className="mt-8 grid gap-3">
        <Button type="button" variant="outline" disabled={busy} onClick={() => void googleSignIn()} className="flex h-12 items-center justify-center gap-2.5 rounded-2xl border border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F] hover:bg-[#F2F2F2]">
          <G />Continue with Google
        </Button>
      </div>
      <p className="my-5 text-center text-xs text-muted-foreground">or with email</p>
      <form onSubmit={submit} className="grid gap-3">
        {mode === "up" && <input aria-label="Full name" placeholder="Full name" required value={name} onChange={(e) => setName(e.target.value)} className={input} />}
        <input aria-label="Email" type="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
        <input aria-label="Password" type="password" placeholder="Password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
        <button disabled={busy} className="mt-2 rounded-2xl bg-sun py-4 font-display text-lg font-extrabold text-charcoal shadow-soft disabled:opacity-50">{busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}</button>
      </form>
      <button onClick={() => setMode(mode === "in" ? "up" : "in")} className="mt-4 w-full text-center text-sm font-semibold">
        {mode === "in" ? "New here? Create an account" : "Already a partner? Sign in"}
      </button>
    </div>
  );
}
