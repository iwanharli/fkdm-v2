"use client";

import { WifiOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useSyncExternalStore } from "react";

const subscribe = (change: () => void) => {
  window.addEventListener("online", change);
  window.addEventListener("offline", change);
  return () => {
    window.removeEventListener("online", change);
    window.removeEventListener("offline", change);
  };
};

/** A strip at the top while the device has no connection; data reloads on its own afterwards. */
export function OfflineBanner() {
  const offline = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false,
  );
  return (
    <AnimatePresence>
      {offline && (
        <motion.div
          initial={{ y: -40 }}
          animate={{ y: 0 }}
          exit={{ y: -40 }}
          role="status"
          className="fixed inset-x-0 top-0 z-[70] flex items-center justify-center gap-2 bg-ondel px-4 py-2 text-sm font-semibold text-white shadow-lg print:hidden"
        >
          <WifiOff className="size-4" aria-hidden="true" />
          Anda sedang offline. Data dimuat ulang otomatis saat tersambung kembali.
        </motion.div>
      )}
    </AnimatePresence>
  );
}
