import type { Metadata } from "next";
import { DistributionMap } from "./distribution-map";

export const metadata: Metadata = { title: "Peta Sebaran — Panel Petugas FKDM" };

export default function MapPage() {
  return <DistributionMap />;
}
