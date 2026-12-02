import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { getSessionUser } from "@/lib/auth/guards";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { load, serverData } from "@/lib/data";
import { formatCurrency, formatDateTime, paymentStatusMeta } from "@/lib/format";

export const metadata: Metadata = { title: "My payments" };

async function AccountPaymentsContent() {
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/account/payments");
    const paymentsResult = await load(serverData.myPayments());
    if (!paymentsResult.ok) {
        return <EndpointUnavailable result={paymentsResult} title="Payment history" audience="guest" />;
    }
    const payments = paymentsResult.data;
    return (
        <div>
            <h2 className="text-xl">Payment history</h2>
            <p className="mt-1 text-sm text-charcoal/60">
                Only server-verified statuses are displayed. A pending payment is not a confirmed stay.
            </p>
            {payments.length ? (
                <div className="mt-4 overflow-hidden rounded-2xl border border-sand bg-white">
                    <div className="max-w-full overflow-x-auto">
                        <table className="w-full min-w-[28rem] text-left text-sm">
                            <thead className="bg-ivory text-[0.65rem] uppercase tracking-[0.14em] text-charcoal/50">
                            <tr>
                                <th scope="col" className="px-4 py-3 font-semibold">Reference</th>
                                <th scope="col" className="hidden px-4 py-3 font-semibold sm:table-cell">Booking</th>
                                <th scope="col" className="hidden px-4 py-3 font-semibold md:table-cell">Provider</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Amount</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-sand/70">
                            {payments.map((payment) => (
                                <tr key={payment.id}>
                                    <td className="px-4 py-3">
                                        <p className="break-all font-mono text-xs text-forest">{payment.reference}</p>
                                        <p className="text-[0.65rem] text-charcoal/45">{formatDateTime(payment.createdAt)}</p>
                                    </td>
                                    <td className="hidden px-4 py-3 font-mono text-xs text-charcoal/60 sm:table-cell">{payment.bookingReference}</td>
                                    <td className="hidden px-4 py-3 text-xs text-charcoal/60 md:table-cell">{payment.provider.replace("_", " ")}</td>
                                    <td className="px-4 py-3 font-medium text-forest">{formatCurrency(payment.amount, payment.currency)}</td>
                                    <td className="px-4 py-3">
                                        <Badge tone={paymentStatusMeta(payment.status).tone}>{paymentStatusMeta(payment.status).label}</Badge>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                <div className="mt-4">
                    <EmptyState title="No payments yet" description="Payment records appear here once you start checkout for a reservation." />
                </div>
            )}
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function AccountPaymentsPage() {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <AccountPaymentsContent />
        </Suspense>
    );
}
