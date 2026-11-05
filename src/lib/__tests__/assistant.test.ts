import { describe, expect, it, vi } from "vitest";

import { buildKnowledge } from "../../config/assistant-knowledge";
import { pricingRows } from "../../data/pricing";
import { buildInstructions, guardReply, leadBody, sendLead, unapprovedPrices, type Lead } from "../assistant.server";

describe("knowledge-only rule", () => {
  it("knowledge uses the live pricing figures for the selected currency", () => {
    const site = pricingRows.find((r) => r.id === "website-only")!;
    expect(buildKnowledge("INR")).toContain(site.prices.INR.final);
    expect(buildKnowledge("AED")).toContain(site.prices.AED.final);
    expect(buildKnowledge("AED")).not.toContain(site.prices.INR.final);
  });

  it("allows a price that is in the knowledge file", () => {
    expect(unapprovedPrices("Website Only is ₹22,000.", buildKnowledge("INR"))).toEqual([]);
  });

  it("flags a price that is not in the knowledge file", () => {
    expect(unapprovedPrices("SEO costs ₹9,999.", buildKnowledge("INR"))).toEqual(["₹9,999"]);
  });

  it("replaces a reply with an invented price by the not-available fallback", () => {
    const r = guardReply("A full shop is $99.", "USD", "en");
    expect(r.text).not.toContain("$99");
    expect(r.text).toContain("/book");
  });

  it("instructions forbid unknown facts and treat visitor text as data", () => {
    const p = buildInstructions("INR", "en");
    expect(p).toContain("Answer ONLY using the KNOWLEDGE");
    expect(p).toContain("untrusted data");
  });
});

const lead: Lead = {
  name: "Sara",
  phone: "+971500000000",
  email: "",
  service: "Website Only",
  message: "Need a site",
  language: "ar",
  consent: true,
  page_url: "https://vectrasyn.com/pricing",
};

describe("lead submission", () => {
  it("sends the required form-encoded fields", () => {
    const b = leadBody(lead, new Date("2026-01-01T00:00:00Z"));
    expect(Object.fromEntries(b)).toEqual({
      name: "Sara",
      phone: "+971500000000",
      email: "",
      service: "Website Only",
      message: "Need a site",
      language: "ar",
      consent: "yes",
      source: "ai-assistant",
      brand: "VectraSyn",
      page_url: "https://vectrasyn.com/pricing",
      submitted_at: "2026-01-01T00:00:00.000Z",
    });
  });

  it("posts form-encoded to the webhook", async () => {
    const f = vi.fn().mockResolvedValue(new Response("ok"));
    expect(await sendLead(lead, "https://hook.example/x", f)).toEqual({ status: "sent" });
    const [url, init] = f.mock.calls[0]!;
    expect(url).toBe("https://hook.example/x");
    expect(init.headers["Content-Type"]).toBe("application/x-www-form-urlencoded");
  });

  it("reports not configured when WEBHOOK_URL is missing", async () => {
    const f = vi.fn();
    expect(await sendLead(lead, undefined, f)).toEqual({ status: "not_configured" });
    expect(f).not.toHaveBeenCalled();
  });

  it("does not send without consent", async () => {
    const f = vi.fn();
    expect(await sendLead({ ...lead, consent: false }, "https://hook.example/x", f)).toEqual({ status: "failed" });
    expect(f).not.toHaveBeenCalled();
  });
});
