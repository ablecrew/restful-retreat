import { humanizeStatus, statusTone } from "@/lib/format";
import { cx } from "@/components/ui/primitives";
import type { StatusCount } from "@/types";

const BAR: Record<string, string> = {
    success: "bg-success",
    danger: "bg-danger",
    warning: "bg-honey",
    neutral: "bg-forest/40",
};

/** Totals by status as labelled bars. Missing data is said, not drawn as zeros. */
export function StatusBreakdown({ title, total, items }: { title: string; total: number | null; items: StatusCount[] }) {
    const sum = items.reduce((acc, item) => acc + item.count, 0);
    return (
        <section className="rounded-2xl border border-sand bg-white p-5" aria-label={title}>
            <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-3">
                <h3 className="text-lg">{title}</h3>
                <span className="font-serif text-2xl text-forest">{total ?? "—"}</span>
            </div>
            {items.length ? (
                <ul className="mt-4 space-y-2.5">
                    {items.map((item) => {
                        const share = sum > 0 ? Math.round((item.count / sum) * 100) : 0;
                        return (
                            <li key={item.status}>
                                <div className="flex min-w-0 flex-wrap justify-between gap-1 text-xs">
                                    <span className="font-medium text-forest">{humanizeStatus(item.status)}</span>
                                    <span className="text-charcoal/60">
                    {item.count} <span className="text-charcoal/40">· {share}%</span>
                  </span>
                                </div>
                                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sand/60" aria-hidden="true">
                                    <div className={cx("h-full rounded-full", BAR[statusTone(item.status)] ?? BAR.neutral)} style={{ width: `${share}%` }} />
                                </div>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <p className="mt-3 text-xs text-charcoal/55">No breakdown by status was reported.</p>
            )}
        </section>
    );
}
