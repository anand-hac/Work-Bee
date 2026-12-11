import { Link, useLocation } from "@tanstack/react-router";
import { useStore } from "@/lib/store";
import { motion } from "framer-motion";
import { Briefcase, Home, IndianRupee, ListChecks, User } from "lucide-react";
import type { ReactNode } from "react";

const tabs = [
  { to: "/", label: "Home", icon: Home },
  { to: "/jobs", label: "Jobs", icon: Briefcase },
  { to: "/earnings", label: "Earnings", icon: IndianRupee },
  { to: "/activity", label: "Activity", icon: ListChecks },
  { to: "/profile", label: "Profile", icon: User },
] as const;

export function Shell({ children, nav = true }: { children: ReactNode; nav?: boolean }) {
  const { pathname } = useLocation();
  const { live } = useStore();
  return (
    <div className="mx-auto min-h-screen max-w-[440px] bg-background pt-[env(safe-area-inset-top)] pb-[calc(8rem+env(safe-area-inset-bottom))]">
      {!live && (
        <Link to="/auth" className="block bg-charcoal py-1.5 text-center text-[11px] font-medium text-primary">
          Demo mode · sample data — <span className="underline">Sign in for your real account</span>
        </Link>
      )}
      <motion.main key={pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        {children}
      </motion.main>
      {nav && (
        <nav className="fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 mx-auto w-[calc(100%-2rem)] max-w-[408px] rounded-3xl bg-card px-2 py-2 shadow-nav">
          <ul className="grid grid-cols-5">
            {tabs.map((t) => {
              const active = t.to === "/" ? pathname === "/" : pathname.startsWith(t.to);
              const Icon = t.icon;
              return (
                <li key={t.to}>
                  <Link to={t.to} className="relative flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold">
                    {active && <motion.span layoutId="tab" className="absolute inset-0 rounded-2xl bg-primary" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
                    <Icon className={"relative h-5 w-5 " + (active ? "text-primary-foreground" : "text-muted-foreground")} />
                    <span className={"relative " + (active ? "text-primary-foreground" : "text-muted-foreground")}>{t.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}

export function PageHeader({ title, right, back }: { title: string; right?: ReactNode; back?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
      <div className="flex min-w-0 items-center gap-3">{back}<h1 className="truncate font-display text-2xl font-extrabold">{title}</h1></div>
      {right}
    </header>
  );
}
