import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { StatCard } from "@/components/ui/primitives";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { StatusBreakdown } from "@/components/dashboard/admin/status-breakdown";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";
import { formatCurrency } from "@/lib/format";

export const metadata: Metadata = { title: "Admin overview" };

const fmt = (value: number | null) => (value === null ? "—" : value.toLocaleString("en-KE"));

/** GET /api/v1/admin/stats — users, statuses and successful revenue by currency. */
async function AdminOverviewContent() {
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/admin");
    const result = await load(serverData.adminStats());
    if (!result.ok) return <EndpointUnavailable result={result} title="Platform statistics" />;
    const { users, properties, bookings, payments, revenue } = result.data;

    return (
        <div className="min-w-0 space-y-8">
            <section aria-labelledby="users-heading">
                <div className="mb-3 flex items-center justify-between">
                    <h2 id="users-heading" className="text-xl">Users</h2>
                    <SectionLink href="/admin/users">Manage users</SectionLink>
                </div>
                <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <StatCard label="Total users" value={fmt(users.total)} meta={users.active !== null ? `${fmt(users.active)} active` : "Active count not reported"} accent />
                    <StatCard label="Verified" value={fmt(users.verified)} meta={users.unverified !== null ? `${fmt(users.unverified)} unverified` : "Email verification"} />
                    <StatCard label="Owners · Admins" value={`${fmt(users.owners)} · ${fmt(users.admins)}`} meta="Role holders" />
                </div>
            </section>

            <section aria-labelledby="revenue-heading">
                <div className="mb-3 flex items-center justify-between">
                    <h2 id="revenue-heading" className="text-xl">Successful revenue</h2>
                    <SectionLink href="/admin/payments">View payments</SectionLink>
                </div>
                {revenue.length ? (
                    <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {revenue.map((entry) => (
                            <StatCard key={entry.currency} label={entry.currency} value={formatCurrency(entry.amount, entry.currency)} meta="Verified successful payments" />
                        ))}
                    </div>
                ) : (
                    <p className="rounded-xl border border-dashed border-sand bg-white px-4 py-5 text-sm text-charcoal/60">
                        No successful revenue has been reported yet.
                    </p>
                )}
            </section>

            <section aria-labelledby="status-heading">
                <div className="mb-3 flex items-center justify-between">
                    <h2 id="status-heading" className="text-xl">By status</h2>
                    <SectionLink href="/admin/properties">Manage properties</SectionLink>
                </div>
                <div className="grid min-w-0 gap-4 lg:grid-cols-3">
                    <StatusBreakdown title="Properties" total={properties.total} items={properties.byStatus} />
                    <StatusBreakdown title="Bookings" total={bookings.total} items={bookings.byStatus} />
                    <StatusBreakdown title="Payments" total={payments.total} items={payments.byStatus} />
                </div>
            </section>
        </div>
    );
}

function SectionLink({ href, children }: { href: string; children: React.ReactNode }) {
    return (
        <Link href={href} className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.12em] text-antique hover:text-forest">
            {children}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
    );
}

export default function AdminOverviewPage() {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <AdminOverviewContent />
        </Suspense>
    );
}
