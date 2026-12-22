"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Info, Loader2, Send } from "lucide-react";
import { validateContactInput } from "@/lib/public-validation";

type SubmitState =
  | { status: "idle" }
  | { status: "delivered"; message: string }
  | { status: "unconfigured"; message: string }
  | { status: "error"; message: string };

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot field
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitState>({ status: "idle" });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult({ status: "idle" });

    const validation = validateContactInput({
      name,
      email,
      subject,
      message,
      website,
    });

    if (validation.isSpam) {
      setResult({
        status: "error",
        message: "Submission blocked by spam verification.",
      });
      return;
    }

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
          website,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        delivered?: boolean;
        configured?: boolean;
        message?: string;
        errors?: Record<string, string>;
      };

      if (data.errors) {
        setFieldErrors(data.errors);
      }

      if (res.ok && data.delivered) {
        setResult({
          status: "delivered",
          message:
            data.message ||
            "Your message has been delivered. Thank you for contacting StudyWeb.",
        });
        setName("");
        setEmail("");
        setSubject("");
        setMessage("");
        return;
      }

      if (res.status === 503 && data.configured === false) {
        setResult({
          status: "unconfigured",
          message:
            data.message ||
            "Your form input was validated, but no outbound email or webhook delivery service is configured on this server yet.",
        });
        return;
      }

      setResult({
        status: "error",
        message:
          data.message || "Unable to submit your message. Please try again.",
      });
    } catch {
      setResult({
        status: "error",
        message:
          "Network error while contacting the StudyWeb server. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="glass-panel space-y-5 rounded-2xl p-5 sm:p-8"
    >
      {/* Honeypot anti-spam trap hidden from real users */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-name"
            className="block text-sm font-semibold text-foreground"
          >
            Name
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            className="mt-1.5 h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3.5 text-base text-foreground placeholder:text-muted focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 sm:text-sm"
          />
          {fieldErrors.name ? (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.name}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="contact-email"
            className="block text-sm font-semibold text-foreground"
          >
            Email
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3.5 text-base text-foreground placeholder:text-muted focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 sm:text-sm"
          />
          {fieldErrors.email ? (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.email}
            </p>
          ) : null}
        </div>
      </div>

      <div>
        <label
          htmlFor="contact-subject"
          className="block text-sm font-semibold text-foreground"
        >
          Subject
        </label>
        <input
          id="contact-subject"
          name="subject"
          type="text"
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="How can we help?"
          className="mt-1.5 h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3.5 text-base text-foreground placeholder:text-muted focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 sm:text-sm"
        />
        {fieldErrors.subject ? (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400">
            {fieldErrors.subject}
          </p>
        ) : null}
      </div>

      <div>
        <label
          htmlFor="contact-message"
          className="block text-sm font-semibold text-foreground"
        >
          Message
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={5}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Share your question, feedback, or technical details..."
          className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] p-3.5 text-base leading-relaxed text-foreground placeholder:text-muted focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 sm:text-sm"
        />
        {fieldErrors.message ? (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400">
            {fieldErrors.message}
          </p>
        ) : null}
      </div>

      {result.status === "delivered" ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-sm text-emerald-800 dark:text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{result.message}</p>
        </div>
      ) : null}

      {result.status === "unconfigured" ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-sm text-amber-900 dark:text-amber-200"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{result.message}</p>
        </div>
      ) : null}

      {result.status === "error" ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-500/35 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{result.message}</p>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90 active:scale-[0.99] disabled:opacity-50 sm:w-auto"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Sending message...
          </>
        ) : (
          <>
            <Send className="h-4 w-4" />
            Submit Message
          </>
        )}
      </button>
    </form>
  );
}
