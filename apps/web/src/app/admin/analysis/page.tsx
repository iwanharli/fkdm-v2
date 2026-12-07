import type { Metadata } from "next";
import { AnalysisView } from "./analysis-view";

export const metadata: Metadata = { title: "Analisis — Panel Petugas FKDM" };

export default function AnalysisPage() {
  return <AnalysisView />;
}
