import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { Pagination, pageFromParam } from "@/components/ui/pagination";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";
import { formatCurrency, formatDateTime, humanizeStatus, statusTone } from "@/lib/format";

export const metadata: Metadata = { title: "Admin payments" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** GET /api/v1/admin/payments?page&size — read-only by design (no status changes here). */
async function AdminPaymentsContent({ searchParams }: { searchParams: SearchParams }) {
    const actor = await getSessionUser();
    if (!actor) redirect("/login?redirect=/admin/payments");
    const page = pageFromParam((await searchParams).page);
    const result = await load(serverData.adminPayments({ page }));
    if (!result.ok) return <EndpointUnavailable result={result} title="Payment transactions" />;
    const { items, totalPages, total } = result.data;

    return (
        <div className="min-w-0 space-y-4">
            <p className="text-sm text-charcoal/60">
                Read-only. Payment status is set by the providers and the backend&apos;s verification and reconciliation; it can&apos;t be changed here.
            </p>
            {items.length === 0 ? (
                <EmptyState title="No payment transactions yet" description="Payments started by guests will appear here." />
            ) : (
                <div className="max-w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-2xl border border-sand bg-white [scrollbar-width:thin]" role="region" aria-label="Payment transactions table. Scroll horizontally to view all columns." tabIndex={0}>
                    <table className="w-full min-w-[60rem] text-left text-sm">
                        <thead className="bg-ivory text-[0.65rem] uppercase tracking-[0.14em] text-charcoal/50">
                        <tr>
                            <th scope="col" className="px-4 py-3">Payment reference</th>
                            <th scope="col" className="px-4 py-3">Booking reference</th>
                            <th scope="col" className="px-4 py-3">Provider · Method</th>
                            <th scope="col" className="px-4 py-3 text-right">Amount</th>
                            <th scope="col" className="px-4 py-3">Status</th>
                            <th scope="col" className="px-4 py-3">Failure reason</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-sand/70">
                        {items.map((payment) => (
                            <tr key={payment.id || payment.reference} className="align-top">
                                <td className="px-4 py-3">
                                    <p className="font-mono text-xs text-forest">{payment.reference || "—"}</p>
                                    {payment.createdAt ? <p className="text-[0.65rem] text-charcoal/45">{formatDateTime(payment.createdAt)}</p> : null}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-charcoal/70">{payment.bookingReference || payment.bookingId || "—"}</td>
                                <td className="px-4 py-3 text-xs text-charcoal/70">
                                    {humanizeStatus(payment.provider)}
                                    {payment.method ? <span className="text-charcoal/45"> · {humanizeStatus(payment.method)}</span> : null}
                                </td>
                                <td className="px-4 py-3 text-right font-medium text-forest">{formatCurrency(payment.amount, payment.currency)}</td>
                                <td className="px-4 py-3"><Badge tone={statusTone(payment.status)}>{humanizeStatus(payment.status)}</Badge></td>
                                <td className="px-4 py-3 text-xs text-danger">{payment.failureReason ?? <span className="text-charcoal/40">—</span>}</td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                </div>
            )}
            <Pagination basePath="/admin/payments" page={result.data.page} totalPages={totalPages} total={total} label="Payments pages" />
        </div>
    );
}

export default function AdminPaymentsPage(props: { searchParams: SearchParams }) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <AdminPaymentsContent {...props} />
        </Suspense>
    );
}
