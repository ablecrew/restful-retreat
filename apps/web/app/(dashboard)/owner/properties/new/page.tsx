import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PropertyForm } from "@/components/dashboard/owner/owner-forms";
import { getSessionUser } from "@/lib/auth/guards";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { load, serverData, settle } from "@/lib/data";

export const metadata: Metadata = { title: "New property" };

async function NewPropertyContent() {
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/owner/properties/new");
    const amenitiesResult = await load(serverData.amenities());
    const amenities = amenitiesResult.ok ? amenitiesResult.data : [];
    return (
        <div>
            <Link href="/owner/properties" className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest/60 hover:text-forest">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Properties
            </Link>
            <h2 className="mt-3 text-xl">Create a property</h2>
            <p className="mt-1 text-sm text-charcoal/60">Saved as a draft. Add rooms next, then publish.</p>
            <div className="mt-5">
                {!amenitiesResult.ok ? (
                    <div className="mt-4">
                        <EndpointUnavailable result={amenitiesResult} title="Amenity catalogue" compact />
                    </div>
                ) : null}
                <PropertyForm amenities={amenities} />
            </div>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function NewPropertyPage() {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <NewPropertyContent />
        </Suspense>
    );
}
