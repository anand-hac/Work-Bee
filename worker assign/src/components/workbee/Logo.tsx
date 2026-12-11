import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";

import { cn } from "@/lib/utils";

const PIN = "M32 61 C32 61 13 41 13 26 A19 19 0 1 1 51 26 C51 41 32 61 32 61 Z";

/** The WorkBee mark: a bee whose body is a location pin. */
export function BeeMark({
  size = 32,
  flapping = false,
  className,
}: {
  size?: number;
  flapping?: boolean;
  className?: string;
}) {
  const clip = useId();
  const reduce = useReducedMotion();
  const flap = flapping && !reduce;
  const wing = (side: 1 | -1) => ({
    animate: flap ? { rotate: [side * 28, side * 4, side * 28] } : { rotate: side * 28 },
    transition: flap ? { duration: 0.16, repeat: Infinity, ease: "easeInOut" as const } : {},
  });
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={cn("shrink-0 overflow-visible", className)}
      aria-hidden="true"
    >
      <motion.ellipse
        cx="9"
        cy="22"
        rx="10"
        ry="6.5"
        fill="var(--on-photo)"
        stroke="var(--brand-black)"
        strokeWidth="1.6"
        style={{ transformOrigin: "20px 26px", transformBox: "view-box" as const }}
        initial={{ rotate: -28 }}
        {...wing(-1)}
      />
      <motion.ellipse
        cx="55"
        cy="22"
        rx="10"
        ry="6.5"
        fill="var(--on-photo)"
        stroke="var(--brand-black)"
        strokeWidth="1.6"
        style={{ transformOrigin: "44px 26px", transformBox: "view-box" as const }}
        initial={{ rotate: 28 }}
        {...wing(1)}
      />
      <path
        d="M26 9 Q23 2 18 3"
        stroke="var(--brand-black)"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M38 9 Q41 2 46 3"
        stroke="var(--brand-black)"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
      <path d={PIN} fill="var(--primary)" stroke="var(--brand-black)" strokeWidth="1.6" />
      <clipPath id={clip}>
        <path d={PIN} />
      </clipPath>
      <g clipPath={`url(#${clip})`} fill="var(--brand-black)">
        <rect x="8" y="31" width="48" height="6.5" />
        <rect x="8" y="43" width="48" height="5.5" />
      </g>
      <circle cx="25.5" cy="20" r="2.8" fill="var(--brand-black)" />
      <circle cx="38.5" cy="20" r="2.8" fill="var(--brand-black)" />
      <path
        d="M27 25.5 Q32 29.5 37 25.5"
        stroke="var(--brand-black)"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-display font-extrabold tracking-tight", className)}>
      WORK<span className="text-honey">BEE</span>
    </span>
  );
}
