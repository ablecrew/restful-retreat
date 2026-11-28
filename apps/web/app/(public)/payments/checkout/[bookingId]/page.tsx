import { PageSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PaymentPanel } from "@/components/payment/payment-panel";
import { getSessionUser } from "@/lib/auth/guards";
import { serverData, settle } from "@/lib/data";

export const metadata: Metadata = { title: "Secure payment" };

async function CheckoutContent({
                                   params,
                               }: {
    params: Promise<{ bookingId: string }>;
}) {
    const { bookingId } = await params;
    const user = await getSessionUser();
    if (!user) {
        redirect(`/login?redirect=${encodeURIComponent(`/payments/checkout/${bookingId}`)}`);
    }
    const booking = await serverData.booking(bookingId, user);
    if (!booking) notFound();
    // GET /bookings/{bookingId}/payments (newest first) — resumes an in-flight attempt instead of starting another.
    const latest = (await settle(serverData.bookingPayments(booking.id), []))[0] ?? null;

    return (
        <div className="container-page py-10 sm:py-14">
            <Link
                href={`/account/bookings/${booking.id}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest/60 hover:text-forest"
            >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to reservation
            </Link>
            <div className="mt-4 max-w-2xl">
                <p className="eyebrow">Payment</p>
                <h1 className="mt-3 text-3xl sm:text-4xl">Complete your reservation</h1>
                <p className="mt-2 text-sm leading-relaxed text-charcoal/65">
                    Booking reference <span className="font-mono">{booking.reference}</span> at{" "}
                    {booking.propertyName}. Payment is pending; your reservation is held while
                    we verify the result with the provider.
                </p>
            </div>
            <div className="mt-8 max-w-2xl">
                <PaymentPanel
                    booking={booking}
                    latestPayment={latest}
                />
            </div>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function CheckoutPage(props: Parameters<typeof CheckoutContent>[0]) {
    return (
        <Suspense fallback={<PageSkeleton />}>
            <CheckoutContent {...props} />
        </Suspense>
    );
}
