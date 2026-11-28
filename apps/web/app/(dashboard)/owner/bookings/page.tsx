import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CalendarCheck } from "lucide-react";
import { Alert, ButtonLink, EmptyState } from "@/components/ui/primitives";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { Pagination, pageFromParam } from "@/components/ui/pagination";
import { OwnerBookingFilters, OwnerBookingRow, bookingStatusOptions } from "@/components/dashboard/owner/owner-bookings";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";
import { formatDate, humanizeStatus, sanitizeIsoDate, todayIso } from "@/lib/format";

export const metadata: Metadata = { title: "Owner reservations" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** GET /api/v1/owner/bookings?status&from&to — reservations on the owner's properties. */
async function OwnerBookingsContent({ searchParams }: { searchParams: SearchParams }) {
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/owner/bookings");
    const params = await searchParams;
    const page = pageFromParam(params.page);
    const rawStatus = (first(params.status) ?? "").trim().toUpperCase();
    const status = /^[A-Z_]{2,40}$/.test(rawStatus) ? rawStatus : undefined;
    const from = sanitizeIsoDate(params.from);
    const to = sanitizeIsoDate(params.to);
    const invalidRange = Boolean(from && to && from > to);
    const today = todayIso();

    const [stats, bookings] = await Promise.all([
        load(serverData.ownerStats()),
        invalidRange ? Promise.resolve(null) : load(serverData.ownerBookings({ status, from, to, page })),
    ]);
    const counts = stats.ok ? stats.data.bookings.byStatus : [];
    const filtered = Boolean(status || from || to);
    const summary = [
        status ? humanizeStatus(status) : null,
        from && to ? `${formatDate(from)} – ${formatDate(to)}` : from ? `from ${formatDate(from)}` : to ? `until ${formatDate(to)}` : null,
    ].filter(Boolean).join(" · ");

    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-xl">Reservations</h2>
                <p className="mt-1 text-sm text-charcoal/60">Bookings made on your properties. Only your own properties are included.</p>
            </div>

            <OwnerBookingFilters status={status} from={from} to={to} statusOptions={bookingStatusOptions(counts, status)} counts={counts} today={today} />

            {invalidRange ? (
                <Alert tone="warning" title="Check the dates">“From” must be on or before “To”.</Alert>
            ) : !bookings ? null : !bookings.ok ? (
                bookings.status === 400 ? (
                    <Alert tone="warning" title="These filters weren't accepted">{bookings.message}</Alert>
                ) : (
                    <EndpointUnavailable result={bookings} title="Reservations" />
                )
            ) : bookings.data.items.length === 0 ? (
                <EmptyState
                    icon={<CalendarCheck className="h-5 w-5" />}
                    title={filtered ? "No reservations match these filters" : "No reservations yet"}
                    description={filtered ? `Nothing found for ${summary}. Try another status or date range.` : "When guests book your rooms or properties, their reservations appear here."}
                    action={filtered ? <ButtonLink href="/owner/bookings" variant="outline">Clear filters</ButtonLink> : <ButtonLink href="/owner/properties">Manage properties</ButtonLink>}
                />
            ) : (
                <>
                    {filtered ? <p className="text-xs text-charcoal/55">Showing {summary}</p> : null}
                    <ul className="space-y-2">
                        {bookings.data.items.map((booking) => <OwnerBookingRow key={booking.id} booking={booking} />)}
                    </ul>
                    <Pagination
                        basePath="/owner/bookings"
                        page={bookings.data.page}
                        totalPages={bookings.data.totalPages}
                        total={bookings.data.total}
                        params={{ status, from, to }}
                        label="Reservation pages"
                    />
                </>
            )}
        </div>
    );
}

export default function OwnerBookingsPage(props: { searchParams: SearchParams }) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <OwnerBookingsContent {...props} />
        </Suspense>
    );
}
