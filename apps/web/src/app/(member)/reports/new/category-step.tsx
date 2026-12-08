"use client";

import type { Category } from "@fkdm/shared";
import { Check, ChevronRight, ClipboardList, Eye } from "lucide-react";
import { motion } from "motion/react";
import { FALLBACK_COLOR, iconForField } from "@/components/report/category-icon";
import { cn } from "@/lib/utils";

// The two report types have no field icon of their own.
const iconFor = (c: Category) =>
  c.parentId ? iconForField(c.code) : c.code.startsWith("IA") ? Eye : ClipboardList;

/** Drill-down picker: root → field → sub-category, until a category without children. */
export function CategoryStep({
  categories,
  path,
  onPathChange,
  error,
}: {
  categories: Category[];
  path: string[];
  onPathChange: (path: string[], leafId: string | null) => void;
  error?: string;
}) {
  const childrenOf = (id: string | null) => categories.filter((c) => c.parentId === id);
  const levels: { parentId: string | null; options: Category[] }[] = [
    { parentId: null, options: childrenOf(null) },
  ];
  for (const id of path) {
    const options = childrenOf(id);
    if (options.length) levels.push({ parentId: id, options });
  }

  function pick(level: number, category: Category) {
    const nextPath = [...path.slice(0, level), category.id];
    onPathChange(nextPath, childrenOf(category.id).length ? null : category.id);
  }

  return (
    <div className="space-y-8">
      {levels.map((level, i) => (
        <motion.fieldset
          key={level.parentId ?? "root"}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <legend className="mb-3 text-sm font-bold text-malam">
            {i === 0 ? "Jenis laporan" : i === 1 ? "Bidang / seksi" : "Sub-kategori"}
          </legend>
          <div
            className={cn(
              "grid gap-3",
              i === 0 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3",
            )}
          >
            {level.options.map((c) => {
              const selected = path[i] === c.id;
              const hasChildren = childrenOf(c.id).length > 0;
              const Icon = iconFor(c);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => pick(i, c)}
                  aria-pressed={selected}
                  className={cn(
                    "group relative flex items-start gap-3 rounded-2xl border-2 bg-white p-4 text-left transition",
                    i === 0 && "p-6",
                    selected
                      ? "border-malam shadow-[0_14px_30px_-18px_rgba(11,23,54,0.7)]"
                      : "border-transparent shadow-[0_1px_0_rgba(11,23,54,0.06)] ring-1 ring-malam/10 hover:-translate-y-0.5 hover:ring-malam/30",
                  )}
                >
                  <span
                    className={cn(
                      "flex shrink-0 items-center justify-center rounded-xl",
                      i === 0 ? "size-12" : "size-10",
                    )}
                    style={{
                      background: `${c.color ?? FALLBACK_COLOR}1a`,
                      color: c.color ?? FALLBACK_COLOR,
                    }}
                  >
                    <Icon className={i === 0 ? "size-6" : "size-5"} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block font-extrabold text-malam",
                        i === 0 ? "text-xl" : "text-[15px]",
                      )}
                    >
                      {c.name}
                    </span>
                    {c.description && (
                      <span
                        className={cn(
                          "mt-1 block text-sm leading-relaxed text-tinta/60",
                          i > 0 && "line-clamp-2",
                        )}
                      >
                        {c.description}
                      </span>
                    )}
                  </span>
                  {selected && !hasChildren ? (
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-kelapa text-white">
                      <Check className="size-4" aria-hidden="true" />
                    </span>
                  ) : (
                    hasChildren && (
                      <ChevronRight
                        className={cn(
                          "mt-1 size-5 shrink-0 text-tinta/60 transition",
                          selected && "rotate-90 text-malam",
                        )}
                        aria-hidden="true"
                      />
                    )
                  )}
                </button>
              );
            })}
          </div>
        </motion.fieldset>
      ))}
      {error && (
        <p role="alert" className="text-sm font-medium text-ondel">
          {error}
        </p>
      )}
    </div>
  );
}
