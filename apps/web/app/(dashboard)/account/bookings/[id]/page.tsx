import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "@/components/ui/app-image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CreditCard } from "lucide-react";
import { CancelBookingButton } from "@/components/booking/cancel-booking";
import { Alert, Badge, ButtonLink, DefinitionRow } from "@/components/ui/primitives";
import { getSessionUser } from "@/lib/auth/guards";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { load, serverData, settle } from "@/lib/data";
import {
    bookingStatusMeta,
    formatCurrency,
    formatDateTime,
    formatRange,
    paymentStatusMeta,
} from "@/lib/format";

export const metadata: Metadata = { title: "Reservation details" };

async function BookingDetailContent({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/account/bookings/" + id);
    const booking = await serverData.booking(id, user);
    if (!booking) notFound();
    const paymentsResult = await load(serverData.bookingPayments(booking.id));
    const payments = paymentsResult.ok ? paymentsResult.data : [];
    const bookingPayments = payments;
    const canCancel = ["PENDING_PAYMENT", "CONFIRMED"].includes(booking.status);

    return (
        <div className="space-y-6">
            <Link href="/account/bookings" className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest/60 hover:text-forest">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to bookings
            </Link>

            <div className="overflow-hidden rounded-2xl border border-sand bg-white">
                <div className="relative aspect-[21/9] bg-sand">
                    {booking.propertyImage ? (
                        <Image src={booking.propertyImage} alt={booking.propertyName} fill sizes="100vw" className="object-cover" />
                    ) : null}
                </div>
                <div className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={bookingStatusMeta(booking.status).tone}>{bookingStatusMeta(booking.status).label}</Badge>
                        <Badge tone={paymentStatusMeta(booking.paymentStatus).tone}>{paymentStatusMeta(booking.paymentStatus).label}</Badge>
                        <span className="font-mono text-xs text-charcoal/50">{booking.reference}</span>
                    </div>
                    <h1 className="mt-2 text-2xl">{booking.propertyName}</h1>
                    <p className="text-sm text-charcoal/60">{booking.propertyLocation}</p>

                    <dl className="mt-5 text-sm">
                        <DefinitionRow label="Stay dates" value={formatRange(booking.checkIn, booking.checkOut)} />
                        <DefinitionRow label="Nights" value={booking.nights} />
                        <DefinitionRow label="Accommodation" value={booking.roomName ?? "Entire residence"} />
                        <DefinitionRow label="Guests" value={booking.adults + " adults" + (booking.children ? ", " + booking.children + " children" : "")} />
                        <DefinitionRow label="Guest name" value={booking.guestName} />
                        <DefinitionRow label="Guest email" value={booking.guestEmail} />
                        <DefinitionRow label="Guest phone" value={booking.guestPhone} />
                        <DefinitionRow label="Nightly rate" value={formatCurrency(booking.nightlyRate, booking.currency)} />
                        <DefinitionRow label="Total" value={<span className="font-serif text-lg">{formatCurrency(booking.totalAmount, booking.currency)}</span>} />
                        <DefinitionRow label="Created" value={formatDateTime(booking.createdAt)} />
                        {booking.cancelledAt ? <DefinitionRow label="Cancelled" value={formatDateTime(booking.cancelledAt)} /> : null}
                        {booking.specialRequests ? <DefinitionRow label="Requests" value={booking.specialRequests} /> : null}
                    </dl>

                    <div className="mt-5 flex flex-wrap items-start gap-3">
                        {booking.status === "PENDING_PAYMENT" ? (
                            <ButtonLink href={"/payments/checkout/" + booking.id} size="sm">
                                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                                Complete payment
                            </ButtonLink>
                        ) : null}
                        <CancelBookingButton bookingId={booking.id} disabled={!canCancel} />
                    </div>
                </div>
            </div>

            <section aria-labelledby="payments-heading">
                <h2 id="payments-heading" className="text-lg">Payment records</h2>
                {!paymentsResult.ok ? (
                    <div className="mt-3">
                        <EndpointUnavailable result={paymentsResult} title="Payment records" audience="guest" compact />
                    </div>
                ) : bookingPayments.length ? (
                    <ul className="mt-3 space-y-2">
                        {bookingPayments.map((payment) => (
                            <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sand bg-white px-4 py-3">
                                <div>
                                    <p className="font-mono text-xs text-forest">{payment.reference}</p>
                                    <p className="text-[0.68rem] text-charcoal/50">
                                        {payment.provider.replace("_", " ")} · initiated {formatDateTime(payment.createdAt)}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm font-semibold">{formatCurrency(payment.amount, payment.currency)}</p>
                                    <Badge tone={paymentStatusMeta(payment.status).tone}>{paymentStatusMeta(payment.status).label}</Badge>
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="mt-3 rounded-xl border border-dashed border-sand bg-white px-4 py-5 text-sm text-charcoal/55">
                        No payment has been started for this reservation.
                    </p>
                )}
            </section>

            {booking.status === "CONFIRMED" ? (
                <Alert tone="success" title="Stay confirmed">
                    Payment was verified by our server. Please bring your reservation reference on arrival.
                </Alert>
            ) : null}
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function BookingDetailPage(props: Parameters<typeof BookingDetailContent>[0]) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <BookingDetailContent {...props} />
        </Suspense>
    );
}
