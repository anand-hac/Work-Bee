import { Link, useLocation } from "@tanstack/react-router";
import { CalendarCheck, Compass, Home, Map as MapIcon, User } from "lucide-react";
import { motion } from "motion/react";

import { cn } from "@/lib/utils";

const TABS = [
  { to: "/", label: "Home", icon: Home },
  { to: "/explore", label: "Explore", icon: Compass },
  { to: "/bookings", label: "Bookings", icon: CalendarCheck },
  { to: "/map", label: "Map", icon: MapIcon },
  { to: "/profile", label: "Profile", icon: User },
] as const;

export const NAV_PATHS: readonly string[] = TABS.map((t) => t.to);

export function BottomNav() {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Main" className="app-fixed bottom-0 z-40 px-4 pb-[max(env(safe-area-inset-bottom,0px),0.75rem)]">
      <div className="flex h-[62px] items-stretch rounded-full bg-card px-2 shadow-float ring-1 ring-border">
        {TABS.map(({ to, label, icon: Icon }) => {
          const active = pathname === to;
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className="relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              {active && (
                <motion.span
                  layoutId="nav-pill"
                  className="absolute inset-x-2 top-1.5 h-8 rounded-full bg-primary"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                />
              )}
              <motion.span
                className="relative grid h-8 place-items-center"
                animate={{ y: active ? -1 : 0, scale: active ? 1.08 : 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 18 }}
              >
                <Icon className={cn("size-5", active ? "text-primary-foreground" : "text-muted-foreground")} strokeWidth={active ? 2.4 : 2} />
              </motion.span>
              <span className={cn("relative text-[10.5px] font-semibold", active ? "text-foreground" : "text-muted-foreground")}>
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
