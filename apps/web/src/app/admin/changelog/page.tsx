import type { Metadata } from "next";
import { ChangelogView } from "./changelog-view";

export const metadata: Metadata = { title: "Catatan rilis | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function ChangelogPage() {
  return <ChangelogView />;
}
