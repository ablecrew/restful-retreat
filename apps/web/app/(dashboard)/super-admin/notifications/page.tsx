import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { Pagination, pageFromParam } from "@/components/ui/pagination";
import { AnnouncementForm } from "@/components/dashboard/admin/announcement-form";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";
import { formatDateTime, humanizeStatus, statusTone } from "@/lib/format";

export const metadata: Metadata = { title: "Admin notifications" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** POST /api/v1/admin/notifications (announcements) · GET …?page&size (delivery history). */
async function AdminNotificationsContent({ searchParams }: { searchParams: SearchParams }) {
    const actor = await getSessionUser();
    if (!actor) redirect("/login?redirect=/admin/notifications");
    const page = pageFromParam((await searchParams).page);
    const result = await load(serverData.adminNotifications({ page }));

    return (
        <div className="min-w-0 space-y-6">
            <AnnouncementForm />
            <section aria-labelledby="history-heading">
                <h2 id="history-heading" className="text-xl">Delivery history</h2>
                <div className="mt-3">
                    {!result.ok ? (
                        <EndpointUnavailable result={result} title="Delivery history" compact />
                    ) : result.data.items.length === 0 ? (
                        <EmptyState title="Nothing sent yet" description="Announcements and booking/payment notifications will be listed here once delivered." />
                    ) : (
                        <>
                            <div className="max-w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-2xl border border-sand bg-white [scrollbar-width:thin]" role="region" aria-label="Notification delivery history. Scroll horizontally to view all columns." tabIndex={0}>
                                <table className="w-full min-w-[56rem] text-left text-sm">
                                    <thead className="bg-ivory text-[0.65rem] uppercase tracking-[0.14em] text-charcoal/50">
                                    <tr>
                                        <th scope="col" className="px-4 py-3">Notification</th>
                                        <th scope="col" className="px-4 py-3">Audience · Recipient</th>
                                        <th scope="col" className="px-4 py-3">Channel</th>
                                        <th scope="col" className="px-4 py-3">Status</th>
                                        <th scope="col" className="px-4 py-3">Sent</th>
                                    </tr>
                                    </thead>
                                    <tbody className="divide-y divide-sand/70">
                                    {result.data.items.map((notification) => (
                                        <tr key={notification.id || `${notification.title}-${notification.createdAt}`} className="align-top">
                                            <td className="max-w-md break-words [overflow-wrap:anywhere] px-4 py-3">
                                                <p className="break-words font-medium text-forest">{notification.title || "—"}</p>
                                                <p className="mt-0.5 line-clamp-2 break-words [overflow-wrap:anywhere] text-xs text-charcoal/60">{notification.message}</p>
                                                {notification.failureReason ? <p className="mt-1 break-words [overflow-wrap:anywhere] text-xs text-danger">{notification.failureReason}</p> : null}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-charcoal/70">
                                                {notification.audience ? humanizeStatus(notification.audience) : null}
                                                {notification.recipient ? <span className="block text-charcoal/55">{notification.recipient}</span> : null}
                                                {notification.recipientCount !== null ? <span className="block text-charcoal/45">{notification.recipientCount} recipient(s)</span> : null}
                                                {!notification.audience && !notification.recipient && notification.recipientCount === null ? "—" : null}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-charcoal/70">{notification.channel ? humanizeStatus(notification.channel) : "—"}</td>
                                            <td className="px-4 py-3">
                                                {notification.status ? <Badge tone={statusTone(notification.status)}>{humanizeStatus(notification.status)}</Badge> : <span className="text-xs text-charcoal/40">—</span>}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-charcoal/60">{formatDateTime(notification.sentAt ?? notification.createdAt)}</td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                            </div>
                            <Pagination basePath="/super-admin/notifications" page={result.data.page} totalPages={result.data.totalPages} total={result.data.total} label="Notification history pages" />
                        </>
                    )}
                </div>
            </section>
        </div>
    );
}

export default function AdminNotificationsPage(props: { searchParams: SearchParams }) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <AdminNotificationsContent {...props} />
        </Suspense>
    );
}
