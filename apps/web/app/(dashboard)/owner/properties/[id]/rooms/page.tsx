import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { RoomManager } from "@/components/dashboard/owner/owner-forms";
import { ImageManager } from "@/components/dashboard/owner/image-manager";
import { PublishToggle } from "@/components/dashboard/owner/owner-forms";
import { getSessionUser } from "@/lib/auth/guards";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { load, serverData, settle } from "@/lib/data";

export const metadata: Metadata = { title: "Room management" };

async function OwnerRoomsContent({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const user = await getSessionUser();
    if (!user) redirect(`/login?redirect=/owner/properties/${id}/rooms`);
    const [property, amenitiesResult] = await Promise.all([
        settle(serverData.ownerProperty(id, user), null),
        load(serverData.amenities()),
    ]);
    if (!property) notFound();
    const amenities = amenitiesResult.ok ? amenitiesResult.data : [];
    return (
        <div className="space-y-5">
            <Link href={`/owner/properties/${property.id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest/60 hover:text-forest">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to property
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl">Rooms · {property.name}</h2>
                    <p className="mt-1 text-sm text-charcoal/60">Prices use the currency you choose for each room. Availability is calculated from the number of rooms of each kind.</p>
                </div>
                <PublishToggle propertyId={property.id} status={property.status} canModerate={user.roles.includes("ADMIN")} />
            </div>
            <ImageManager propertyId={property.id} initialImages={property.images} title="Property photographs" />
            {!amenitiesResult.ok ? (
                <div className="mt-4">
                    <EndpointUnavailable result={amenitiesResult} title="Amenity catalogue" compact />
                </div>
            ) : null}
            <RoomManager propertyId={property.id} rooms={property.rooms} amenities={amenities} defaultCurrency={property.currency} />
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function OwnerRoomsPage(props: Parameters<typeof OwnerRoomsContent>[0]) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <OwnerRoomsContent {...props} />
        </Suspense>
    );
}
