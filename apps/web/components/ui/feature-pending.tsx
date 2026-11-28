import Link from "next/link";
import { Hourglass } from "lucide-react";
import { Badge, buttonClasses } from "@/components/ui/primitives";
import { siteConfig } from "@/config/site";

/**
 * Clearly identified placeholder for a feature the Spring Boot backend does
 * not provide yet. It sends no request, so nothing is simulated and nothing
 * can fail. Staff see which backend capability is needed; guests see a
 * contact route instead.
 */
export function FeaturePending({
                                   title,
                                   description,
                                   needs = [],
                                   audience = "staff",
                                   action,
                               }: {
    title: string;
    description: string;
    /** Backend endpoints/capabilities required, shown to staff and in development. */
    needs?: string[];
    audience?: "staff" | "guest";
    action?: { href: string; label: string };
}) {
    const showNeeds = needs.length > 0 && (audience === "staff" || process.env.NODE_ENV !== "production");
    return (
        <section className="rounded-2xl border border-dashed border-sand bg-white p-6" aria-label={`${title} — coming soon`}>
            <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-champagne text-antique">
          <Hourglass className="h-4 w-4" aria-hidden="true" />
        </span>
                <h2 className="text-xl">{title}</h2>
                <Badge tone="accent">Coming soon</Badge>
            </div>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-charcoal/65">{description}</p>
            {audience === "guest" ? (
                <p className="mt-2 text-sm text-charcoal/65">
                    Need help in the meantime? Email{" "}
                    <a href={`mailto:${siteConfig.email}`} className="font-semibold text-antique underline">
                        {siteConfig.email}
                    </a>
                    .
                </p>
            ) : null}
            {showNeeds ? (
                <div className="mt-4 rounded-xl bg-ivory px-4 py-3">
                    <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-antique">
                        Backend work required
                    </p>
                    <ul className="mt-2 space-y-1">
                        {needs.map((need) => (
                            <li key={need}>
                                <code className="font-mono text-xs text-forest">{need}</code>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
            {action ? (
                <Link href={action.href} className={buttonClasses("outline", "sm", "mt-4")}>
                    {action.label}
                </Link>
            ) : null}
        </section>
    );
}
