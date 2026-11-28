import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PropertyForm } from "@/components/dashboard/owner/owner-forms";
import { getSessionUser } from "@/lib/auth/guards";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { load, serverData, settle } from "@/lib/data";

export const metadata: Metadata = { title: "Edit property" };

async function EditPropertyContent({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const user = await getSessionUser();
    if (!user) redirect(`/login?redirect=/owner/properties/${id}/edit`);
    const [property, amenitiesResult] = await Promise.all([
        settle(serverData.ownerProperty(id, user), null),
        load(serverData.amenities()),
    ]);
    if (!property) notFound();
    const amenities = amenitiesResult.ok ? amenitiesResult.data : [];
    return (
        <div>
            <Link href={`/owner/properties/${id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest/60 hover:text-forest">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to property
            </Link>
            <h2 className="mt-3 text-xl">Edit {property.name}</h2>
            <div className="mt-5">
                {!amenitiesResult.ok ? (
                    <div className="mt-4">
                        <EndpointUnavailable result={amenitiesResult} title="Amenity catalogue" compact />
                    </div>
                ) : null}
                <PropertyForm amenities={amenities} property={property} />
            </div>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function EditPropertyPage(props: Parameters<typeof EditPropertyContent>[0]) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <EditPropertyContent {...props} />
        </Suspense>
    );
}
