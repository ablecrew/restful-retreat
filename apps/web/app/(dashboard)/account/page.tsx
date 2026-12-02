import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "@/components/ui/app-image";
import { redirect } from "next/navigation";
import { ArrowRight, CalendarDays, CreditCard, Bell, House } from "lucide-react";
import {
    Badge,
    ButtonLink,
    EmptyState,
    StatCard,
} from "@/components/ui/primitives";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import {
    bookingStatusMeta,
    formatCurrency,
    formatDate,
    formatRange,
    paymentStatusMeta,
    todayIso,
} from "@/lib/format";

export const metadata: Metadata = { title: "Account overview" };

async function AccountOverviewContent() {
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/account");
    const [bookingsResult, paymentsResult, notificationsResult] = await Promise.all([
        load(serverData.bookings(user.id)),
        load(serverData.myPayments()),
        load(serverData.notifications({ pageSize: 20 })),
    ]);
    // Derived figures only use data that actually loaded; unavailable sources show "—".
    const bookings = bookingsResult.ok ? bookingsResult.data : [];
    const payments = paymentsResult.ok ? paymentsResult.data : [];
    const notifications = notificationsResult.ok ? notificationsResult.data.items : [];
    const count = (loaded: boolean, value: number) => (loaded ? value : "—");

    const upcoming = bookings
        .filter(
            (booking) =>
                booking.checkIn >= todayIso() &&
                ["CONFIRMED", "PENDING_PAYMENT"].includes(booking.status),
        )
        .sort((a, b) => a.checkIn.localeCompare(b.checkIn));
    const nextStay = upcoming[0];
    const unread = notifications.filter((notification) => !notification.read);
    const outstanding = bookings.filter((booking) => booking.status === "PENDING_PAYMENT");

    return (
        <div className="space-y-8">
            <section aria-label="Account summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Upcoming stays" value={count(bookingsResult.ok, upcoming.length)} meta="Confirmed or awaiting payment" accent />
                <StatCard label="Total reservations" value={count(bookingsResult.ok, bookings.length)} meta="All time" />
                <StatCard label="Outstanding payment" value={count(bookingsResult.ok, outstanding.length)} meta="Complete to confirm" />
                <StatCard label="Unread notifications" value={count(notificationsResult.ok, unread.length)} meta={notificationsResult.ok ? `Among your latest ${notifications.length}` : "Notifications unavailable"} />
            </section>

            <section aria-labelledby="next-stay-heading">
                <div className="mb-3 flex items-center justify-between">
                    <h2 id="next-stay-heading" className="text-xl">
                        Your next stay
                    </h2>
                    <Link
                        href="/account/bookings"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-antique hover:text-forest"
                    >
                        All bookings
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                </div>
                {nextStay ? (
                    <div className="overflow-hidden rounded-2xl border border-sand bg-white">
                        <div className="grid sm:grid-cols-[12rem_1fr]">
                            <div className="relative aspect-[4/3] bg-sand sm:aspect-auto">
                                {nextStay.propertyImage ? (
                                    <Image
                                        src={nextStay.propertyImage}
                                        alt={nextStay.propertyName}
                                        fill
                                        sizes="192px"
                                        className="object-cover"
                                    />
                                ) : (
                                    <div className="flex h-full min-h-24 items-center justify-center text-antique">
                                        <House className="h-6 w-6" aria-hidden="true" />
                                    </div>
                                )}
                            </div>
                            <div className="p-5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Badge tone={bookingStatusMeta(nextStay.status).tone}>
                                        {bookingStatusMeta(nextStay.status).label}
                                    </Badge>
                                    <Badge tone={paymentStatusMeta(nextStay.paymentStatus).tone}>
                                        {paymentStatusMeta(nextStay.paymentStatus).label}
                                    </Badge>
                                    <span className="break-all font-mono text-[0.68rem] text-charcoal/50">
                    {nextStay.reference}
                  </span>
                                </div>
                                <h3 className="mt-2 break-words text-xl">{nextStay.propertyName}</h3>
                                <p className="mt-1 flex items-center gap-1.5 text-xs text-charcoal/60">
                                    <CalendarDays className="h-3.5 w-3.5 text-antique" aria-hidden="true" />
                                    {formatRange(nextStay.checkIn, nextStay.checkOut)} · {nextStay.nights}{" "}
                                    night{nextStay.nights === 1 ? "" : "s"}
                                </p>
                                <p className="mt-1 text-sm text-charcoal/70">
                                    {nextStay.roomName ?? "Entire residence"} ·{" "}
                                    {nextStay.adults + nextStay.children} guests ·{" "}
                                    {formatCurrency(nextStay.totalAmount, nextStay.currency)}
                                </p>
                                <div className="mt-4 flex flex-wrap gap-2">
                                    <ButtonLink href={`/account/bookings/${nextStay.id}`} size="sm">
                                        Manage reservation
                                    </ButtonLink>
                                    {nextStay.status === "PENDING_PAYMENT" ? (
                                        <ButtonLink
                                            href={`/payments/checkout/${nextStay.id}`}
                                            size="sm"
                                            variant="secondary"
                                        >
                                            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                                            Complete payment
                                        </ButtonLink>
                                    ) : null}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : !bookingsResult.ok ? (
                    <EndpointUnavailable result={bookingsResult} title="Your reservations" audience="guest" />
                ) : (
                    <EmptyState
                        title="No upcoming stays yet"
                        description="When you reserve an apartment, your arrival details and payment status will appear here."
                        action={<ButtonLink href="/apartments">Find your stay</ButtonLink>}
                        icon={<House className="h-5 w-5" />}
                    />
                )}
            </section>

            <section aria-labelledby="activity-heading" className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-sand bg-white p-5">
                    <div className="flex items-center justify-between">
                        <h2 id="activity-heading" className="text-lg">
                            Recent notifications
                        </h2>
                        <Link href="/account/notifications" className="text-xs font-semibold text-antique">
                            View all
                        </Link>
                    </div>
                    {!notificationsResult.ok ? (
                        <div className="mt-3">
                            <EndpointUnavailable result={notificationsResult} audience="guest" compact />
                        </div>
                    ) : (
                        <ul className="mt-3 divide-y divide-sand/70">
                            {notifications.slice(0, 4).map((notification) => (
                                <li key={notification.id} className="py-2.5">
                                    <p className="flex items-center gap-2 text-sm font-medium text-forest">
                                        <Bell className="h-3.5 w-3.5 text-antique" aria-hidden="true" />
                                        {notification.title}
                                        {!notification.read ? (
                                            <span className="h-1.5 w-1.5 rounded-full bg-honey" aria-label="Unread" />
                                        ) : null}
                                    </p>
                                    <p className="mt-0.5 line-clamp-2 text-xs text-charcoal/60">
                                        {notification.message}
                                    </p>
                                </li>
                            ))}
                            {notifications.length === 0 ? (
                                <li className="py-4 text-sm text-charcoal/60">No notifications yet.</li>
                            ) : null}
                        </ul>
                    )}
                </div>
                <div className="rounded-2xl border border-sand bg-white p-5">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg">Recent payments</h2>
                        <Link href="/account/payments" className="text-xs font-semibold text-antique">
                            View all
                        </Link>
                    </div>
                    {!paymentsResult.ok ? (
                        <div className="mt-3">
                            <EndpointUnavailable result={paymentsResult} audience="guest" compact />
                        </div>
                    ) : (
                        <ul className="mt-3 divide-y divide-sand/70">
                            {payments.slice(0, 4).map((payment) => (
                                <li key={payment.id} className="flex items-center justify-between gap-3 py-2.5">
                                    <div>
                                        <p className="font-mono text-xs text-forest">{payment.reference}</p>
                                        <p className="text-[0.68rem] text-charcoal/50">
                                            {payment.provider.replace(/_/g, " ")} · {formatDate(payment.createdAt)}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm font-semibold text-forest">
                                            {formatCurrency(payment.amount, payment.currency)}
                                        </p>
                                        <Badge tone={paymentStatusMeta(payment.status).tone}>
                                            {paymentStatusMeta(payment.status).label}
                                        </Badge>
                                    </div>
                                </li>
                            ))}
                            {payments.length === 0 ? (
                                <li className="py-4 text-sm text-charcoal/60">No payments recorded yet.</li>
                            ) : null}
                        </ul>
                    )}
                </div>
            </section>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function AccountOverviewPage() {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <AccountOverviewContent />
        </Suspense>
    );
}
