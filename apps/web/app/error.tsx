"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/primitives";

export default function GlobalError({
                                        error,
                                        reset,
                                    }: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error("[ui] unexpected error", error.digest ?? error.name, error.message);
    }, [error]);

    return (
        <main id="main-content" className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 py-16 text-center">
            <p className="eyebrow">Something went wrong</p>
            <h1 className="mt-3 max-w-xl text-3xl sm:text-4xl">We could not load this part of the retreat</h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-charcoal/65">
                The request failed unexpectedly. You can try again, or return to the collection.
                No payment or reservation is created from an error screen.
            </p>
            {process.env.NODE_ENV !== "production" ? (
                <pre className="mt-5 max-w-2xl overflow-x-auto whitespace-pre-wrap rounded-xl border border-danger-border bg-danger-soft px-4 py-3 text-left text-xs text-danger">
          {error.name}: {error.message}
                    {error.digest ? `\n(digest ${error.digest} — full stack trace in the terminal running next dev)` : ""}
        </pre>
            ) : null}
            <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Button onClick={reset}>Try again</Button>
                <ButtonLink href="/apartments" variant="outline">Browse apartments</ButtonLink>
            </div>
        </main>
    );
}
