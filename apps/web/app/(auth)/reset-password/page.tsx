import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/recovery-forms";
import { FormSkeleton } from "@/components/ui/skeletons";

export const metadata: Metadata = {
    title: "Choose a new password",
    // The reset token is in the URL: never send it to other sites as a referrer.
    referrer: "no-referrer",
    robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** /reset-password?token=… (link from the reset email) → POST /api/v1/auth/reset-password. */
async function ResetPasswordContent({ searchParams }: { searchParams: SearchParams }) {
    const params = await searchParams;
    const raw = Array.isArray(params.token) ? params.token[0] : params.token;
    const token = typeof raw === "string" ? raw.trim().slice(0, 512) : "";
    return (
        <div>
            <p className="eyebrow">Account recovery</p>
            <h1 className="mt-3 text-3xl sm:text-4xl">Choose a new password</h1>
            <div className="mt-6">
                <ResetPasswordForm token={token} />
            </div>
            <p className="mt-6 text-center text-xs text-charcoal/60">
                <Link href="/login" className="font-semibold text-antique hover:text-forest">Back to sign in</Link>
            </p>
        </div>
    );
}

export default function ResetPasswordPage(props: { searchParams: SearchParams }) {
    return (
        <Suspense fallback={<FormSkeleton />}>
            <ResetPasswordContent {...props} />
        </Suspense>
    );
}
