"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { Alert, Button, Field, Input, buttonClasses } from "@/components/ui/primitives";
import { ApiClientError } from "@/lib/api/client";
import { authService } from "@/lib/api/services";
import { PASSWORD_MIN, emailOnlySchema, resetPasswordSchema } from "@/lib/validation/schemas";

/** Shown after forgot-password / resend — never reveals whether an account exists. */
const GENERIC_SENT = "If an account matches that email, we've sent a link to it. Check your inbox and spam folder.";
/** Client-side pause between repeat requests (the backend may rate-limit too). */
const RESEND_COOLDOWN_SECONDS = 60;

function useCooldown() {
    const [until, setUntil] = useState(0);
    const [now, setNow] = useState(0);
    useEffect(() => {
        if (!until) return;
        const timer = window.setInterval(() => {
            const current = Date.now();
            setNow(current);
            if (current >= until) window.clearInterval(timer);
        }, 1000);
        return () => window.clearInterval(timer);
    }, [until]);
    const remaining = until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
    return {
        remaining,
        start: () => {
            const current = Date.now();
            setNow(current);
            setUntil(current + RESEND_COOLDOWN_SECONDS * 1000);
        },
    };
}

/**
 * One email field → POST /auth/forgot-password or /auth/email/resend (both 202).
 * The confirmation is identical whether or not the account exists.
 */
function EmailLinkForm({
                           kind,
                           initialEmail = "",
                           submitLabel,
                           idPrefix,
                       }: {
    kind: "forgot" | "resend";
    initialEmail?: string;
    submitLabel: string;
    idPrefix: string;
}) {
    const [email, setEmail] = useState(initialEmail);
    const [error, setError] = useState<string | null>(null);
    const [sentMessage, setSentMessage] = useState<string | null>(null);
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const cooldown = useCooldown();

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (busy || cooldown.remaining > 0) return;
        const parsed = emailOnlySchema.safeParse({ email });
        if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? "Enter a valid email address");
            return;
        }
        setError(null);
        setBusy(true);
        try {
            const message =
                kind === "forgot"
                    ? await authService.forgotPassword(parsed.data.email)
                    : await authService.resendVerification(parsed.data.email);
            setSentMessage(message ?? GENERIC_SENT);
            setSentTo(parsed.data.email);
            cooldown.start();
        } catch (caught) {
            // 429/5xx/network are real failures; anything else is reported without revealing account state.
            setError(caught instanceof ApiClientError ? caught.message : "We couldn't send the email. Please try again.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={submit} className="space-y-4" noValidate>
            {sentMessage ? (
                <div role="status" className="flex gap-3 rounded-xl border border-success-border bg-success-soft px-4 py-3 text-sm text-success">
                    <MailCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                        <p>{sentMessage}</p>
                        <p className="mt-1 text-xs text-success/80">
                            {kind === "forgot" ? "The reset link expires after 30 minutes." : "Requesting a new link cancels any earlier verification links."}
                        </p>
                    </div>
                </div>
            ) : null}
            {error ? <Alert tone="danger" title="Something went wrong">{error}</Alert> : null}
            <Field label="Email address" htmlFor={`${idPrefix}-email`} error={undefined} required>
                <Input
                    id={`${idPrefix}-email`}
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    invalid={Boolean(error && !sentMessage)}
                    required
                />
            </Field>
            <Button type="submit" size="lg" className="w-full" disabled={busy || cooldown.remaining > 0}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {busy
                    ? "Sending…"
                    : cooldown.remaining > 0
                        ? `Send again in ${cooldown.remaining}s`
                        : sentTo
                            ? "Send another link"
                            : submitLabel}
            </Button>
        </form>
    );
}

export function ForgotPasswordForm() {
    return <EmailLinkForm kind="forgot" submitLabel="Email me a reset link" idPrefix="forgot" />;
}

