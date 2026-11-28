"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/client";
import { authService } from "@/lib/api/services";
import { updateProfileSchema } from "@/lib/validation/schemas";
import { mapFieldErrors } from "@/components/dashboard/account/field-errors";
import type { PublicUser } from "@/types";

const FIELDS = ["firstName", "lastName", "phoneNumber"] as const;
const ALIASES = { phone: "phoneNumber" };

/** PUT /api/v1/auth/me — email, roles and verification status are preserved by the backend. */
export function ProfileForm({ user }: { user: PublicUser }) {
    const router = useRouter();
    const { showToast } = useToast();
    const initial = { firstName: user.firstName, lastName: user.lastName, phoneNumber: user.phone ?? "" };
    const [values, setValues] = useState(initial);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [extra, setExtra] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const changed = FIELDS.some((field) => values[field].trim() !== initial[field].trim());

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (saving) return;
        const parsed = updateProfileSchema.safeParse(values);
        if (!parsed.success) {
            const next: Record<string, string> = {};
            for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
            setErrors(next);
            return;
        }
        setErrors({});
        setFormError(null);
        setExtra([]);
        setSaving(true);
        try {
            await authService.updateProfile({
                firstName: parsed.data.firstName,
                lastName: parsed.data.lastName,
                phoneNumber: parsed.data.phoneNumber.trim() || null,
            });
            showToast({ tone: "success", title: "Profile updated" });
            router.refresh();
        } catch (error) {
            if (error instanceof ApiClientError) {
                const { mapped, unmatched } = mapFieldErrors(error.fieldErrors, ALIASES, FIELDS);
                setErrors(mapped);
                setExtra(unmatched);
                setFormError(error.status === 401 ? "Your session has ended. Sign in again to update your profile." : error.message);
            } else {
                setFormError("Your profile could not be saved.");
            }
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={submit} className="max-w-lg space-y-4" noValidate>
            {formError ? (
                <Alert tone="danger" title="Profile not saved">
                    {formError}
                    {extra.length ? <ul className="mt-1 list-disc pl-4">{extra.map((line) => <li key={line}>{line}</li>)}</ul> : null}
                </Alert>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First name" htmlFor="profile-first-name" error={errors.firstName} required>
                    <Input id="profile-first-name" value={values.firstName} maxLength={100} autoComplete="given-name"
                           onChange={(event) => setValues({ ...values, firstName: event.target.value })} invalid={Boolean(errors.firstName)} required />
                </Field>
                <Field label="Last name" htmlFor="profile-last-name" error={errors.lastName} required>
                    <Input id="profile-last-name" value={values.lastName} maxLength={100} autoComplete="family-name"
                           onChange={(event) => setValues({ ...values, lastName: event.target.value })} invalid={Boolean(errors.lastName)} required />
                </Field>
            </div>
            <Field label="Phone number (optional)" htmlFor="profile-phone" error={errors.phoneNumber}
                   hint="Used for arrival coordination and M-Pesa payments. Leave empty to remove it.">
                <Input id="profile-phone" type="tel" value={values.phoneNumber} maxLength={30} autoComplete="tel" placeholder="+254 700 000 000"
                       onChange={(event) => setValues({ ...values, phoneNumber: event.target.value })} invalid={Boolean(errors.phoneNumber)} />
            </Field>
            <Field label="Email address" htmlFor="profile-email" hint="Your email can't be changed here.">
                <Input id="profile-email" value={user.email} readOnly disabled />
            </Field>
            <div className="flex gap-2">
                <Button type="submit" disabled={saving || !changed}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                    {saving ? "Saving…" : "Save changes"}
                </Button>
                {changed && !saving ? (
                    <Button type="button" variant="ghost" onClick={() => { setValues(initial); setErrors({}); setFormError(null); }}>
                        Undo
                    </Button>
                ) : null}
            </div>
        </form>
    );
}
