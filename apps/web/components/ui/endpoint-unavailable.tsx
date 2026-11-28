import Link from "next/link";
import { Clock, Lock, PlugZap, ServerCrash } from "lucide-react";
import { RetryButton } from "@/components/ui/retry-button";
import { buttonClasses, cx } from "@/components/ui/primitives";
import { siteConfig } from "@/config/site";
import type { LoadFailure } from "@/lib/data";

/**
 * Honest state for a dashboard section whose data could not be loaded.
 * Never pretends the list is empty.
 *
 *  - missing (404/405/501): the backend does not provide this endpoint yet
 *  - 401: session ended        - 403: no access
 *  - 0 / 5xx / other: temporarily unavailable, with retry
 *
 * Staff (owner/admin) always see which endpoint is missing; guests see it
 * only in development.
 */
export function EndpointUnavailable({
                                        result,
                                        title,
                                        audience = "staff",
                                        compact = false,
                                    }: {
    result: LoadFailure;
    title?: string;
    audience?: "staff" | "guest";
    compact?: boolean;
}) {
    const showTechnical = audience === "staff" || process.env.NODE_ENV !== "production";
    const kind = result.missing
        ? "missing"
        : result.status === 401
            ? "session"
            : result.status === 403
                ? "forbidden"
                : "down";

    const copy = {
        missing: {
            icon: PlugZap,
            heading: title ? `${title}: not available yet` : "Not available yet",
            body:
                audience === "staff"
                    ? "The booking service does not provide this data yet, so this section can't be shown. It will appear automatically once the endpoint exists."
                    : `We can't show this here yet. If you need details about a reservation or payment, email ${siteConfig.email}.`,
        },
        session: {
            icon: Clock,
            heading: "Your session has ended",
            body: "Sign in again to continue.",
        },
        forbidden: {
            icon: Lock,
            heading: "You don't have access to this",
            body:
                result.message && !/permission to do that/i.test(result.message)
                    ? result.message
                    : "Your account doesn't have permission to view this section.",
        },
        down: {
            icon: ServerCrash,
            heading: title ? `${title}: temporarily unavailable` : "Temporarily unavailable",
            body: "The booking service didn't respond as expected. Please try again in a moment.",
        },
    }[kind];
    const Icon = copy.icon;

    return (
        <div
            role="status"
            className={cx(
                "rounded-2xl border border-dashed",
                kind === "missing" ? "border-warning-border bg-warning-soft/60" : "border-sand bg-white",
                compact ? "p-4" : "p-6",
            )}
        >
            <div className="flex gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-antique ring-1 ring-sand">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-forest">{copy.heading}</p>
                    <p className="mt-1 text-sm leading-relaxed text-charcoal/65">{copy.body}</p>
                    {showTechnical && result.endpoint ? (
                        <p className="mt-2 text-xs text-charcoal/55">
                            <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[0.7rem] text-forest ring-1 ring-sand">
                                {result.endpoint}
                            </code>{" "}
                            → HTTP {result.status || "network error"}
                        </p>
                    ) : null}
                    {kind === "session" ? (
                        <Link href="/login" className={buttonClasses("primary", "sm", "mt-3")}>
                            Sign in
                        </Link>
                    ) : kind === "down" ? (
                        <div className="mt-3">
                            <RetryButton />
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
