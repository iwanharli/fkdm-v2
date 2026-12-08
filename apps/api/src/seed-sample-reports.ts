// Three realistic sample reports for one pelapor, to review the design locally. Development
// only. Safe to run again: earlier samples of that pelapor are replaced. Photos are generated
// and clearly labelled "Foto contoh" so they are never mistaken for real evidence.
// Usage: node --env-file=../../.env --import tsx src/seed-sample-reports.ts [code=petugas]
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { schema } from "@fkdm/db";
import { and, eq, inArray, like } from "drizzle-orm";
import sharp from "sharp";
import { db } from "./db.ts";

if (process.env.NODE_ENV === "production")
  throw new Error("Sample reports are for development only");

const code = process.argv[2] ?? "petugas";
const STORAGE = resolve(
  process.env.STORAGE_DIR ?? new URL("../../../storage", import.meta.url).pathname,
);
const SAMPLE_PREFIX = "Contoh ·";

const [reporter] = await db
  .select({ id: schema.users.id })
  .from(schema.users)
  .where(eq(schema.users.code, code));
if (!reporter) throw new Error(`Account "${code}" not found`);
const [reviewer] = await db
  .select({ id: schema.users.id })
  .from(schema.users)
  .where(eq(schema.users.code, "admin"));

const categoryId = async (c: string) => {
  const [row] = await db
    .select({ id: schema.categories.id })
    .from(schema.categories)
    .where(eq(schema.categories.code, c));
  if (!row) throw new Error(`Category ${c} missing (run pnpm db:seed)`);
  return row.id;
};

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);

