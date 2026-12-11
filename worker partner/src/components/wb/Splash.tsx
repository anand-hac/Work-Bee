import { motion } from "framer-motion";
import { useEffect } from "react";
import { Bee, LogoMark } from "./BeeLogo";

export function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1000);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <motion.div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-sun"
      exit={{ opacity: 0 }} transition={{ duration: 0.4 }} onClick={onDone}>
      <motion.div initial={{ x: -220, y: 60, rotate: -15 }} animate={{ x: 0, y: 0, rotate: 0, opacity: [1, 1, 0] }}
        transition={{ duration: 1.2, ease: "easeOut", opacity: { times: [0, 0.85, 1], duration: 1.4 } }} className="absolute">
        <Bee size={72} />
      </motion.div>
      <motion.div initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 1.2, type: "spring", stiffness: 220, damping: 14 }}
        className="rounded-[28px] bg-card p-5 shadow-nav">
        <LogoMark size={72} />
      </motion.div>
      <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.7 }}
        className="mt-6 font-display text-2xl font-extrabold tracking-[0.2em] text-charcoal">
        WORKBEE <span className="font-medium">PARTNER</span>
      </motion.p>
    </motion.div>
  );
}
