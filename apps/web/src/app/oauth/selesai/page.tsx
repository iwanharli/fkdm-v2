import type { Metadata } from "next";
import { Suspense } from "react";
import { GoogleDone } from "./google-done";

export const metadata: Metadata = { title: "Google | FKDM Jakarta" };

export default function GoogleDonePage() {
  return (
    <Suspense>
      <GoogleDone />
    </Suspense>
  );
}
