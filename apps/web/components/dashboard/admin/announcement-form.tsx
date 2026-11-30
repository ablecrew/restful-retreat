"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/client";
import { adminService } from "@/lib/api/services";
import { announcementSchema } from "@/lib/validation/schemas";

const AUDIENCES = { ALL: "Everyone (guests and owners)", GUEST: "Guests", OWNER: "Property owners" } as const;
const CHANNELS = { IN_APP: "In-app only", EMAIL: "Email only", BOTH: "In-app and email" } as const;

type Values = { title: string; message: string; audience: keyof typeof AUDIENCES; channel: keyof typeof CHANNELS };
const empty: Values = { title: "", message: "", audience: "ALL", channel: "IN_APP" };

/** POST /api/v1/admin/notifications — confirm before sending; never sent twice by a double click. */
export function AnnouncementForm() {
    const router = useRouter();
    const { showToast } = useToast();
    const [values, setValues] = useState<Values>(empty);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);

    const review = (event: React.FormEvent) => {
        event.preventDefault();
        const parsed = announcementSchema.safeParse(values);
        if (!parsed.success) {
            const next: Record<string, string> = {};
            for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
            setErrors(next);
            return;
        }
        setErrors({});
        setFormError(null);
        setConfirming(true);
    };

    const send = async () => {
        if (busy) return;
        setBusy(true);
        try {
            const result = await adminService.sendAnnouncement(announcementSchema.parse(values));
            showToast({
                tone: "success",
                title: "Announcement sent",
                description: result?.recipientCount != null ? `Queued for ${result.recipientCount} recipient(s).` : `${AUDIENCES[values.audience]} · ${CHANNELS[values.channel]}`,
            });
            setValues(empty);
            setConfirming(false);
            router.refresh();
        } catch (caught) {
            if (caught instanceof ApiClientError) {
                setErrors(caught.fieldErrors);
                setFormError(caught.message);
            } else {
                setFormError("The announcement could not be sent.");
            }
            setConfirming(false);
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={review} className="min-w-0 space-y-4 rounded-2xl border border-sand bg-white p-4 sm:p-5" noValidate>
            <h2 className="text-lg">New announcement</h2>
            {formError ? <Alert tone="danger" title="Not sent">{formError}</Alert> : null}
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <Field label="Audience" htmlFor="announcement-audience" error={errors.audience} required>
                    <Select
                        id="announcement-audience"
                        value={values.audience}
                        disabled={confirming || busy}
                        onChange={(event) => setValues({ ...values, audience: event.target.value as Values["audience"] })}
                    >
                        {Object.entries(AUDIENCES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </Select>
                </Field>
                <Field label="Channel" htmlFor="announcement-channel" error={errors.channel} required>
                    <Select
                        id="announcement-channel"
                        value={values.channel}
                        disabled={confirming || busy}
                        onChange={(event) => setValues({ ...values, channel: event.target.value as Values["channel"] })}
                    >
                        {Object.entries(CHANNELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </Select>
                </Field>
            </div>
            <Field label="Title" htmlFor="announcement-title" error={errors.title} required>
                <Input
                    id="announcement-title"
                    value={values.title}
                    maxLength={150}
                    disabled={confirming || busy}
                    onChange={(event) => setValues({ ...values, title: event.target.value })}
                    invalid={Boolean(errors.title)}
                />
            </Field>
            <Field label="Message" htmlFor="announcement-message" error={errors.message} hint={`${values.message.length}/2000`} required>
                <Textarea
                    id="announcement-message"
                    value={values.message}
                    maxLength={2000}
                    disabled={confirming || busy}
                    onChange={(event) => setValues({ ...values, message: event.target.value })}
                    invalid={Boolean(errors.message)}
                    className="min-h-32"
                />
            </Field>
            {confirming ? (
                <div role="alertdialog" aria-label="Confirm announcement" className="rounded-xl border border-warning-border bg-warning-soft p-4">
                    <p className="text-sm text-warning">
                        Send <strong>“{values.title.trim()}”</strong> to <strong>{AUDIENCES[values.audience].toLowerCase()}</strong> via{" "}
                        <strong>{CHANNELS[values.channel].toLowerCase()}</strong>? This can&apos;t be undone.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                        <Button size="sm" variant="secondary" disabled={busy} onClick={send}>
                            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Send className="h-3.5 w-3.5" aria-hidden="true" />}
                            {busy ? "Sending…" : "Send now"}
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
                            Edit
                        </Button>
                    </div>
                </div>
            ) : (
                <Button type="submit">Review announcement</Button>
            )}
        </form>
    );
}
