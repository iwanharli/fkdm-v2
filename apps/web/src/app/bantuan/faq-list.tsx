"use client";

import type { FaqItem } from "@fkdm/shared";
import { ChevronDown, Search } from "lucide-react";
import { useState } from "react";
import { inputClass } from "@/components/ui/form";
import { cn } from "@/lib/utils";

/** FAQ as native disclosure widgets, with a search that filters questions and answers. */
export function FaqList({ items }: { items: FaqItem[] }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? items.filter((f) => `${f.question} ${f.answer}`.toLowerCase().includes(needle))
    : items;
  return (
    <>
      <label className="relative mb-4 block">
        <span className="sr-only">Cari pertanyaan</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-tinta/40 dark:text-white/40"
          aria-hidden="true"
        />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari pertanyaan, mis. lokasi atau kata sandi"
          className={cn(inputClass, "rounded-2xl bg-white py-3 pl-11")}
        />
      </label>
      {!shown.length ? (
        <p className="rounded-2xl bg-white p-6 text-center text-tinta/60 ring-1 ring-malam/[0.07] dark:bg-night-2 dark:text-white/60 dark:ring-white/10">
          Tidak ada pertanyaan yang cocok. Coba kata lain.
        </p>
      ) : (
        <div className="space-y-3">
          {shown.map((f, i) => (
            <details
              key={f.question}
              open={!needle && i === 0}
              className="group rounded-2xl bg-white ring-1 ring-malam/[0.07] open:shadow-[0_10px_30px_-20px_rgba(11,23,54,0.5)] dark:bg-night-2 dark:ring-white/10"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-bold text-malam [&::-webkit-details-marker]:hidden dark:text-white">
                {f.question}
                <ChevronDown
                  className="size-5 shrink-0 text-tinta/40 transition group-open:rotate-180 dark:text-white/40"
                  aria-hidden="true"
                />
              </summary>
              <p className="-mt-1 px-5 pb-5 leading-relaxed whitespace-pre-line text-tinta/75 dark:text-white/75">
                {f.answer}
              </p>
            </details>
          ))}
        </div>
      )}
    </>
  );
}
