import { PageSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { Alert } from "@/components/ui/primitives";
import { getSessionUser } from "@/lib/auth/guards";
import { serverData } from "@/lib/data";
import { sanitizeIsoDate } from "@/lib/format";

export const metadata: Metadata = { title: "Reserve your stay" };

type PageProps = {
    params: Promise<{ propertyId: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function BookingContent({ params, searchParams }: PageProps) {
    const { propertyId } = await params;
    const query = await searchParams;
    const checkIn = sanitizeIsoDate(query.checkIn);
    const checkOut = sanitizeIsoDate(query.checkOut);
    const guestsParam = Number(Array.isArray(query.guests) ? query.guests[0] : query.guests);
    const guests = Number.isInteger(guestsParam) && guestsParam >= 1 && guestsParam <= 30 ? guestsParam : undefined;
    const roomId = typeof query.roomId === "string" ? query.roomId : undefined;

    const user = await getSessionUser();
    const property = await serverData.property(propertyId);
    if (!property) notFound();

    if (!user) {
        const target = `/booking/${propertyId}?${new URLSearchParams({
            ...(checkIn ? { checkIn } : {}),
            ...(checkOut ? { checkOut } : {}),
            ...(roomId ? { roomId } : {}),
        }).toString()}`;
        redirect(`/login?redirect=${encodeURIComponent(target)}`);
    }

    return (
        <div className="container-page py-10 sm:py-14">
            <Link
                href={`/apartments/${propertyId}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest/60 hover:text-forest"
            >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to {property.name}
            </Link>
            <div className="mt-4 grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
                <div>
                    <p className="eyebrow">Reserve your stay</p>
                    <h1 className="mt-3 text-3xl sm:text-4xl">
                        Book {property.name}
                    </h1>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-charcoal/65">
                        Five clear steps. Your reservation is created first; payment is taken
                        separately and confirmed by our server before the booking is confirmed.
                    </p>
                </div>
                <p className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-forest ring-1 ring-sand">
                    <ShieldCheck className="h-3.5 w-3.5 text-antique" aria-hidden="true" />
                    Secure, verified payments
                </p>
            </div>

            {property.rooms.length === 0 && property.reservationType === "ROOM_ONLY" ? (
                <div className="mt-6">
                    <Alert tone="warning" title="This stay has no published rooms">
                        A reservation cannot be created until an owner publishes rooms and rates.
                        Please contact us and we will help you directly.
                    </Alert>
                </div>
            ) : null}

            <div className="mt-8">
                <BookingWizard
                    property={property}
                    user={user}
                    initial={{ checkIn, checkOut, roomId, guests }}
                />
            </div>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function BookingPage(props: Parameters<typeof BookingContent>[0]) {
    return (
        <Suspense fallback={<PageSkeleton />}>
            <BookingContent {...props} />
        </Suspense>
    );
}