/** A generated photo stand-in: a soft scene gradient with the caption and a "Foto contoh" tag. */
async function photo(caption: string, hue: number, key: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="960">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="hsl(${hue},45%,72%)"/><stop offset="1" stop-color="hsl(${hue + 20},35%,38%)"/>
  </linearGradient></defs>
  <rect width="1280" height="960" fill="url(#g)"/>
  <g fill="hsl(${hue},30%,25%)" opacity="0.55">
    <rect x="80" y="520" width="180" height="440"/><rect x="290" y="430" width="140" height="530"/>
    <rect x="470" y="580" width="220" height="380"/><rect x="730" y="470" width="160" height="490"/>
    <rect x="930" y="540" width="270" height="420"/>
  </g>
  <rect x="48" y="48" width="230" height="56" rx="28" fill="rgba(11,23,54,0.75)"/>
  <text x="163" y="85" font-family="Helvetica, Arial, sans-serif" font-size="26" font-weight="700" fill="#ffd77a" text-anchor="middle">FOTO CONTOH</text>
  <text x="640" y="880" font-family="Helvetica, Arial, sans-serif" font-size="40" font-weight="700" fill="#fff" text-anchor="middle">${caption}</text>
</svg>`;
  const bytes = await sharp(Buffer.from(svg)).jpeg({ quality: 82 }).toBuffer();
  const path = join(STORAGE, key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
  return { size: bytes.byteLength, width: 1280, height: 960 };
}

type Sample = {
  title: string;
  description: string;
  category: string;
  region: string;
  at: { y: number; x: number };
  locationText: string;
  suggestedAction: string;
  stakeholder: string;
  urgency: "normal" | "high";
  createdHoursAgo: number;
  occurredHoursBefore: number;
  photos: [string, number][];
  review?: { status: "accepted" | "rejected"; note: string; afterHours: number };
  comments?: { by: "reporter" | "reviewer"; body: string; afterHours: number }[];
};

const SAMPLES: Sample[] = [
  {
    title: "Tawuran pelajar di dekat Stasiun Manggarai",
    description:
      "Sekitar pukul 16.30 terlihat dua kelompok pelajar (kurang lebih 30 orang) saling lempar batu di Jl. Dr. Saharjo dekat pintu selatan Stasiun Manggarai. Beberapa membawa senjata tajam dan sabuk. Arus lalu lintas tersendat dan pedagang menutup lapak. Warga sudah menghubungi Polsek Tebet, namun kelompok masih berkumpul di sekitar flyover.",
    category: "IA-SOS-02",
    region: "31.74.01.1007",
    at: { y: -6.21281, x: 106.85062 },
    locationText: "Jl. Dr. Saharjo, depan pintu selatan Stasiun Manggarai",
    suggestedAction:
      "Patroli gabungan pada jam pulang sekolah dan koordinasi dengan pihak sekolah.",
    stakeholder: "Polsek Tebet, Satpol PP Kecamatan Tebet, Sudin Pendidikan",
    urgency: "high",
    createdHoursAgo: 3,
    occurredHoursBefore: 0.5,
    photos: [
      ["Kerumunan pelajar di Jl. Dr. Saharjo", 8],
      ["Lalu lintas tersendat dekat flyover", 25],
    ],
  },
  {
    title: "Genangan air 40 cm di Jl. Kemang Raya setelah hujan deras",
    description:
      "Hujan deras sejak pukul 14.00 menyebabkan genangan setinggi sekitar 40 cm di Jl. Kemang Raya, tepatnya depan minimarket dekat pertigaan Kemang Selatan. Saluran air tersumbat sampah dan lumpur. Kendaraan roda dua banyak yang mogok dan arus lalu lintas melambat hingga 1 km.",
    category: "LK-EKBANG",
    region: "31.74.03.1002",
    at: { y: -6.26197, x: 106.81487 },
    locationText: "Jl. Kemang Raya, depan minimarket dekat pertigaan Kemang Selatan",
    suggestedAction: "Pengerukan saluran dan pengangkutan sampah di sepanjang Jl. Kemang Raya.",
    stakeholder: "Sudin SDA Jakarta Selatan, PPSU Kelurahan Bangka",
    urgency: "normal",
    createdHoursAgo: 52,
    occurredHoursBefore: 1,
    photos: [
      ["Genangan di Jl. Kemang Raya", 200],
      ["Saluran tersumbat sampah", 185],
      ["Motor mogok di genangan", 210],
    ],
    review: {
      status: "accepted",
      note: "Laporan diteruskan ke Sudin SDA Jakarta Selatan. Pengerukan saluran dijadwalkan besok pagi.",
      afterHours: 4,
    },
    comments: [
      {
        by: "reporter",
        body: "Pagi ini petugas PPSU sudah mulai membersihkan saluran. Genangan sudah surut.",
        afterHours: 20,
      },
    ],
  },
  {
    title: "Pemantauan kegiatan Posyandu balita dan lansia RW 05",
    description:
      "Kegiatan Posyandu di Pos RW 05 Kelurahan Kebon Kacang berjalan tertib. Hadir 42 balita dan 27 lansia. Dilakukan penimbangan, imunisasi, pemberian makanan tambahan, dan cek tekanan darah. Kader menyampaikan stok vitamin A menipis untuk jadwal bulan depan.",
    category: "LK-KESRA",
    region: "31.71.07.1006",
    at: { y: -6.19052, x: 106.8166 },
    locationText: "Pos RW 05, Jl. Kebon Kacang Raya",
    suggestedAction: "Penambahan stok vitamin A dari Puskesmas Kecamatan Tanah Abang.",
    stakeholder: "Puskesmas Kecamatan Tanah Abang, Kader PKK RW 05",
    urgency: "normal",
    createdHoursAgo: 26,
    occurredHoursBefore: 3,
    photos: [["Penimbangan balita di Pos RW 05", 140]],
  },
];

// Replace earlier samples of this pelapor (and their files' rows).
const old = await db
  .select({ id: schema.reports.id })
  .from(schema.reports)
  .where(
    and(
      eq(schema.reports.reporterId, reporter.id),
      like(schema.reports.description, `%${SAMPLE_PREFIX}%`),
    ),
  );
const oldIds = old.map((r) => r.id);
if (oldIds.length) {
  await db.delete(schema.reportEvents).where(inArray(schema.reportEvents.reportId, oldIds));
  await db
    .delete(schema.reportAttachments)
    .where(inArray(schema.reportAttachments.reportId, oldIds));
  await db.delete(schema.reports).where(inArray(schema.reports.id, oldIds));
}

for (const [i, s] of SAMPLES.entries()) {
  const createdAt = hoursAgo(s.createdHoursAgo);
  const reviewedAt = s.review
    ? new Date(createdAt.getTime() + s.review.afterHours * 3_600_000)
    : null;
  const [report] = await db
    .insert(schema.reports)
    .values({
      reporterId: reporter.id,
      categoryId: await categoryId(s.category),
      title: s.title,
      // The marker lets this script find its own samples again; it reads as a footnote.
      description: `${s.description}\n\n(${SAMPLE_PREFIX} laporan contoh untuk melihat tampilan.)`,
      occurredAt: new Date(createdAt.getTime() - s.occurredHoursBefore * 3_600_000),
      locationText: s.locationText,
      location: s.at,
      // Reporter stood a few metres from the incident, as the distance rule requires.
      reporterLocation: { x: s.at.x + 0.0002, y: s.at.y + 0.0001 },
      reporterLocationAccuracy: 12,
      reporterLocatedAt: createdAt,
      regionCode: s.region,
      suggestedAction: s.suggestedAction,
      stakeholder: s.stakeholder,
      urgency: s.urgency,
      status: s.review?.status ?? "submitted",
      reviewedBy: s.review && reviewer ? reviewer.id : null,
      reviewedAt,
      createdAt,
      updatedAt: reviewedAt ?? createdAt,
    })
    .returning({ id: schema.reports.id, code: schema.reports.code });
  if (!report) throw new Error("Sample report was not saved");

  for (const [n, [caption, hue]] of s.photos.entries()) {
    const key = `reports/sample/${report.code}-${n + 1}.jpg`;
    const img = await photo(caption, hue, key);
    await db.insert(schema.reportAttachments).values({
      reportId: report.id,
      uploadedBy: reporter.id,
      storageKey: key,
      originalName: `foto-${n + 1}.jpg`,
      mimeType: "image/jpeg",
      sizeBytes: img.size,
      width: img.width,
      height: img.height,
      createdAt,
    });
  }

  const events: (typeof schema.reportEvents.$inferInsert)[] = [
    {
      reportId: report.id,
      actorId: reporter.id,
      type: "created",
      toStatus: "submitted",
      createdAt,
    },
  ];
  if (s.review && reviewer && reviewedAt)
    events.push({
      reportId: report.id,
      actorId: reviewer.id,
      type: "status_changed",
      fromStatus: "submitted",
      toStatus: s.review.status,
      body: s.review.note,
      createdAt: reviewedAt,
    });
  for (const c of s.comments ?? [])
    events.push({
      reportId: report.id,
      actorId: c.by === "reporter" ? reporter.id : (reviewer?.id ?? reporter.id),
      type: "comment",
      body: c.body,
      createdAt: new Date(createdAt.getTime() + c.afterHours * 3_600_000),
    });
  await db.insert(schema.reportEvents).values(events);
  console.log(
    `${i + 1}. ${report.code}  ${s.review?.status ?? "submitted"}${s.urgency === "high" ? " (mendesak)" : ""}  ${s.title}`,
  );
}

await db.$client.end();