export function ResendVerificationForm({ initialEmail }: { initialEmail?: string }) {
    return <EmailLinkForm kind="resend" initialEmail={initialEmail} submitLabel="Resend verification email" idPrefix="resend" />;
}

/**
 * /reset-password?token=… → POST /auth/reset-password { token, newPassword } (204).
 * The token is taken out of the address bar as soon as the page loads so it
 * isn't left in history or shared by accident. A 400 without field errors
 * means the link is invalid, expired or already used.
 */
export function ResetPasswordForm({ token: initialToken }: { token: string }) {
    const router = useRouter();
    const [token] = useState(initialToken);
    const [values, setValues] = useState({ newPassword: "", confirmPassword: "" });
    const [visible, setVisible] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [linkProblem, setLinkProblem] = useState<string | null>(token ? null : "This reset link is incomplete.");
    const [formError, setFormError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (token && window.location.search.includes("token=")) {
            window.history.replaceState(window.history.state, "", "/reset-password");
        }
    }, [token]);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (busy) return;
        const parsed = resetPasswordSchema.safeParse({ token, ...values });
        if (!parsed.success) {
            const next: Record<string, string> = {};
            for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
            if (next.token) setLinkProblem(next.token);
            setErrors(next);
            return;
        }
        setErrors({});
        setFormError(null);
        setBusy(true);
        try {
            await authService.resetPassword({ token: parsed.data.token, newPassword: parsed.data.newPassword });
            router.replace("/login?passwordReset=1");
            router.refresh();
        } catch (caught) {
            if (caught instanceof ApiClientError) {
                const fieldErrors = caught.fieldErrors;
                if (fieldErrors.newPassword || fieldErrors.password) {
                    setErrors({ newPassword: fieldErrors.newPassword ?? fieldErrors.password });
                } else if (caught.status === 400 || caught.status === 404 || caught.status === 410) {
                    setLinkProblem("This reset link is invalid, has expired or has already been used.");
                } else {
                    setFormError(caught.message);
                }
            } else {
                setFormError("Your password could not be reset. Please try again.");
            }
        } finally {
            setBusy(false);
        }
    };

    if (linkProblem) {
        return (
            <div className="space-y-4">
                <Alert tone="warning" title="We can't use this link">
                    {linkProblem} Reset links work once and expire after 30 minutes.
                </Alert>
                <Link href="/forgot-password" className={buttonClasses("primary", "md")}>
                    Request a new reset link
                </Link>
            </div>
        );
    }

    const type = visible ? "text" : "password";
    return (
        <form onSubmit={submit} className="space-y-4" noValidate>
            {formError ? <Alert tone="danger" title="Password not reset">{formError}</Alert> : null}
            <Field label="New password" htmlFor="reset-new-password" error={errors.newPassword} hint={`At least ${PASSWORD_MIN} characters. A short phrase works well.`} required>
                <Input
                    id="reset-new-password"
                    type={type}
                    autoComplete="new-password"
                    value={values.newPassword}
                    onChange={(event) => setValues({ ...values, newPassword: event.target.value })}
                    invalid={Boolean(errors.newPassword)}
                    required
                />
            </Field>
            <Field label="Confirm new password" htmlFor="reset-confirm-password" error={errors.confirmPassword} required>
                <Input
                    id="reset-confirm-password"
                    type={type}
                    autoComplete="new-password"
                    value={values.confirmPassword}
                    onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })}
                    invalid={Boolean(errors.confirmPassword)}
                    required
                />
            </Field>
            <button
                type="button"
                onClick={() => setVisible((value) => !value)}
                aria-pressed={visible}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-antique hover:text-forest"
            >
                {visible ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                {visible ? "Hide passwords" : "Show passwords"}
            </button>
            <p className="text-xs text-charcoal/55">Resetting your password signs you out on every device.</p>
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {busy ? "Saving…" : "Set new password"}
            </Button>
        </form>
    );
}
