import { Suspense } from "react";
import type { Metadata } from "next";
import { PaymentResult } from "@/components/payment/payment-result";
import { PageSkeleton } from "@/components/ui/skeletons";
import { getSessionUser } from "@/lib/auth/guards";
import { serverData } from "@/lib/data";

export const metadata: Metadata = { title: "Payment pending" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** ?payment=<paymentId>&booking=<bookingId> — both read from the backend, never trusted from the URL alone. */
async function BookingPendingContent({ searchParams }: { searchParams: SearchParams }) {
    const params = await searchParams;
    const paymentId = first(params.payment) ?? first(params.paymentId) ?? first(params.reference);
    const user = await getSessionUser();
    const payment = paymentId && user ? await serverData.payment(paymentId) : null;
    const bookingId = payment?.bookingId || first(params.booking);
    const booking = bookingId && user ? await serverData.booking(bookingId) : null;
    return (
        <div className="container-page py-14 sm:py-20">
            <div className="mx-auto max-w-2xl">
                <PaymentResult state="pending" payment={payment} booking={booking} />
            </div>
        </div>
    );
}

export default function BookingPendingPage(props: { searchParams: SearchParams }) {
    return (
        <Suspense fallback={<PageSkeleton />}>
            <BookingPendingContent {...props} />
        </Suspense>
    );
}
