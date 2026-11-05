/**
 * The ONLY facts the AI assistant may use. Do not add facts here without owner approval.
 * Plan names and prices are imported from src/data/pricing.ts so they never drift.
 */
import en from "../i18n/en.json";
import { pricingRows, type CurrencyCode } from "../data/pricing";
import { CAL_URL } from "../lib/site";

const names = en as Record<string, string>;

export const APPROVED_FACTS: string[] = [
  "VectraSyn builds websites, apps, automation and branding for small businesses.",
  "Fixed prices, quick turnaround, plain language.",
  "The site is available in English and Arabic.",
  "Audience: small and growing businesses, starting with Dubai.",
  `Bookings: ${CAL_URL}`,
  "Pages: /pricing, /book, /contact, /about, /proof-of-work.",
];

export type PlanFact = { id: string; name: string; list: string; final: string; recurring: boolean; custom: boolean };

export function planFacts(currency: CurrencyCode): PlanFact[] {
  return pricingRows.map((row) => ({
    id: row.id,
    name: names[`pricing.rows.${row.id}.service`] ?? row.id,
    list: row.prices[currency].list,
    final: row.prices[currency].final,
    recurring: Boolean(row.recurring),
    custom: Boolean(row.custom),
  }));
}

/** Plain-text knowledge block given to the assistant, in the visitor's selected currency. */
export function buildKnowledge(currency: CurrencyCode): string {
  const plans = planFacts(currency).map((p) => {
    const suffix = p.recurring ? " per month" : p.custom ? " (custom quote range)" : "";
    return `- ${p.name}: ${p.final}${suffix} (list price ${p.list})`;
  });
  return [
    "FACTS:",
    ...APPROVED_FACTS.map((f) => `- ${f}`),
    "",
    `PLANS AND PRICES (${currency}):`,
    ...plans,
  ].join("\n");
}
