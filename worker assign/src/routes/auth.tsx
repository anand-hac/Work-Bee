import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowLeft, CalendarCheck, Heart, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { BeeMark, Wordmark } from "@/components/workbee/Logo";
import { IconBtn } from "@/components/workbee/ui";
import { isFirebaseConfigured, signInWithGoogleFirebase } from "@/integrations/firebase/client";
import { syncSession, useApp } from "@/lib/workbee/store";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — WorkBee" },
      { name: "description", content: "Sign in to WorkBee to book professionals, track your jobs and save your favourites." },
      { property: "og:title", content: "Sign in — WorkBee" },
      { property: "og:description", content: "Sign in to WorkBee to book professionals, track your jobs and save your favourites." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Auth,
});

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function Auth() {
  const router = useRouter();
  const { userId } = useApp();
  const [busy, setBusy] = useState(false);

  // Surface OAuth errors if Google sign-in redirected back with an error query param.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("error_description") ?? params.get("error");
    if (err) toast.error(err);
  }, []);

  // Once signed in, go back to where the customer was heading.
  useEffect(() => {
    if (!userId) return;
    let back = "/";
    try {
      const saved = sessionStorage.getItem("wb-return");
      sessionStorage.removeItem("wb-return");
      if (saved && saved.startsWith("/") && !saved.startsWith("//")) back = saved;
    } catch {
      /* storage unavailable */
    }
    router.history.replace(back);
  }, [userId, router]);

  const signInWithGoogle = async () => {
    if (!isFirebaseConfigured()) {
      toast.error("Firebase auth is not configured yet.");
      return;
    }
    setBusy(true);
    try {
      await signInWithGoogleFirebase();
      await syncSession();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Google sign-in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  // Sizes follow Google's button rules: 18px logo, 12px / 10px / 12px spacing, 14px medium label.
  const provider = "h-12 w-full justify-center gap-[10px] rounded-full px-3 text-sm font-medium";

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="relative overflow-hidden bg-honey px-5 pt-4 pb-14 text-brand-black">
        <span className="absolute -top-20 -right-16 size-64 rounded-full bg-on-photo/25" />
        <IconBtn label="Go back" onClick={() => router.history.back()} className="relative">
          <ArrowLeft className="size-5" />
        </IconBtn>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="relative mt-8">
          <BeeMark size={64} />
          <h1 className="mt-5 text-[30px] leading-tight font-extrabold">
            Welcome to <Wordmark className="text-brand-black" />
          </h1>
          <p className="mt-1.5 text-[15px] font-medium opacity-75">Find. Assign. Get Work Done.</p>
        </motion.div>
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="relative -mt-7 flex-1 rounded-t-[30px] bg-background px-5 pt-7 pb-10">
        <ul className="space-y-3.5">
          {[
            { icon: CalendarCheck, text: "Book and track professionals" },
            { icon: Heart, text: "Save favourites and addresses" },
            { icon: ShieldCheck, text: "Verify arrival with a private code" },
          ].map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-[15px] font-medium">
              <span className="grid size-10 place-items-center rounded-full bg-accent text-honey">
                <Icon className="size-5" />
              </span>
              {text}
            </li>
          ))}
        </ul>

        <div className="mt-8">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void signInWithGoogle()}
            className={`${provider} border-[#747775] bg-[#FFFFFF] text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F] dark:border-[#8E918F] dark:bg-[#131314] dark:text-[#E3E3E3] dark:hover:bg-[#131314]`}
          >
            <GoogleLogo />
            {busy ? "Opening Google…" : "Continue with Google"}
          </Button>
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">You can browse professionals without signing in.</p>
      </motion.div>
    </div>
  );
}
