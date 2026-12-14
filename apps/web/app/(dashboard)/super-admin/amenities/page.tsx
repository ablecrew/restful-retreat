import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AmenityManager } from "@/components/dashboard/admin/admin-controls";
import { getSessionUser } from "@/lib/auth/guards";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { load, serverData } from "@/lib/data";

export const metadata: Metadata = { title: "Amenity catalogue" };

async function AdminAmenitiesContent() {
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/admin/amenities");
    const amenitiesResult = await load(serverData.amenities());
    if (!amenitiesResult.ok) {
        return <EndpointUnavailable result={amenitiesResult} title="Amenity catalogue" />;
    }
    const amenities = amenitiesResult.data;
    return (
        <div className="min-w-0">
            <h2 className="text-xl">Amenity catalogue</h2>
            <p className="mt-1 text-sm text-charcoal/60">
                ADMIN-only management. Deleting an amenity removes it from all property and room assignments.
            </p>
            <div className="mt-5">
                <AmenityManager amenities={amenities} />
            </div>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function AdminAmenitiesPage() {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <AdminAmenitiesContent />
        </Suspense>
    );
}
