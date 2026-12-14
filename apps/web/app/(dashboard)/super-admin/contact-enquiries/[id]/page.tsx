import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Badge, DefinitionRow } from "@/components/ui/primitives";
import { ContactEnquiryStatusControl } from "@/components/dashboard/admin/contact-enquiry-actions";
import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { getSessionUser } from "@/lib/auth/guards";
import { serverData } from "@/lib/data";
import { formatDateTime, humanizeStatus, statusTone } from "@/lib/format";

export const metadata: Metadata = { title: "Contact enquiry" };
async function ContactEnquiryContent({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const actor = await getSessionUser();
    if (!actor) redirect(`/login?redirect=/admin/contact-enquiries/${encodeURIComponent(id)}`);
    const enquiry = await serverData.adminContactEnquiry(id);
    if (!enquiry) notFound();
    return <div className="min-w-0 space-y-5">
        <Link href="/super-admin/contact-enquiries" className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest/60 hover:text-forest"><ArrowLeft className="h-3.5 w-3.5" /> All contact enquiries</Link>
        <section className="min-w-0 rounded-2xl border border-sand bg-white p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-widest text-antique">Contact enquiry</p><h2 className="mt-2 break-words text-xl sm:text-2xl">{enquiry.subject}</h2><p className="mt-1 text-xs text-charcoal/55">Received {formatDateTime(enquiry.createdAt)}</p></div><Badge tone={enquiry.status === "RESOLVED" || enquiry.status === "CLOSED" ? "success" : enquiry.status === "IN_PROGRESS" ? "warning" : statusTone(enquiry.status)}>{humanizeStatus(enquiry.status)}</Badge></div>
            <dl className="mt-5 text-sm"><DefinitionRow label="Name" value={enquiry.name} /><DefinitionRow label="Email" value={<a className="break-all text-forest underline" href={`mailto:${enquiry.email}`}>{enquiry.email}</a>} /><DefinitionRow label="Enquiry ID" value={<span className="break-all font-mono text-xs">{enquiry.id}</span>} /><DefinitionRow label="Last updated" value={formatDateTime(enquiry.updatedAt)} /></dl>
            <div className="mt-6 border-t border-sand pt-5"><h3 className="text-sm font-semibold">Message</h3><p className="mt-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm leading-relaxed text-charcoal/80">{enquiry.message}</p></div>
            <div className="mt-6 border-t border-sand pt-5"><h3 className="text-sm font-semibold">Manage status</h3><div className="mt-3"><ContactEnquiryStatusControl id={enquiry.id} status={enquiry.status} /></div></div>
            <div className="mt-5"><a className="inline-flex rounded-full bg-forest px-4 py-2.5 text-xs font-semibold text-white" href={`mailto:${enquiry.email}?subject=${encodeURIComponent(`Re: ${enquiry.subject}`)}`}>Reply by email</a></div>
        </section>
    </div>;
}
export default function AdminContactEnquiryPage({ params }: { params: Promise<{ id: string }> }) {
    return <Suspense fallback={<DashboardContentSkeleton />}><ContactEnquiryContent params={params} /></Suspense>;
}
