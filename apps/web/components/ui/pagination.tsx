import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cx } from "@/components/ui/primitives";

/**
 * Server-rendered pagination (links, no JS). `page` is 1-based; the data
 * layer converts it to Spring's 0-based page index.
 */
export function Pagination({
                               basePath,
                               page,
                               totalPages,
                               total,
                               params = {},
                               label = "Pagination",
                           }: {
    basePath: string;
    page: number;
    totalPages: number;
    total: number;
    params?: Record<string, string | undefined>;
    label?: string;
}) {
    if (totalPages <= 1) {
        return <p className="mt-4 text-xs text-charcoal/50">{total} {total === 1 ? "result" : "results"}</p>;
    }
    const href = (target: number) => {
        const query = new URLSearchParams();
        for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
        if (target > 1) query.set("page", String(target));
        const qs = query.toString();
        return qs ? `${basePath}?${qs}` : basePath;
    };
    const windowed = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
        (n) => n === 1 || n === totalPages || Math.abs(n - page) <= 1,
    );
    const item = "inline-flex h-9 min-w-9 items-center justify-center rounded-full border px-3 text-sm font-semibold transition";
    return (
        <nav aria-label={label} className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-charcoal/55">
                Page {page} of {totalPages} · {total} {total === 1 ? "result" : "results"}
            </p>
            <div className="flex items-center gap-1.5">
                {page > 1 ? (
                    <Link href={href(page - 1)} className={cx(item, "border-sand bg-white text-forest hover:border-forest/40")} aria-label="Previous page">
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                ) : null}
                {windowed.map((n, index) => (
                    <span key={n} className="flex items-center gap-1.5">
            {index > 0 && n - windowed[index - 1] > 1 ? <span className="px-1 text-charcoal/40">…</span> : null}
                        <Link
                            href={href(n)}
                            aria-current={n === page ? "page" : undefined}
                            className={cx(item, n === page ? "border-forest bg-forest text-champagne" : "border-sand bg-white text-forest hover:border-forest/40")}
                        >
              {n}
            </Link>
          </span>
                ))}
                {page < totalPages ? (
                    <Link href={href(page + 1)} className={cx(item, "border-sand bg-white text-forest hover:border-forest/40")} aria-label="Next page">
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                ) : null}
            </div>
        </nav>
    );
}

/** "?page=3" → 3; anything invalid → 1. */
export function pageFromParam(value: string | string[] | undefined): number {
    const raw = Array.isArray(value) ? value[0] : value;
    const page = Number(raw);
    return Number.isInteger(page) && page > 0 ? page : 1;
}
