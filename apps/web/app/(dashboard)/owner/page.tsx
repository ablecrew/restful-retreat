import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Building2, CalendarCheck } from "lucide-react";
import { Badge, ButtonLink, EmptyState, StatCard } from "@/components/ui/primitives";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { StatusBreakdown } from "@/components/dashboard/admin/status-breakdown";
import { OwnerBookingRow } from "@/components/dashboard/owner/owner-bookings";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";
import { formatCurrency, propertyStatusMeta, todayIso } from "@/lib/format";

export const metadata: Metadata = { title: "Owner overview" };

const fmt = (value: number | null | undefined) => (value === null || value === undefined ? "—" : value.toLocaleString("en-KE"));

/**
 * GET /owner/stats · GET /owner/bookings (upcoming + latest) · GET /owner/properties.
 * Each section loads on its own, so one failing call never blanks the page.
 */
async function OwnerOverviewContent() {
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/owner");
    const today = todayIso();
    const [stats, upcoming, latest, properties] = await Promise.all([
        load(serverData.ownerStats()),
        load(serverData.ownerBookings({ from: today, pageSize: 50 })),
        load(serverData.ownerBookings({ pageSize: 5 })),
        load(serverData.ownerProperties(user.id)),
    ]);

    const listings = properties.ok ? properties.data : [];
    const published = listings.filter((property) => property.status === "PUBLISHED").length;
    const s = stats.ok ? stats.data : null;
    const publishedFromStats = s?.properties.byStatus.find((item) => item.status === "PUBLISHED")?.count;
    const arrivals = upcoming.ok
        ? [...upcoming.data.items]
            .filter((booking) => booking.checkIn >= today && !["CANCELLED", "EXPIRED"].includes(booking.status))
            .sort((a, b) => a.checkIn.localeCompare(b.checkIn))
        : [];

    return (
        <div className="space-y-8">
            <section aria-label="Your totals" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                    label="Properties"
                    value={fmt(s?.properties.total ?? (properties.ok ? listings.length : null))}
                    meta={`${fmt(publishedFromStats ?? (properties.ok ? published : null))} published`}
                    accent
                />
                <StatCard label="Rooms" value={fmt(s?.rooms.total)} meta={s?.rooms.active !== null && s?.rooms.active !== undefined ? `${fmt(s.rooms.active)} active` : "Across your properties"} />
                <StatCard label="Reservations" value={fmt(s?.bookings.total)} meta="All time" />
                <StatCard
                    label="Upcoming check-ins"
                    value={fmt(s?.upcomingCheckIns ?? (upcoming.ok ? arrivals.length : null))}
                    meta={s?.occupancyRate !== null && s?.occupancyRate !== undefined ? `${s.occupancyRate}% occupancy` : "From today"}
                />
            </section>
            {!stats.ok ? <EndpointUnavailable result={stats} title="Statistics" compact /> : null}

            {s ? (
                <section aria-labelledby="revenue-heading">
                    <h2 id="revenue-heading" className="mb-3 text-xl">Revenue</h2>
                    {s.revenue.length ? (
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {s.revenue.map((entry) => (
                                <StatCard key={entry.currency} label={entry.currency} value={formatCurrency(entry.amount, entry.currency)} meta="Successful payments" />
                            ))}
                        </div>
                    ) : (
                        <p className="rounded-xl border border-dashed border-sand bg-white px-4 py-5 text-sm text-charcoal/60">
                            No successful payments yet.
                        </p>
                    )}
                </section>
            ) : null}

            <div className="flex flex-wrap gap-3">
                <ButtonLink href="/owner/properties/new">Add a property</ButtonLink>
                <ButtonLink href="/owner/bookings" variant="outline">All reservations</ButtonLink>
            </div>

            <section aria-labelledby="arrivals-heading">
                <SectionHeader id="arrivals-heading" title="Upcoming arrivals" href={`/owner/bookings?from=${today}`} link="See all upcoming" />
                {!upcoming.ok ? (
                    <EndpointUnavailable result={upcoming} title="Upcoming arrivals" compact />
                ) : arrivals.length ? (
                    <ul className="space-y-2">
                        {arrivals.slice(0, 5).map((booking) => <OwnerBookingRow key={booking.id} booking={booking} />)}
                    </ul>
                ) : (
                    <p className="rounded-xl border border-dashed border-sand bg-white px-4 py-5 text-sm text-charcoal/60">
                        <CalendarCheck className="mr-2 inline h-4 w-4 text-antique" aria-hidden="true" />
                        No upcoming arrivals.
                    </p>
                )}
            </section>

            {s && (s.bookings.byStatus.length || s.properties.byStatus.length) ? (
                <section aria-label="By status" className="grid gap-4 lg:grid-cols-2">
                    <StatusBreakdown title="Reservations by status" total={s.bookings.total} items={s.bookings.byStatus} />
                    <StatusBreakdown title="Properties by status" total={s.properties.total} items={s.properties.byStatus} />
                </section>
            ) : null}

            <section aria-labelledby="latest-heading">
                <SectionHeader id="latest-heading" title="Latest reservations" href="/owner/bookings" link="All reservations" />
                {!latest.ok ? (
                    <EndpointUnavailable result={latest} title="Reservations" compact />
                ) : latest.data.items.length ? (
                    <ul className="space-y-2">
                        {latest.data.items.map((booking) => <OwnerBookingRow key={booking.id} booking={booking} />)}
                    </ul>
                ) : (
                    <p className="rounded-xl border border-dashed border-sand bg-white px-4 py-5 text-sm text-charcoal/60">
                        Reservations on your properties will appear here.
                    </p>
                )}
            </section>

            <section aria-labelledby="listings-heading">
                <SectionHeader id="listings-heading" title="Your listings" href="/owner/properties" link="Manage all" />
                {!properties.ok ? (
                    <EndpointUnavailable result={properties} title="Your properties" compact />
                ) : listings.length ? (
                    <ul className="space-y-2">
                        {listings.slice(0, 5).map((property) => (
                            <li key={property.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sand bg-white px-4 py-3">
                                <div>
                                    <p className="text-sm font-semibold text-forest">{property.name}</p>
                                    <p className="text-xs text-charcoal/55">
                                        {property.location}
                                        {property.fromPrice ? ` · from ${formatCurrency(property.fromPrice, property.currency)}` : ""}
                                    </p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <Badge tone={propertyStatusMeta(property.status).tone}>{propertyStatusMeta(property.status).label}</Badge>
                                    <Link href={`/owner/properties/${encodeURIComponent(property.id)}`} aria-label={`Open ${property.name}`} className="text-antique">
                                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                    </Link>
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <EmptyState
                        title="No properties yet"
                        description="Create your first property, add rooms with nightly rates, then publish it to the public collection."
                        icon={<Building2 className="h-5 w-5" />}
                        action={<ButtonLink href="/owner/properties/new">Create a property</ButtonLink>}
                    />
                )}
            </section>
        </div>
    );
}

function SectionHeader({ id, title, href, link }: { id: string; title: string; href: string; link: string }) {
    return (
        <div className="mb-3 flex items-center justify-between">
            <h2 id={id} className="text-xl">{title}</h2>
            <Link href={href} className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.12em] text-antique hover:text-forest">
                {link}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
        </div>
    );
}

export default function OwnerOverviewPage() {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <OwnerOverviewContent />
        </Suspense>
    );
}
