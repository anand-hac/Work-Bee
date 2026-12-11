import { motion } from "framer-motion";

export function Bee({ size = 40, flap = true }: { size?: number; flap?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <motion.ellipse cx="24" cy="20" rx="11" ry="7" className="fill-card stroke-charcoal" strokeWidth="2.5"
        style={{ originX: "30px", originY: "26px" }}
        animate={flap ? { rotate: [-18, 12, -18] } : { rotate: 0 }} transition={flap ? { duration: 0.18, repeat: Infinity } : { duration: 0.15 }} />
      <motion.ellipse cx="40" cy="20" rx="11" ry="7" className="fill-card stroke-charcoal" strokeWidth="2.5"
        style={{ originX: "34px", originY: "26px" }}
        animate={flap ? { rotate: [18, -12, 18] } : { rotate: 0 }} transition={flap ? { duration: 0.18, repeat: Infinity } : { duration: 0.15 }} />
      <ellipse cx="32" cy="38" rx="15" ry="13" className="fill-honey stroke-charcoal" strokeWidth="2.5" />
      <path d="M22 33h20M19 40h26M22 47h20" className="stroke-charcoal" strokeWidth="4" strokeLinecap="round" />
      <circle cx="27" cy="29" r="1.8" className="fill-charcoal" />
      <circle cx="37" cy="29" r="1.8" className="fill-charcoal" />
    </svg>
  );
}

export function LogoMark({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-label="WorkBee Partner">
      <path d="M32 4C20 4 11 13 11 25c0 15 21 34 21 34s21-19 21-34C53 13 44 4 32 4z" className="fill-charcoal" />
      <ellipse cx="32" cy="27" rx="11" ry="10" className="fill-honey" />
      <path d="M23 24h18M22 30h20" className="stroke-charcoal" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="25" cy="16" rx="6" ry="4" className="fill-card" />
      <ellipse cx="39" cy="16" rx="6" ry="4" className="fill-card" />
    </svg>
  );
}
