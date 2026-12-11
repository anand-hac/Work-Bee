import { animate, useMotionValue, useTransform, motion } from "framer-motion";
import { useEffect } from "react";

export function Counter({ value, prefix = "", decimals = 0 }: { value: number; prefix?: string; decimals?: number }) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => prefix + v.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }));
  useEffect(() => {
    const c = animate(mv, value, { duration: 1, ease: "easeOut" });
    return () => c.stop();
  }, [value, mv]);
  return <motion.span>{text}</motion.span>;
}
