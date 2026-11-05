import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";

import {
  MAX_MESSAGE_CHARS,
  MAX_TURNS,
  buildInstructions,
  fallbackReply,
  guardReply,
  rateLimited,
  sendLead,
} from "./assistant.server";

const lang = z.enum(["en", "ar"]);
const currency = z.enum(["INR", "USD", "AED"]);

function visitorKey(scope: string) {
  const ip =
    getRequestHeader("cf-connecting-ip") ??
    getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ??
    "anon";
  return `${scope}:${ip}`;
}

export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        lang,
        currency,
        messages: z
          .array(
            z.object({
              role: z.enum(["user", "assistant"]),
              content: z.string().trim().min(1).max(MAX_MESSAGE_CHARS * 2),
            }),
          )
          .min(1)
          .max(MAX_TURNS * 2),
      })
      .refine((d) => d.messages.filter((m) => m.role === "user").every((m) => m.content.length <= MAX_MESSAGE_CHARS))
      .parse(data),
  )
  .handler(async ({ data }) => {
    if (rateLimited(visitorKey("chat"))) return { text: "", wantsLead: false, error: "rate_limited" as const };
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { text: fallbackReply(data.lang), wantsLead: false, error: "unavailable" as const };

    const [{ createOpenAI }, { streamText }] = await Promise.all([import("@ai-sdk/openai"), import("ai")]);
    const provider = createOpenAI({
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey,
      headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    });
    try {
      const result = streamText({
        model: provider.responses("openai/gpt-6-astra"),
        instructions: buildInstructions(data.currency, data.lang),
        // Visitor text is wrapped and passed as data only.
        messages: data.messages.slice(-MAX_TURNS * 2).map((m) => ({ role: m.role, content: m.content })),
        maxRetries: 0,
        providerOptions: {
          openai: {
            forceReasoning: true,
            reasoningEffort: "low",
            reasoningSummary: "auto",
            store: false,
            include: ["reasoning.encrypted_content"],
          },
        },
      });
      const text = await result.text;
      return { ...guardReply(text, data.currency, data.lang), error: null };
    } catch (err) {
      console.error("assistant error", err);
      return { text: fallbackReply(data.lang), wantsLead: false, error: "unavailable" as const };
    }
  });

export const getAssistantStatus = createServerFn({ method: "GET" }).handler(async () => ({
  leadsEnabled: Boolean(process.env["WEBHOOK_URL"]),
}));

export const submitAssistantLead = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        name: z.string().trim().min(1).max(100),
        phone: z.string().trim().min(5).max(40),
        email: z.union([z.literal(""), z.string().trim().email().max(255)]),
        service: z.string().trim().max(100),
        message: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
        language: lang,
        consent: z.literal(true),
        page_url: z.string().url().max(500),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    if (rateLimited(visitorKey("lead"), 5)) return { status: "failed" as const };
    return sendLead(data, process.env["WEBHOOK_URL"]);
  });
