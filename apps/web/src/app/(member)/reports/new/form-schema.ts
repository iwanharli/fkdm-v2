import { checkReportLocation, reportFields, z } from "@fkdm/shared";

/** Same rules as the API; the date stays a datetime-local string until submit. */
export const reportFormSchema = reportFields
  .omit({ attachments: true, occurredAt: true })
  .extend({
    occurredAt: z
      .string()
      .min(1, "Isi waktu kejadian")
      .refine(
        (v) => new Date(v).getTime() <= Date.now() + 5 * 60_000,
        "Waktu kejadian tidak boleh di masa depan",
      ),
    /** Form only (not sent): the chosen kind needs the reporter on the spot (see needsOnSite). */
    onSite: z.boolean(),
  })
  .superRefine((v, ctx) => checkReportLocation(v, ctx, v.onSite));

export type ReportForm = z.input<typeof reportFormSchema>;

export const STEPS = [
  { title: "Kategori", fields: ["categoryId"] },
  { title: "Kejadian", fields: ["title", "description", "occurredAt", "urgency"] },
  { title: "Lokasi", fields: ["reporterLocation", "location", "locationText"] },
  { title: "Lampiran", fields: ["suggestedAction", "stakeholder"] },
  { title: "Periksa & kirim", fields: [] },
] as const satisfies { title: string; fields: (keyof ReportForm)[] }[];

/** Current local time in the format a datetime-local input expects. */
export function nowLocal(): string {
  const d = new Date();
  d.setSeconds(0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** A blank report, dated now. */
export function emptyForm(): ReportForm {
  return {
    categoryId: "",
    title: "",
    description: "",
    occurredAt: nowLocal(),
    locationText: "",
    location: null,
    reporterLocation: null,
    suggestedAction: "",
    stakeholder: "",
    urgency: "normal",
    sensitive: false,
    onSite: true,
  };
}
