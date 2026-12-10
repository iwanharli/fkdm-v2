import type { Metadata } from "next";
import { AgencyBriefsView } from "./agency-briefs-view";

export const metadata: Metadata = { title: "Brief Instansi | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function AgencyBriefsPage() {
  return <AgencyBriefsView />;
}
