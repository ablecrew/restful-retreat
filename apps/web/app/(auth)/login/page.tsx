import { FormSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/auth-forms";
import { getSessionUser, homeFor } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Sign in" };

async function LoginContent({
                                searchParams,
                            }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const user = await getSessionUser();
    const params = await searchParams;
    const redirectTo = typeof params.redirect === "string" ? params.redirect : undefined;
    if (user) {
        redirect(homeFor(user.role));
    }
    return (
        <div>
            <p className="eyebrow">Welcome back</p>
            <h1 className="mt-3 text-3xl sm:text-4xl">Sign in to your account</h1>
            <p className="mt-2 text-sm text-charcoal/60">
                Manage your reservations, payments and arrival details.
            </p>
            <div className="mt-7">
                <LoginForm redirectTo={redirectTo} justRegistered={params.registered === "1"} passwordChanged={params.passwordChanged === "1"} passwordReset={params.passwordReset === "1"} />
            </div>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function LoginPage(props: Parameters<typeof LoginContent>[0]) {
    return (
        <Suspense fallback={<FormSkeleton />}>
            <LoginContent {...props} />
        </Suspense>
    );
}
