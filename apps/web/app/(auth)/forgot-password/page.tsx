import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/recovery-forms";

export const metadata: Metadata = { title: "Reset your password" };

/** POST /api/v1/auth/forgot-password — same confirmation whether or not the account exists. */
export default function ForgotPasswordPage() {
    return (
        <div>
            <p className="eyebrow">Account recovery</p>
            <h1 className="mt-3 text-3xl sm:text-4xl">Forgot your password?</h1>
            <p className="mt-2 text-sm text-charcoal/60">
                Enter the email you use to sign in and we&apos;ll send you a link to choose a new password.
            </p>
            <div className="mt-6">
                <ForgotPasswordForm />
            </div>
            <p className="mt-6 text-center text-xs text-charcoal/60">
                Remembered it?{" "}
                <Link href="/login" className="font-semibold text-antique hover:text-forest">Back to sign in</Link>
            </p>
        </div>
    );
}
