"use client";

import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect } from "react";
import { nf } from "@/lib/format";

/** A number that counts smoothly to each new value instead of jumping. */
export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const current = useMotionValue(0);
  const text = useTransform(current, (v) => nf.format(Math.round(v)));
  useEffect(() => {
    const controls = animate(current, value, { duration: 0.7, ease: [0.22, 1, 0.36, 1] });
    return () => controls.stop();
  }, [current, value]);
  return <motion.span className={className}>{text}</motion.span>;
}
