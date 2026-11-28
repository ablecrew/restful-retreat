import { Suspense } from "react";
import type { Metadata } from "next";
import { PaymentReturn } from "@/components/payment/payment-return";
import { PageSkeleton } from "@/components/ui/skeletons";

export const metadata: Metadata = { title: "Confirming payment" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * Provider return URL. Accepts ?payment= / ?paymentId= (and ?booking=); when
 * the provider adds only its own reference, the payment started in this
 * browser session is used. Verification happens in <PaymentReturn>.
 */
async function ReturnContent({ searchParams }: { searchParams: SearchParams }) {
    const params = await searchParams;
    const paymentId = first(params.payment) ?? first(params.paymentId);
    const bookingId = first(params.booking) ?? first(params.bookingId);
    return (
        <div className="container-page py-14 sm:py-20">
            <div className="mx-auto max-w-xl">
                <p className="eyebrow">Payment</p>
                <h1 className="mt-3 text-3xl">Confirming your payment</h1>
                <div className="mt-6">
                    <PaymentReturn paymentId={paymentId} bookingId={bookingId} />
                </div>
            </div>
        </div>
    );
}

export default function PaymentReturnPage(props: { searchParams: SearchParams }) {
    return (
        <Suspense fallback={<PageSkeleton />}>
            <ReturnContent {...props} />
        </Suspense>
    );
}
