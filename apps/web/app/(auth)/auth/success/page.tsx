import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { ButtonLink } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Authenticated" };

export default function AuthSuccessPage() {
    return (
        <div className="text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success">
        <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
      </span>
            <h1 className="mt-5 text-3xl">You are signed in</h1>
            <p className="mt-2 text-sm leading-relaxed text-charcoal/65">
                Your session is active. Continue to your account to view reservations and
                payment records.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
                <ButtonLink href="/account" size="md">
                    My account
                </ButtonLink>
                <ButtonLink href="/apartments" size="md" variant="outline">
                    Browse apartments
                </ButtonLink>
            </div>
        </div>
    );
}
