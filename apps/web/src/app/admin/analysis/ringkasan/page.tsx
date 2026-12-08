import type { Metadata } from "next";
import { SummariesView } from "./summaries-view";

export const metadata: Metadata = { title: "Ringkasan mingguan | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function SummariesPage() {
  return <SummariesView />;
}
