import { FormSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { VerifyEmailPanel } from "@/components/auth/verify-email-panel";

export const metadata: Metadata = {
    title: "Verify your email",
    // The verification token is in the URL: never send it to other sites as a referrer.
    referrer: "no-referrer",
    robots: { index: false, follow: false },
};

async function VerifyEmailContent({
                                      searchParams,
                                  }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const params = await searchParams;
    const token = typeof params.token === "string" ? params.token : "";

    return (
        <div>
            <p className="eyebrow">Email verification</p>
            <h1 className="mt-3 text-3xl sm:text-4xl">Confirm your email address</h1>
            <div className="mt-6">
                <VerifyEmailPanel token={token} />
            </div>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function VerifyEmailPage(props: Parameters<typeof VerifyEmailContent>[0]) {
    return (
        <Suspense fallback={<FormSkeleton />}>
            <VerifyEmailContent {...props} />
        </Suspense>
    );
}
