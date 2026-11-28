import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Bell } from "lucide-react";
import { EmptyState } from "@/components/ui/primitives";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { Pagination, pageFromParam } from "@/components/ui/pagination";
import { NotificationList } from "@/components/dashboard/account/notification-list";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";

export const metadata: Metadata = { title: "Notifications" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** GET /api/v1/notifications?page&size (newest first). */
async function NotificationsContent({ searchParams }: { searchParams: SearchParams }) {
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/account/notifications");
    const page = pageFromParam((await searchParams).page);
    const result = await load(serverData.notifications({ page }));

    return (
        <div className="space-y-4">
            <div>
                <h2 className="text-xl">Notifications</h2>
                <p className="mt-1 text-sm text-charcoal/60">
                    Announcements and account notices. Booking and payment updates are still sent by email for now.
                </p>
            </div>
            {!result.ok ? (
                <EndpointUnavailable result={result} title="Notifications" audience="guest" />
            ) : result.data.items.length === 0 ? (
                <EmptyState title="No notifications" description="We'll let you know here when there's something new." icon={<Bell className="h-5 w-5" />} />
            ) : (
                <>
                    {/* key resets optimistic state when the page changes */}
                    <NotificationList key={`page-${result.data.page}`} initial={result.data.items} />
                    <Pagination basePath="/account/notifications" page={result.data.page} totalPages={result.data.totalPages} total={result.data.total} label="Notification pages" />
                </>
            )}
        </div>
    );
}

export default function AccountNotificationsPage(props: { searchParams: SearchParams }) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <NotificationsContent {...props} />
        </Suspense>
    );
}
