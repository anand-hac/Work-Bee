import { ThumbsUp } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect } from "react";

import { BeeMark } from "./Logo";

/** Static first paint, shown while the app loads. */
export function SplashStill() {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-honey">
      <BeeMark size={104} />
    </div>
  );
}

export function Splash({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  useEffect(() => {
    const t = setTimeout(onDone, reduce ? 450 : 1000);
    return () => clearTimeout(t);
  }, [onDone, reduce]);

  const letters = "WORKBEE".split("");
  return (
    <motion.button
      type="button"
      aria-label="WorkBee is starting. Tap to skip."
      onClick={onDone}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.45 }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-honey text-brand-black"
    >
      <motion.span
        className="absolute size-[520px] rounded-full bg-on-photo/25"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: reduce ? 0 : 1.1, ease: [0.2, 0.8, 0.2, 1] }}
      />
      <motion.span
        className="absolute size-[300px] rounded-full bg-on-photo/30"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: reduce ? 0 : 0.9, delay: reduce ? 0 : 0.2, ease: [0.2, 0.8, 0.2, 1] }}
      />
      <motion.div
        className="relative"
        initial={reduce ? false : { x: -240, y: 150, rotate: -24, scale: 0.6 }}
        animate={
          reduce
            ? {}
            : {
                x: [-240, 70, -24, 0, 0, 0, 0],
                y: [150, -80, 26, 0, -16, 0, 0],
                rotate: [-24, 16, -8, 0, -12, 8, 0],
                scale: [0.6, 1, 1, 1, 1.14, 1, 1],
              }
        }
        transition={{ duration: 2, times: [0, 0.32, 0.52, 0.64, 0.76, 0.88, 1], ease: "easeInOut" }}
      >
        <BeeMark size={116} flapping />
        <motion.span
          className="absolute -right-5 bottom-1 grid size-11 place-items-center rounded-full bg-brand-black text-primary shadow-float"
          initial={{ scale: 0, rotate: -40 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: reduce ? 0 : 1.45, type: "spring", stiffness: 420, damping: 12 }}
        >
          <ThumbsUp className="size-5" />
        </motion.span>
      </motion.div>

      <div className="relative mt-8 flex overflow-hidden font-display text-[40px] font-extrabold tracking-tight" aria-hidden="true">
        {letters.map((l, i) => (
          <motion.span
            key={i}
            initial={{ y: "110%" }}
            animate={{ y: 0 }}
            transition={{ delay: reduce ? 0 : 1.85 + i * 0.05, duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {l}
          </motion.span>
        ))}
      </div>
      <motion.p
        className="relative mt-2 text-[15px] font-semibold"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 0.8, y: 0 }}
        transition={{ delay: reduce ? 0 : 2.45, duration: 0.5 }}
      >
        Find. Assign. Get Work Done.
      </motion.p>
    </motion.button>
  );
}
