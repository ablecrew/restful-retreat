"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, MailWarning } from "lucide-react";
import { Alert, buttonClasses } from "@/components/ui/primitives";
import { ApiClientError } from "@/lib/api/client";
import { authService } from "@/lib/api/services";
import { ResendVerificationForm } from "@/components/auth/recovery-forms";
import { siteConfig } from "@/config/site";

type State =
    | { kind: "missing" }
    | { kind: "verifying" }
    | { kind: "verified" }
    | { kind: "failed"; message: string; expired: boolean };

/**
 * Calls POST /api/v1/auth/email/verify once with the token from the link.
 * Guarded by a ref so React Strict Mode's double effect never sends the
 * single-use token twice.
 */
export function VerifyEmailPanel({ token }: { token: string }) {
    const [state, setState] = useState<State>(token ? { kind: "verifying" } : { kind: "missing" });
    const sentFor = useRef<string | null>(null);

    useEffect(() => {
        if (!token || sentFor.current === token) return;
        sentFor.current = token;
        if (window.location.search.includes("token=")) {
            window.history.replaceState(window.history.state, "", "/verify-email");
        }
        authService
            .verifyEmail(token)
            .then(() => setState({ kind: "verified" }))
            .catch((error: unknown) => {
                const status = error instanceof ApiClientError ? error.status : 0;
                setState({
                    kind: "failed",
                    expired: status === 400 || status === 404 || status === 410,
                    message:
                        error instanceof ApiClientError && status !== 0
                            ? error.message
                            : "We could not reach the booking service. Please try the link again shortly.",
                });
            });
    }, [token]);

    if (state.kind === "verifying") {
        return (
            <p role="status" className="flex items-center gap-2 text-sm text-charcoal/70">
                <Loader2 className="h-4 w-4 animate-spin text-antique" aria-hidden="true" />
                Confirming your email address…
            </p>
        );
    }

    if (state.kind === "verified") {
        return (
            <div role="status" className="rounded-xl border border-success-border bg-success-soft p-6 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-success" aria-hidden="true" />
                <p className="mt-3 font-semibold text-success">Your email address is confirmed</p>
                <p className="mt-1 text-sm text-success/85">You can now sign in and manage your stays.</p>
                <Link href="/login" className={buttonClasses("primary", "md", "mt-5")}>
                    Continue to sign in
                </Link>
            </div>
        );
    }

    if (state.kind === "failed") {
        return (
            <div className="space-y-4">
                <Alert tone="danger" title={state.expired ? "This link is invalid or has expired" : "Verification did not complete"}>
                    {state.message}
                </Alert>
                <p className="text-sm leading-relaxed text-charcoal/65">
                    Verification links work once, and requesting a new one cancels older links. If you&apos;ve already
                    confirmed your email, simply sign in. Otherwise, get a new link below.
                </p>
                <ResendVerificationForm />
                <p className="text-xs text-charcoal/55">
                    Still stuck? Email{" "}
                    <a href={`mailto:${siteConfig.email}`} className="font-semibold text-antique underline">{siteConfig.email}</a>.
                </p>
                <Link href="/login" className={buttonClasses("outline", "md")}>
                    Go to sign in
                </Link>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex gap-3 rounded-xl border border-sand bg-white p-4 text-sm text-charcoal/70">
                <MailWarning className="mt-0.5 h-5 w-5 shrink-0 text-antique" aria-hidden="true" />
                <p>
                    Open the verification link from your email to confirm your address. The link brings you
                    back to this page automatically.
                </p>
            </div>
            <div>
                <h2 className="text-lg">Didn&apos;t get the email?</h2>
                <p className="mt-1 text-sm text-charcoal/60">Enter the email you registered with and we&apos;ll send a new link.</p>
                <div className="mt-3">
                    <ResendVerificationForm />
                </div>
            </div>
            <Link href="/login" className={buttonClasses("outline", "md")}>
                Go to sign in
            </Link>
        </div>
    );
}
