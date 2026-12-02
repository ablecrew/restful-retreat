import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "@/components/ui/app-image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, CreditCard, House } from "lucide-react";
import { Badge, ButtonLink, EmptyState } from "@/components/ui/primitives";
import { getSessionUser } from "@/lib/auth/guards";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { load, serverData } from "@/lib/data";
import {
    bookingStatusMeta,
    formatCurrency,
    formatRange,
    paymentStatusMeta,
    todayIso,
} from "@/lib/format";
import type { Booking } from "@/types";

export const metadata: Metadata = { title: "My bookings" };

function BookingRow({ booking }: { booking: Booking }) {
    return (
        <li className="overflow-hidden rounded-2xl border border-sand bg-white">
            <div className="grid sm:grid-cols-[9rem_1fr]">
                <div className="relative aspect-[4/3] bg-sand sm:aspect-auto">
                    {booking.propertyImage ? (
                        <Image src={booking.propertyImage} alt={booking.propertyName} fill sizes="144px" className="object-cover" />
                    ) : (
                        <div className="flex h-full min-h-20 items-center justify-center text-antique">
                            <House className="h-5 w-5" aria-hidden="true" />
                        </div>
                    )}
                </div>
                <div className="p-5">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={bookingStatusMeta(booking.status).tone}>{bookingStatusMeta(booking.status).label}</Badge>
                        <Badge tone={paymentStatusMeta(booking.paymentStatus).tone}>{paymentStatusMeta(booking.paymentStatus).label}</Badge>
                        <span className="break-all font-mono text-[0.68rem] text-charcoal/45">{booking.reference}</span>
                    </div>
                    <h3 className="mt-2 break-words text-lg">{booking.propertyName}</h3>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-charcoal/60">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-antique" aria-hidden="true" />
                {formatRange(booking.checkIn, booking.checkOut)} · {booking.nights} night{booking.nights === 1 ? "" : "s"}
            </span>
                        <span>{booking.roomName ?? "Entire residence"}</span>
                        <span>{formatCurrency(booking.totalAmount, booking.currency)}</span>
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                        <ButtonLink href={"/account/bookings/" + booking.id} size="sm" variant="outline">View details</ButtonLink>
                        {booking.status === "PENDING_PAYMENT" ? (
                            <ButtonLink href={"/payments/checkout/" + booking.id} size="sm">
                                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                                Pay now
                            </ButtonLink>
                        ) : null}
                    </div>
                </div>
            </div>
        </li>
    );
}

async function AccountBookingsContent() {
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/account/bookings");
    const bookingsResult = await load(serverData.bookings(user.id));
    if (!bookingsResult.ok) {
        return <EndpointUnavailable result={bookingsResult} title="Your reservations" audience="guest" />;
    }
    const bookings = bookingsResult.data;
    const upcoming = bookings.filter(
        (booking) => booking.checkIn >= todayIso() && ["CONFIRMED", "PENDING_PAYMENT"].includes(booking.status),
    );
    const past = bookings.filter((booking) => !upcoming.includes(booking));

    return (
        <div className="space-y-8">
            <section aria-labelledby="upcoming-heading">
                <h2 id="upcoming-heading" className="text-xl">Upcoming</h2>
                {upcoming.length ? (
                    <ul className="mt-3 space-y-3">
                        {upcoming.map((booking) => <BookingRow key={booking.id} booking={booking} />)}
                    </ul>
                ) : (
                    <div className="mt-3">
                        <EmptyState
                            title="Nothing coming up"
                            description="Your future stays will appear here, including unpaid reservations awaiting confirmation."
                            action={<ButtonLink href="/apartments">Browse apartments</ButtonLink>}
                        />
                    </div>
                )}
            </section>
            <section aria-labelledby="history-heading">
                <h2 id="history-heading" className="text-xl">History</h2>
                {past.length ? (
                    <ul className="mt-3 space-y-3">
                        {past.map((booking) => <BookingRow key={booking.id} booking={booking} />)}
                    </ul>
                ) : (
                    <p className="mt-3 rounded-xl border border-dashed border-sand bg-white px-4 py-6 text-sm text-charcoal/55">
                        Past and cancelled stays will be listed here.
                    </p>
                )}
            </section>
            <p className="text-xs text-charcoal/45">
                Cancellation and refund terms are awaiting owner and legal approval. Any payment
                already taken on a cancelled stay is reviewed manually.
            </p>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function AccountBookingsPage() {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <AccountBookingsContent />
        </Suspense>
    );
}
