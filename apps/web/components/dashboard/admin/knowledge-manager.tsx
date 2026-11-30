"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookOpen, Loader2, Plus, Trash2 } from "lucide-react";
import { Alert, Badge, Button, EmptyState, Field, Input, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/client";
import { adminService } from "@/lib/api/services";
import { formatDateTime } from "@/lib/format";
import { knowledgeEntrySchema } from "@/lib/validation/schemas";
import { mapFieldErrors } from "@/components/dashboard/account/field-errors";
import type { KnowledgeEntry } from "@/types";

const FIELDS = ["title", "content", "category"] as const;
const ALIASES = { question: "title", name: "title", answer: "content", body: "content", text: "content" };
const empty = { title: "", content: "", category: "" };

/** POST /api/v1/admin/assistant/knowledge — only approved, factual content belongs here. */
export function KnowledgeForm() {
    const router = useRouter();
    const { showToast } = useToast();
    const [values, setValues] = useState(empty);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [extra, setExtra] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (busy) return;
        const parsed = knowledgeEntrySchema.safeParse(values);
        if (!parsed.success) {
            const next: Record<string, string> = {};
            for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
            setErrors(next);
            return;
        }
        setErrors({});
        setFormError(null);
        setExtra([]);
        setBusy(true);
        try {
            const { category, ...rest } = parsed.data;
            await adminService.addKnowledge({ ...rest, ...(category ? { category } : {}) });
            showToast({ tone: "success", title: "Knowledge entry added", description: parsed.data.title });
            setValues(empty);
            router.refresh();
        } catch (caught) {
            if (caught instanceof ApiClientError) {
                const { mapped, unmatched } = mapFieldErrors(caught.fieldErrors, ALIASES, FIELDS);
                setErrors(mapped);
                setExtra(unmatched);
                setFormError(caught.message);
            } else {
                setFormError("The entry could not be added.");
            }
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-sand bg-white p-5" noValidate>
            <div>
                <h2 className="text-lg">Add an approved entry</h2>
                <p className="mt-1 text-xs text-charcoal/55">
                    The assistant answers from these entries. Add only confirmed facts: policies, directions, how booking and payment work.
                </p>
            </div>
            {formError ? (
                <Alert tone="danger" title="Not added">
                    {formError}
                    {extra.length ? <ul className="mt-1 list-disc pl-4">{extra.map((line) => <li key={line}>{line}</li>)}</ul> : null}
                </Alert>
            ) : null}
            <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
                <Field label="Title or question" htmlFor="kb-title" error={errors.title} required>
                    <Input id="kb-title" value={values.title} maxLength={200} placeholder="How do I book an entire property?"
                           onChange={(event) => setValues({ ...values, title: event.target.value })} invalid={Boolean(errors.title)} />
                </Field>
                <Field label="Category (optional)" htmlFor="kb-category" error={errors.category}>
                    <Input id="kb-category" value={values.category} maxLength={60} placeholder="Booking"
                           onChange={(event) => setValues({ ...values, category: event.target.value })} invalid={Boolean(errors.category)} />
                </Field>
            </div>
            <Field label="Approved answer" htmlFor="kb-content" error={errors.content} hint={`${values.content.length}/10000`} required>
                <Textarea id="kb-content" value={values.content} maxLength={10000} className="min-h-36"
                          onChange={(event) => setValues({ ...values, content: event.target.value })} invalid={Boolean(errors.content)} />
            </Field>
            <Button type="submit" disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                {busy ? "Adding…" : "Add entry"}
            </Button>
        </form>
    );
}

/** List with delete — DELETE /api/v1/admin/assistant/knowledge/{id}. */
export function KnowledgeList({ entries }: { entries: KnowledgeEntry[] }) {
    const router = useRouter();
    const { showToast } = useToast();
    const [confirming, setConfirming] = useState<string | null>(null);
    const [busy, setBusy] = useState<string | null>(null);

    if (entries.length === 0) {
        return (
            <EmptyState
                title="No knowledge entries yet"
                description="Add approved answers above so the assistant can give accurate, consistent replies."
                icon={<BookOpen className="h-5 w-5" />}
            />
        );
    }

    const remove = async (entry: KnowledgeEntry) => {
        setBusy(entry.id);
        try {
            await adminService.deleteKnowledge(entry.id);
            showToast({ tone: "success", title: "Entry deleted", description: entry.title });
            setConfirming(null);
            router.refresh();
        } catch (caught) {
            showToast({ tone: "error", title: "Not deleted", description: caught instanceof ApiClientError ? caught.message : "Try again." });
        } finally {
            setBusy(null);
        }
    };

    return (
        <ul className="space-y-2">
            {entries.map((entry) => (
                <li key={entry.id || entry.title} className="rounded-2xl border border-sand bg-white">
                    <details className="group">
                        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3">
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="break-words text-sm font-semibold text-forest">{entry.title || "Untitled entry"}</span>
                    {entry.category ? <Badge tone="accent">{entry.category}</Badge> : null}
                </span>
                <span className="mt-0.5 block text-[0.68rem] text-charcoal/45">
                  {[entry.createdAt ? formatDateTime(entry.createdAt) : null, entry.createdBy].filter(Boolean).join(" · ")}
                </span>
              </span>
                            <span className="text-xs font-semibold text-antique group-open:hidden">Show</span>
                            <span className="hidden text-xs font-semibold text-antique group-open:inline">Hide</span>
                        </summary>
                        <div className="border-t border-sand/70 px-4 py-3">
                            <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm leading-relaxed text-charcoal/75">{entry.content}</p>
                            <div className="mt-3">
                                {confirming === entry.id ? (
                                    <span className="inline-flex flex-wrap items-center gap-2">
                    <span className="text-xs text-danger">Delete this entry? The assistant will stop using it.</span>
                    <Button size="sm" variant="danger" disabled={busy !== null} onClick={() => remove(entry)}>
                      {busy === entry.id ? "Deleting…" : "Delete"}
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => setConfirming(null)}>Cancel</Button>
                  </span>
                                ) : (
                                    <Button size="sm" variant="outline" onClick={() => setConfirming(entry.id)}>
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
                                    </Button>
                                )}
                            </div>
                        </div>
                    </details>
                </li>
            ))}
        </ul>
    );
}
