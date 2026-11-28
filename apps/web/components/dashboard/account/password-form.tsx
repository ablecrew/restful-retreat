"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";
import { ApiClientError } from "@/lib/api/client";
import { authService } from "@/lib/api/services";
import { PASSWORD_MIN, changePasswordSchema } from "@/lib/validation/schemas";
import { mapFieldErrors } from "@/components/dashboard/account/field-errors";

const FIELDS = ["currentPassword", "newPassword", "confirmPassword"] as const;
/** Likely DTO spellings → form fields (the DTO hasn't been shared yet). */
const ALIASES = {
    oldPassword: "currentPassword",
    existingPassword: "currentPassword",
    password: "newPassword",
    confirmNewPassword: "confirmPassword",
    newPasswordConfirmation: "confirmPassword",
    passwordConfirmation: "confirmPassword",
};

/**
 * POST /api/v1/auth/password. Success revokes every session, so the user is
 * sent to sign in again with a confirmation message.
 */
export function PasswordForm() {
    const router = useRouter();
    const [values, setValues] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
    const [visible, setVisible] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [extra, setExtra] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (saving) return;
        const parsed = changePasswordSchema.safeParse(values);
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
            await authService.changePassword(parsed.data);
            setValues({ currentPassword: "", newPassword: "", confirmPassword: "" });
            router.replace("/login?passwordChanged=1");
            router.refresh();
        } catch (error) {
            if (error instanceof ApiClientError) {
                const { mapped, unmatched } = mapFieldErrors(error.fieldErrors, ALIASES, FIELDS);
                const wrongCurrent = (error.status === 400 || error.status === 401 || error.status === 403) && /current|old|incorrect|wrong/i.test(error.message);
                setErrors(wrongCurrent && !mapped.currentPassword ? { ...mapped, currentPassword: error.message } : mapped);
                setExtra(unmatched);
                setFormError(
                    wrongCurrent ? null : error.status === 401 ? "Your session has ended. Sign in again to change your password." : error.message,
                );
            } else {
                setFormError("Your password could not be changed.");
            }
        } finally {
            setSaving(false);
        }
    };

    const type = visible ? "text" : "password";
    return (
        <form onSubmit={submit} className="max-w-lg space-y-4" noValidate>
            {formError || extra.length ? (
                <Alert tone="danger" title="Password not changed">
                    {formError}
                    {extra.length ? <ul className="mt-1 list-disc pl-4">{extra.map((line) => <li key={line}>{line}</li>)}</ul> : null}
                </Alert>
            ) : null}
            <Field label="Current password" htmlFor="current-password" error={errors.currentPassword} required>
                <Input id="current-password" type={type} autoComplete="current-password" value={values.currentPassword}
                       onChange={(event) => setValues({ ...values, currentPassword: event.target.value })} invalid={Boolean(errors.currentPassword)} required />
            </Field>
            <Field label="New password" htmlFor="new-password" error={errors.newPassword}
                   hint={`At least ${PASSWORD_MIN} characters. A short phrase works well.`} required>
                <Input id="new-password" type={type} autoComplete="new-password" value={values.newPassword}
                       onChange={(event) => setValues({ ...values, newPassword: event.target.value })} invalid={Boolean(errors.newPassword)} required />
            </Field>
            <Field label="Confirm new password" htmlFor="confirm-password" error={errors.confirmPassword} required>
                <Input id="confirm-password" type={type} autoComplete="new-password" value={values.confirmPassword}
                       onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })} invalid={Boolean(errors.confirmPassword)} required />
            </Field>
            <button type="button" onClick={() => setVisible((v) => !v)} aria-pressed={visible}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-antique hover:text-forest">
                {visible ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                {visible ? "Hide passwords" : "Show passwords"}
            </button>
            <Alert tone="info" title="You'll be signed out everywhere">
                Changing your password ends all your sessions, including this one. Sign in again with your new password.
            </Alert>
            <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {saving ? "Changing…" : "Change password"}
            </Button>
        </form>
    );
}
