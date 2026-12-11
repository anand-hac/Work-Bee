import { useRouter } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, Heart, Star } from "lucide-react";
import { motion, type HTMLMotionProps } from "motion/react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Drawer } from "vaul";

import { toggleFavorite, useApp } from "@/lib/workbee/store";
import { cn } from "@/lib/utils";

/* ---------- buttons ---------- */

const BTN = {
  primary: "bg-primary text-primary-foreground shadow-glow",
  ink: "bg-ink text-ink-foreground",
  soft: "bg-secondary text-secondary-foreground",
  outline: "bg-card text-foreground ring-1 ring-border",
  danger: "bg-danger-soft text-destructive",
} as const;

export function btnClass(variant: keyof typeof BTN = "primary", size: "lg" | "md" | "sm" = "lg", className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-display font-bold whitespace-nowrap outline-hidden transition-[opacity,scale] focus-visible:ring-3 focus-visible:ring-ring active:scale-[0.97] disabled:opacity-45",
    size === "lg" && "h-13 px-6 text-[15px]",
    size === "md" && "h-11 px-5 text-sm",
    size === "sm" && "h-9 px-4 text-[13px]",
    BTN[variant],
    className,
  );
}

export function Btn({
  variant = "primary",
  size = "lg",
  className,
  children,
  ...props
}: HTMLMotionProps<"button"> & { variant?: keyof typeof BTN; size?: "lg" | "md" | "sm" }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      className={btnClass(variant, size, className)}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export function IconBtn({
  label,
  className,
  children,
  ...props
}: HTMLMotionProps<"button"> & { label: string }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      whileTap={{ scale: 0.9 }}
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full bg-card text-foreground shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
        className,
      )}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export function Chip({
  active,
  className,
  children,
  ...props
}: HTMLMotionProps<"button"> & { active?: boolean }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      aria-pressed={active ?? false}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold whitespace-nowrap outline-hidden transition-colors focus-visible:ring-3 focus-visible:ring-ring",
        active ? "bg-ink text-ink-foreground" : "bg-card text-foreground shadow-card",
        className,
      )}
      {...props}
    >
      {children}
    </motion.button>
  );
}

/* ---------- small pieces ---------- */

export function Photo({
  src,
  alt,
  priority,
  className,
  ...rest
}: { src: string; alt: string; priority?: boolean; className?: string } & Record<`data-${string}`, string>) {
  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      draggable={false}
      className={cn("bg-muted object-cover", className)}
      {...rest}
    />
  );
}

export function Rating({ value, count, className }: { value: number; count?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 text-[13px] font-semibold", className)}>
      <Star className="size-3.5 fill-gold text-gold" aria-hidden="true" />
      {value.toFixed(1)}
      {count !== undefined && <span className="font-normal opacity-70">({count})</span>}
    </span>
  );
}

export function Verified({ className }: { className?: string }) {
  return (
    <BadgeCheck
      className={cn("size-4 shrink-0 fill-success text-card", className)}
      aria-label="Verified professional"
      role="img"
    />
  );
}

export function Availability({ on, className }: { on: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold",
        on ? "bg-success-soft text-success" : "bg-muted text-muted-foreground",
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", on ? "bg-success pulse-live" : "bg-muted-foreground")} />
      {on ? "Available now" : "Busy"}
    </span>
  );
}

export function FavoriteButton({ workerId, name, className }: { workerId: string; name: string; className?: string }) {
  const on = useApp().favorites.includes(workerId);
  return (
    <motion.button
      type="button"
      aria-label={on ? `Remove ${name} from favourites` : `Save ${name} to favourites`}
      aria-pressed={on}
      whileTap={{ scale: 0.8 }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const now = toggleFavorite(workerId);
        toast(now === null ? "Sign in to save favourites" : now ? `${name} saved to favourites` : `${name} removed from favourites`);
      }}
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full bg-card/90 shadow-card backdrop-blur-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
        className,
      )}
    >
      <motion.span
        key={on ? "on" : "off"}
        initial={{ scale: 0.5 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 14 }}
      >
        <Heart className={cn("size-[18px]", on ? "fill-destructive text-destructive" : "text-foreground")} />
      </motion.span>
    </motion.button>
  );
}

export function SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 px-5">
      <div className="min-w-0">
        <h2 className="truncate text-[19px] font-extrabold">{title}</h2>
        {subtitle && <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("mx-5 flex flex-col items-center rounded-3xl bg-card px-6 py-10 text-center shadow-card", className)}
    >
      <div className="grid size-16 place-items-center rounded-full bg-accent text-honey">{icon}</div>
      <h3 className="mt-4 text-[17px] font-bold">{title}</h3>
      <p className="mt-1.5 max-w-[26ch] text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  );
}

/* ---------- screen chrome ---------- */

export function ScreenHeader({
  title,
  subtitle,
  right,
  onBack,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onBack?: () => void;
}) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-30 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 bg-background/90 px-4 py-3 backdrop-blur-md">
      <IconBtn label="Go back" onClick={onBack ?? (() => router.history.back())}>
        <ArrowLeft className="size-5" />
      </IconBtn>
      <div className="min-w-0">
        <h1 className="truncate text-[18px] font-extrabold">{title}</h1>
        {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2">{right}</div>
    </header>
  );
}

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-brand-black/45 backdrop-blur-[2px]" />
        <Drawer.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] w-full max-w-[430px] flex-col rounded-t-[28px] bg-background outline-hidden"
        >
          <div className="mx-auto mt-3 h-1.5 w-11 shrink-0 rounded-full bg-border" />
          <div className="px-5 pt-4 pb-2">
            <Drawer.Title className="font-display text-[19px] font-extrabold">{title}</Drawer.Title>
            {description && <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>}
          </div>
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-5">{children}</div>
          {footer && <div className="safe-bottom flex gap-3 border-t bg-card px-5 pt-3">{footer}</div>}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/** Bar pinned to the bottom of the phone column, for the main action of a screen. */
export function StickyBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("app-fixed bottom-0 z-30 safe-bottom border-t bg-card/95 px-4 pt-3 backdrop-blur-md", className)}>
      {children}
    </div>
  );
}

export function Field({
  label,
  error,
  group,
  children,
}: {
  label: string;
  error?: string | undefined;
  /** Use for a set of buttons; a plain field wraps one input in a label. */
  group?: boolean;
  children: ReactNode;
}) {
  const Tag = group ? "div" : "label";
  return (
    <Tag className="block" {...(group ? { role: "group", "aria-label": label } : {})}>
      <span className="mb-1.5 block text-[13px] font-semibold">{label}</span>
      {children}
      {error && (
        <motion.span
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          role="alert"
          className="mt-1.5 block text-xs font-medium text-destructive"
        >
          {error}
        </motion.span>
      )}
    </Tag>
  );
}

export const inputClass =
  "w-full rounded-2xl bg-card px-4 py-3.5 text-[15px] shadow-card ring-1 ring-transparent outline-hidden transition-shadow placeholder:text-muted-foreground focus:ring-2 focus:ring-ring aria-invalid:ring-2 aria-invalid:ring-destructive";
