import { FormSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import { Alert, ButtonLink } from "@/components/ui/primitives";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Authentication problem" };

const reasonCopy: Record<string, string> = {
    session_expired:
        "Your session expired or was ended on another device. Sign in again to continue.",
    unauthorized: "This account is not permitted to access that area.",
    provider_error:
        "The payment provider returned an error while returning you to Restful Retreat.",
    default: "We could not complete that sign-in or verification step.",
};

async function AuthErrorContent({
                                    searchParams,
                                }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const params = await searchParams;
    const reason = typeof params.reason === "string" ? params.reason : "default";
    return (
        <div>
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </span>
            <h1 className="mt-5 text-3xl">That did not complete</h1>
            <p className="mt-2 text-sm leading-relaxed text-charcoal/65">
                {reasonCopy[reason] ?? reasonCopy.default}
            </p>
            <div className="mt-6 space-y-4">
                <Alert tone="info" title="Nothing was charged">
                    No payment is taken from this screen. If you were paying for a stay, check
                    your bookings to see the verified payment state before trying again.
                </Alert>
                <div className="flex flex-wrap gap-3">
                    <ButtonLink href="/login" size="md">
                        Sign in again
                    </ButtonLink>
                    <ButtonLink href="/account/bookings" size="md" variant="outline">
                        Review my bookings
                    </ButtonLink>
                </div>
                <p className="text-xs text-charcoal/55">
                    Still stuck? Email{" "}
                    <a href={`mailto:${siteConfig.email}`} className="underline underline-offset-4">
                        {siteConfig.email}
                    </a>
                    .
                </p>
            </div>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function AuthErrorPage(props: Parameters<typeof AuthErrorContent>[0]) {
    return (
        <Suspense fallback={<FormSkeleton />}>
            <AuthErrorContent {...props} />
        </Suspense>
    );
}
