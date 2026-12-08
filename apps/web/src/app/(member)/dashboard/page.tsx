import type { Metadata } from "next";
import { MemberHome } from "./member-home";

export const metadata: Metadata = { title: "Beranda | FKDM Jakarta" };

// Renders only after MemberShell has loaded the account (see the other pelapor pages).
export const instant = false;

export default function DashboardPage() {
  return <MemberHome />;
}
