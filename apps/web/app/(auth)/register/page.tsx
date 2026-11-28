import { FormSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/auth-forms";
import { getSessionUser } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Create an account" };

async function RegisterContent() {
    const user = await getSessionUser();
    if (user) redirect("/account");
    return (
        <div>
            <p className="eyebrow">Guest account</p>
            <h1 className="mt-3 text-3xl sm:text-4xl">Create your account</h1>
            <p className="mt-2 text-sm text-charcoal/60">
                One account for reservations, payment records and stay notifications.
            </p>
            <div className="mt-7">
                <RegisterForm />
            </div>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function RegisterPage() {
    return (
        <Suspense fallback={<FormSkeleton />}>
            <RegisterContent />
        </Suspense>
    );
}
