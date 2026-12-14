import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, EmptyState, buttonClasses } from "@/components/ui/primitives";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { Pagination, pageFromParam } from "@/components/ui/pagination";
import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";
import { formatDateTime, humanizeStatus, statusTone } from "@/lib/format";

export const metadata: Metadata = { title: "Contact enquiries" };
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function ContactEnquiriesContent({ searchParams }: { searchParams: SearchParams }) {
    const actor = await getSessionUser();
    if (!actor) redirect("/login?redirect=/admin/contact-enquiries");
    const page = pageFromParam((await searchParams).page);
    const result = await load(serverData.adminContactEnquiries({ page }));
    return <div className="min-w-0 space-y-5">
        <div><p className="text-sm text-charcoal/60">Messages submitted through the public Contact Us form.</p></div>
        {!result.ok ? <EndpointUnavailable result={result} title="Contact enquiries" /> : result.data.items.length === 0 ?
            <EmptyState title="No contact enquiries yet" description="New customer messages will appear here when submitted." /> : <>
                <div className="max-w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-2xl border border-sand bg-white [scrollbar-width:thin]" role="region" aria-label="Contact enquiries table. Scroll horizontally to view all columns and actions." tabIndex={0}>
                    <table className="w-full min-w-[52rem] text-left text-sm">
                        <thead className="bg-ivory text-[0.65rem] uppercase tracking-[0.14em] text-charcoal/50"><tr>
                            <th className="px-4 py-3">Enquiry</th><th className="px-4 py-3">Sender</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Received</th><th className="sticky right-0 bg-ivory px-4 py-3"></th>
                        </tr></thead>
                        <tbody className="divide-y divide-sand/70">{result.data.items.map((item) => <tr key={item.id}>
                            <td className="px-4 py-3"><p className="max-w-[18rem] break-words font-medium text-forest">{item.subject || "(No subject)"}</p><p className="mt-0.5 max-w-md line-clamp-2 text-xs text-charcoal/55">{item.message}</p></td>
                            <td className="px-4 py-3"><p className="font-medium">{item.name}</p><a className="text-xs text-forest underline" href={`mailto:${item.email}`}>{item.email}</a></td>
                            <td className="px-4 py-3"><Badge tone={item.status === "RESOLVED" || item.status === "CLOSED" ? "success" : item.status === "IN_PROGRESS" ? "warning" : statusTone(item.status)}>{humanizeStatus(item.status)}</Badge></td>
                            <td className="px-4 py-3 text-xs text-charcoal/60">{formatDateTime(item.createdAt)}</td>
                            <td className="sticky right-0 bg-white px-4 py-3 text-right"><Link className={buttonClasses("ghost", "sm")} href={`/super-admin/contact-enquiries/${encodeURIComponent(item.id)}`}>View</Link></td>
                        </tr>)}</tbody>
                    </table>
                </div>
                <Pagination basePath="/super-admin/contact-enquiries" page={result.data.page} totalPages={result.data.totalPages} total={result.data.total} label="Contact enquiry pages" />
            </>}
    </div>;
}
export default function AdminContactEnquiriesPage(props: { searchParams: SearchParams }) {
    return <Suspense fallback={<DashboardContentSkeleton />}><ContactEnquiriesContent {...props} /></Suspense>;
}
