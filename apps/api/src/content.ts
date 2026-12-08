// Static pages (Tentang Kami, Kebijakan Privasi, ...) and the help page's FAQ. Page bodies are
// HTML written by superadmins or migrated from v1; they are sanitised on save and on read.
import { schema } from "@fkdm/db";
import { DEFAULT_FAQ, type FaqItem, faqList, type pageInput, type z } from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { and, asc, eq } from "drizzle-orm";
import sanitizeHtml from "sanitize-html";
import { db } from "./db.ts";
import { type Actor, audit } from "./management.ts";
import { URGENT_EMAILS_SETTING } from "./report-notify.ts";

const FAQ_KEY = "help.faq";

/** Text formatting, lists, headings, links and simple tables; no scripts, styles or embeds. */
export const cleanHtml = (html: string) =>
  sanitizeHtml(html, {
    allowedTags: [
      "p",
      "br",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "ul",
      "ol",
      "li",
      "h2",
      "h3",
      "h4",
      "a",
      "blockquote",
      "hr",
      "table",
      "thead",
      "tbody",
      "tr",
      "th",
      "td",
    ],
    allowedAttributes: { a: ["href", "title", "rel"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    transformTags: { a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }) },
  }).trim();

const columns = {
  slug: schema.pages.slug,
  title: schema.pages.title,
  body: schema.pages.body,
  isPublished: schema.pages.isPublished,
  updatedAt: schema.pages.updatedAt,
};

export async function publicPage(slug: string) {
  const [page] = await db
    .select(columns)
    .from(schema.pages)
    .where(
      and(
        eq(schema.pages.slug, slug),
        eq(schema.pages.locale, "id"),
        eq(schema.pages.isPublished, true),
      ),
    );
  if (!page) throw new ORPCError("NOT_FOUND", { message: "Halaman tidak ditemukan" });
  return { ...page, body: cleanHtml(page.body) };
}

export async function faqs(): Promise<FaqItem[]> {
  const [row] = await db
    .select({ value: schema.settings.value })
    .from(schema.settings)
    .where(eq(schema.settings.key, FAQ_KEY));
  const parsed = faqList.safeParse(row?.value);
  return parsed.success && parsed.data.length ? parsed.data : DEFAULT_FAQ;
}

export async function helpContent() {
  const pages = await db
    .select({ slug: schema.pages.slug, title: schema.pages.title })
    .from(schema.pages)
    .where(and(eq(schema.pages.locale, "id"), eq(schema.pages.isPublished, true)))
    .orderBy(asc(schema.pages.title));
  return { faqs: await faqs(), pages };
}

export async function allPages() {
  const pages = await db
    .select(columns)
    .from(schema.pages)
    .where(eq(schema.pages.locale, "id"))
    .orderBy(asc(schema.pages.title));
  return pages.map((p) => ({ ...p, body: cleanHtml(p.body) }));
}

export async function savePage(input: z.output<typeof pageInput>, actor: Actor) {
  const values = {
    slug: input.slug,
    title: input.title,
    body: cleanHtml(input.body),
    isPublished: input.isPublished,
  };
  if (!values.body)
    throw new ORPCError("BAD_REQUEST", { message: "Isi halaman kosong setelah dibersihkan" });
  try {
    if (input.originalSlug) {
      const updated = await db
        .update(schema.pages)
        .set(values)
        .where(and(eq(schema.pages.slug, input.originalSlug), eq(schema.pages.locale, "id")))
        .returning({ slug: schema.pages.slug });
      if (!updated.length) throw new ORPCError("NOT_FOUND", { message: "Halaman tidak ditemukan" });
    } else {
      await db.insert(schema.pages).values({ ...values, locale: "id" });
    }
  } catch (error) {
    const pg =
      (error as { cause?: { code?: string }; code?: string }).cause ?? (error as { code?: string });
    if (pg.code === "23505")
      throw new ORPCError("CONFLICT", { message: "Alamat halaman sudah dipakai halaman lain" });
    throw error;
  }
  await audit(actor, input.originalSlug ? "page.update" : "page.create", "page", input.slug, {
    from: input.originalSlug !== input.slug ? input.originalSlug : undefined,
    isPublished: input.isPublished,
  });
  return { slug: input.slug };
}

export async function deletePage(slug: string, actor: Actor) {
  const removed = await db
    .delete(schema.pages)
    .where(and(eq(schema.pages.slug, slug), eq(schema.pages.locale, "id")))
    .returning({ slug: schema.pages.slug });
  if (!removed.length) throw new ORPCError("NOT_FOUND", { message: "Halaman tidak ditemukan" });
  await audit(actor, "page.delete", "page", slug);
  return { ok: true as const };
}

export async function saveFaq(items: FaqItem[], actor: Actor) {
  await db
    .insert(schema.settings)
    .values({ key: FAQ_KEY, value: items })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: items } });
  await audit(actor, "help.faq.update", "setting", FAQ_KEY, { count: items.length });
  return { ok: true as const };
}

export async function getSettings() {
  const [row] = await db
    .select({ value: schema.settings.value })
    .from(schema.settings)
    .where(eq(schema.settings.key, URGENT_EMAILS_SETTING));
  const urgentEmails = Array.isArray(row?.value)
    ? row.value.filter((v): v is string => typeof v === "string")
    : [];
  return { urgentEmails, faqs: await faqs() };
}

export async function saveUrgentEmails(emails: string[], actor: Actor) {
  const unique = [...new Set(emails)];
  await db
    .insert(schema.settings)
    .values({ key: URGENT_EMAILS_SETTING, value: unique })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: unique } });
  await audit(actor, "settings.urgent_emails", "setting", URGENT_EMAILS_SETTING, {
    count: unique.length,
  });
  return { ok: true as const };
}
