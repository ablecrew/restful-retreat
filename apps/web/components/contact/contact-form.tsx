"use client";

import { useState, type FormEvent } from "react";
import { Mail, Send } from "lucide-react";
import { Alert, Button, Field, Input, Textarea } from "@/components/ui/primitives";
import { ApiClientError } from "@/lib/api/client";
import { contactService } from "@/lib/api/services";

type FormState = { name: string; email: string; subject: string; message: string };
const initialForm: FormState = { name: "", email: "", subject: "", message: "" };

export function ContactForm() {
    const [form, setForm] = useState<FormState>(initialForm);
    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    function update<K extends keyof FormState>(key: K, value: FormState[K]) {
        setForm((current) => ({ ...current, [key]: value }));
        setSuccess(null);
        setError(null);
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting) return;
        setSubmitting(true);
        setError(null);
        setSuccess(null);
        try {
            const result = await contactService.submit({
                name: form.name.trim(),
                email: form.email.trim().toLowerCase(),
                subject: form.subject.trim(),
                message: form.message.trim(),
            });
            setSuccess(result.message || "Your enquiry has been received successfully.");
            setForm(initialForm);
        } catch (cause) {
            setError(
                cause instanceof ApiClientError
                    ? cause.message
                    : cause instanceof Error
                        ? cause.message
                        : "We could not submit your enquiry. Please try again.",
            );
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="rounded-2xl border border-sand bg-white p-6">
            <h2 className="flex items-center gap-2 text-xl">
                <Mail className="h-5 w-5 text-antique" aria-hidden="true" />
                Send an enquiry to our team
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-charcoal/55">
                Complete the form and our team will receive your enquiry. We will use your email address to reply.
            </p>

            {success ? <div className="mt-4"><Alert tone="success" title="Enquiry received">{success}</Alert></div> : null}
            {error ? <div className="mt-4"><Alert tone="danger" title="Unable to submit enquiry">{error}</Alert></div> : null}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <Field label="Your name" htmlFor="contact-name" required>
                    <Input id="contact-name" name="name" autoComplete="name" maxLength={120} value={form.name}
                           onChange={(event) => update("name", event.target.value)} required disabled={submitting} />
                </Field>
                <Field label="Your email address" htmlFor="contact-email" required>
                    <Input id="contact-email" name="email" type="email" autoComplete="email" maxLength={255}
                           value={form.email} onChange={(event) => update("email", event.target.value)} required disabled={submitting} />
                </Field>
                <Field label="Subject" htmlFor="contact-subject" required>
                    <Input id="contact-subject" name="subject" placeholder="Enquiry about a stay" maxLength={180}
                           value={form.subject} onChange={(event) => update("subject", event.target.value)} required disabled={submitting} />
                </Field>
                <Field label="Message" htmlFor="contact-message" required hint="Please provide at least 10 characters.">
                    <Textarea id="contact-message" name="message" className="min-h-32" minLength={10} maxLength={10000}
                              value={form.message} onChange={(event) => update("message", event.target.value)} required disabled={submitting} />
                </Field>
                <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {submitting ? "Submitting enquiry…" : "Submit enquiry"}
                </Button>
            </form>
            <p className="mt-3 text-[0.68rem] leading-relaxed text-charcoal/45">
                Never include card numbers, passwords or M-Pesa PINs in your message.
            </p>
        </div>
    );
}
