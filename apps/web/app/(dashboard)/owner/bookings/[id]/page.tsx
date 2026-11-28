import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Mail, Phone } from "lucide-react";
import { Badge, DefinitionRow } from "@/components/ui/primitives";
import { getSessionUser } from "@/lib/auth/guards";
import { isUsableId } from "@/lib/api/ids";
import { serverData } from "@/lib/data";
import { formatCurrency, formatDateTime, formatRange, humanizeStatus, statusTone } from "@/lib/format";

export const metadata: Metadata = { title: "Reservation details" };

/** GET /api/v1/owner/bookings/{bookingId} — read-only for owners. */
async function OwnerBookingContent({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const user = await getSessionUser();
    if (!user) redirect(`/login?redirect=/owner/bookings/${encodeURIComponent(id)}`);
    const booking = await serverData.ownerBooking(id);
    if (!booking) notFound();
    const guests = booking.adults + booking.children;

    return (
        <div className="space-y-5">
            <Link href="/owner/bookings" className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest/60 hover:text-forest">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Reservations
            </Link>

            <section className="rounded-2xl border border-sand bg-white p-5">
                <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusTone(booking.status)}>{humanizeStatus(booking.status)}</Badge>
                    {booking.paymentStatus ? <Badge tone={statusTone(booking.paymentStatus)}>Payment: {humanizeStatus(booking.paymentStatus)}</Badge> : null}
                    <span className="font-mono text-xs text-charcoal/50">{booking.reference}</span>
                </div>
                <h2 className="mt-2 text-2xl">
                    {isUsableId(booking.propertyId) ? (
                        <Link href={`/owner/properties/${encodeURIComponent(booking.propertyId)}`} className="hover:text-antique">{booking.propertyName}</Link>
                    ) : (
                        booking.propertyName
                    )}
                </h2>
                {booking.propertyLocation ? <p className="text-sm text-charcoal/55">{booking.propertyLocation}</p> : null}

                <div className="mt-5 grid gap-6 lg:grid-cols-2">
                    <div>
                        <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-antique">Stay</h3>
                        <dl className="mt-2 text-sm">
                            <DefinitionRow label="Dates" value={formatRange(booking.checkIn, booking.checkOut)} />
                            <DefinitionRow label="Nights" value={booking.nights || "—"} />
                            <DefinitionRow label="Accommodation" value={booking.roomName ?? (booking.reservationType === "WHOLE_PROPERTY" ? "Entire property" : "—")} />
                            <DefinitionRow
                                label="Guests"
                                value={guests ? `${booking.adults} adult${booking.adults === 1 ? "" : "s"}${booking.children ? `, ${booking.children} child${booking.children === 1 ? "" : "ren"}` : ""}` : "—"}
                            />
                            {booking.specialRequests ? <DefinitionRow label="Requests" value={booking.specialRequests} /> : null}
                        </dl>
                    </div>
                    <div>
                        <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-antique">Guest</h3>
                        <dl className="mt-2 text-sm">
                            <DefinitionRow label="Name" value={booking.guestName || "—"} />
                            <DefinitionRow
                                label="Email"
                                value={booking.guestEmail ? (
                                    <a href={`mailto:${booking.guestEmail}`} className="inline-flex items-center gap-1 underline underline-offset-4">
                                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />{booking.guestEmail}
                                    </a>
                                ) : "—"}
                            />
                            <DefinitionRow
                                label="Phone"
                                value={booking.guestPhone ? (
                                    <a href={`tel:${booking.guestPhone.replace(/\s+/g, "")}`} className="inline-flex items-center gap-1 underline underline-offset-4">
                                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />{booking.guestPhone}
                                    </a>
                                ) : "—"}
                            />
                        </dl>
                    </div>
                </div>

                <div className="mt-6">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-antique">Payment</h3>
                    <dl className="mt-2 text-sm">
                        {booking.nightlyRate ? <DefinitionRow label="Nightly rate" value={formatCurrency(booking.nightlyRate, booking.currency)} /> : null}
                        <DefinitionRow label="Total" value={<span className="font-serif text-lg">{formatCurrency(booking.totalAmount, booking.currency)}</span>} />
                        <DefinitionRow label="Payment status" value={booking.paymentStatus ? humanizeStatus(booking.paymentStatus) : "Not reported"} />
                        {booking.paymentReference ? <DefinitionRow label="Payment reference" value={<span className="font-mono text-xs">{booking.paymentReference}</span>} /> : null}
                        {booking.createdAt ? <DefinitionRow label="Booked" value={formatDateTime(booking.createdAt)} /> : null}
                        {booking.cancelledAt ? <DefinitionRow label="Cancelled" value={formatDateTime(booking.cancelledAt)} /> : null}
                    </dl>
                </div>
            </section>
            <p className="text-xs text-charcoal/50">
                This view is read-only. Cancellations are made by the guest or an administrator; contact the guest directly for arrival arrangements.
            </p>
        </div>
    );
}

export default function OwnerBookingPage(props: { params: Promise<{ id: string }> }) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <OwnerBookingContent {...props} />
        </Suspense>
    );
}
