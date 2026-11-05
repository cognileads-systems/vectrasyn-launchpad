import { useEffect, useRef, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bot, CalendarDays, MessageCircle, Send, X } from "lucide-react";

import { useLanguage } from "../../i18n";
import { useCart } from "../../lib/cart";
import { CAL_URL, WHATSAPP_URL } from "../../lib/site";
import { askAssistant, getAssistantStatus, submitAssistantLead } from "../../lib/assistant.functions";

const MAX = 500;
type Msg = { role: "user" | "assistant"; content: string };

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function AssistantWidget() {
  const { lang, dir, t } = useLanguage();
  const { currency } = useCart();
  const ask = useServerFn(askAssistant);
  const status = useServerFn(getAssistantStatus);
  const submit = useServerFn(submitAssistantLead);

  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [showLead, setShowLead] = useState(false);
  const [leadsEnabled, setLeadsEnabled] = useState<boolean | null>(null);
  const [leadState, setLeadState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bubbleRef = useRef<HTMLButtonElement>(null);

  const greeting = t("assistant.greeting");
  const shown: Msg[] = [{ role: "assistant", content: greeting }, ...msgs];

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
      if (leadsEnabled === null) status().then((s) => setLeadsEnabled(s.leadsEnabled)).catch(() => setLeadsEnabled(false));
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs, showLead, busy]);

  function close() {
    setOpen(false);
    bubbleRef.current?.focus();
  }

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const text = input.trim().slice(0, MAX);
    if (!text || busy) return;
    const next = [...msgs, { role: "user" as const, content: text }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    try {
      const r = await ask({ data: { lang, currency, messages: next.slice(-24) } });
      const reply = r.error === "rate_limited" ? t("assistant.rateLimited") : r.text;
      setMsgs((m) => [...m, { role: "assistant", content: reply }]);
      if (r.wantsLead) setShowLead(true);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: t("assistant.error") }]);
    } finally {
      setBusy(false);
    }
  }

  async function sendLead(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLeadState("sending");
    try {
      const r = await submit({
        data: {
          name: String(f.get("name") ?? ""),
          phone: String(f.get("phone") ?? ""),
          email: String(f.get("email") ?? ""),
          service: String(f.get("service") ?? ""),
          message: String(f.get("message") ?? ""),
          language: lang,
          consent: f.get("consent") === "on",
          page_url: window.location.href,
        },
      });
      if (r.status === "not_configured") setLeadsEnabled(false);
      setLeadState(r.status === "sent" ? "sent" : "failed");
    } catch {
      setLeadState("failed");
    }
  }

  const field = `w-full rounded-xl border border-input bg-background px-3 py-2 text-sm ${focusRing}`;

  return (
    <div dir="ltr" className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3">
      {open ? (
        <section
          dir={dir}
          role="dialog"
          aria-label={t("assistant.label")}
          onKeyDown={(e) => e.key === "Escape" && close()}
          className="card-soft flex h-[min(34rem,calc(100dvh-6rem))] w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden"
        >
          <header className="flex items-center justify-between gap-2 border-b border-border bg-sand px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Bot className="size-4" aria-hidden />
              </span>
              <h2 className="text-sm font-semibold">{t("assistant.label")}</h2>
            </div>
            <button type="button" onClick={close} aria-label={t("assistant.close")} className={`rounded-full p-1.5 text-muted-foreground hover:text-foreground ${focusRing}`}>
              <X className="size-4" />
            </button>
          </header>

          <div ref={listRef} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm">
            {shown.map((m, i) => (
              <p
                key={i}
                className={
                  m.role === "user"
                    ? "ms-auto max-w-[85%] whitespace-pre-wrap rounded-2xl bg-secondary px-3 py-2 text-secondary-foreground"
                    : "max-w-[90%] whitespace-pre-wrap text-foreground"
                }
              >
                {m.content}
              </p>
            ))}
            {busy ? <p className="text-muted-foreground">{t("assistant.thinking")}</p> : null}

            {showLead ? (
              leadsEnabled === false ? (
                <p className="rounded-xl bg-accent p-3 text-accent-foreground">
                  {t("assistant.lead.fallback")}{" "}
                  <a href="/book" className={`font-semibold underline ${focusRing}`}>{t("assistant.bookPage")}</a>
                </p>
              ) : leadState === "sent" ? (
                <p role="status" className="rounded-xl bg-accent p-3 font-medium text-accent-foreground">
                  {t("assistant.lead.sent")}
                </p>
              ) : (
                <form onSubmit={sendLead} className="space-y-2 rounded-xl border border-border p-3">
                  <p className="font-medium">{t("assistant.lead.intro")}</p>
                  <input name="name" required maxLength={100} placeholder={t("assistant.lead.name")} aria-label={t("assistant.lead.name")} className={field} />
                  <input name="phone" required minLength={5} maxLength={40} inputMode="tel" placeholder={t("assistant.lead.phone")} aria-label={t("assistant.lead.phone")} className={field} />
                  <input name="email" type="email" maxLength={255} placeholder={t("assistant.lead.email")} aria-label={t("assistant.lead.email")} className={field} />
                  <input name="service" maxLength={100} placeholder={t("assistant.lead.service")} aria-label={t("assistant.lead.service")} className={field} />
                  <textarea name="message" required maxLength={MAX} rows={2} placeholder={t("assistant.lead.message")} aria-label={t("assistant.lead.message")} className={field} />
                  <label className="flex items-start gap-2 text-xs text-muted-foreground">
                    <input type="checkbox" name="consent" required className={`mt-0.5 ${focusRing}`} />
                    {t("assistant.lead.consent")}
                  </label>
                  {leadState === "failed" ? <p role="alert" className="text-xs text-destructive">{t("assistant.lead.failed")}</p> : null}
                  <button type="submit" disabled={leadState === "sending"} className={`w-full rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60 ${focusRing}`}>
                    {leadState === "sending" ? t("assistant.lead.sending") : t("assistant.lead.submit")}
                  </button>
                </form>
              )
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-border px-4 pt-3">
            <a href={CAL_URL} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-accent ${focusRing}`}>
              <CalendarDays className="size-3.5" aria-hidden /> {t("assistant.bookCall")}
            </a>
            {WHATSAPP_URL ? (
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-accent ${focusRing}`}>
                <MessageCircle className="size-3.5" aria-hidden /> WhatsApp
              </a>
            ) : null}
            {!showLead ? (
              <button type="button" onClick={() => setShowLead(true)} className={`rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-accent ${focusRing}`}>
                {t("assistant.requestQuote")}
              </button>
            ) : null}
          </div>

          <form onSubmit={send} className="flex items-end gap-2 p-3">
            <div className="flex-1">
              <textarea
                ref={inputRef}
                value={input}
                maxLength={MAX}
                rows={1}
                onChange={(e) => setInput(e.target.value.slice(0, MAX))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                placeholder={t("assistant.placeholder")}
                aria-label={t("assistant.placeholder")}
                className={`${field} resize-none`}
              />
              <span className="mt-1 block text-end text-[11px] text-muted-foreground">{input.length}/{MAX}</span>
            </div>
            <button type="submit" disabled={busy || !input.trim()} aria-label={t("assistant.send")} className={`mb-5 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50 ${focusRing}`}>
              <Send className="size-4 rtl:-scale-x-100" />
            </button>
          </form>
        </section>
      ) : null}

      <button
        ref={bubbleRef}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-label={open ? t("assistant.close") : t("assistant.open")}
        className={`inline-flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lift transition-transform hover:-translate-y-0.5 ${focusRing}`}
      >
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </button>
    </div>
  );
}
