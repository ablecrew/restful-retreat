import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StatCard } from "@/components/ui/primitives";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";

export const metadata: Metadata = { title: "Super admin overview" };
async function Overview() {
    const user = await getSessionUser(); if (!user) redirect("/login?redirect=/super-admin");
    const result = await load(serverData.adminStats());
    if (!result.ok) return <EndpointUnavailable result={result} title="Platform overview" />;
    const s = result.data;
    return <div className="min-w-0 space-y-8">
        <section><h2 className="mb-4 text-xl">Platform overview</h2><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Total users" value={String(s.users.total ?? "—")} meta="All registered accounts" accent/><StatCard label="Properties" value={String(s.properties.total ?? "—")} meta="Across the platform"/><StatCard label="Bookings" value={String(s.bookings.total ?? "—")} meta="All booking statuses"/><StatCard label="Payments" value={String(s.payments.total ?? "—")} meta="All payment statuses"/></div></section>
        <section className="grid gap-4 md:grid-cols-2"><Link href="/super-admin/users" className="rounded-2xl border border-sand bg-white p-5 transition hover:border-antique"><h3 className="text-lg">Privileged accounts</h3><p className="mt-2 text-sm text-charcoal/60">Manage administrator access and platform-level roles. Ordinary admins cannot access these controls.</p></Link><Link href="/super-admin/audit-logs" className="rounded-2xl border border-sand bg-white p-5 transition hover:border-antique"><h3 className="text-lg">Security audit trail</h3><p className="mt-2 text-sm text-charcoal/60">Review recorded administrative actions and the accounts that performed them.</p></Link></section>
    </div>;
}
export default function SuperAdminPage(){ return <Suspense fallback={<DashboardContentSkeleton/>}><Overview/></Suspense>; }
