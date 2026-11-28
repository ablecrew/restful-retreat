import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Pencil, Plus, Settings2 } from "lucide-react";
import { Badge, ButtonLink, EmptyState } from "@/components/ui/primitives";
import { PublishToggle } from "@/components/dashboard/owner/owner-forms";
import { getSessionUser } from "@/lib/auth/guards";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { load, serverData } from "@/lib/data";
import { formatCurrency, propertyStatusMeta } from "@/lib/format";

export const metadata: Metadata = { title: "Owner properties" };

async function OwnerPropertiesContent() {
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/owner/properties");
    const propertiesResult = await load(serverData.ownerProperties(user.id));
    if (!propertiesResult.ok) {
        return <EndpointUnavailable result={propertiesResult} title="Your properties" />;
    }
    const properties = propertiesResult.data;
    return (
        <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl">Properties</h2>
                <ButtonLink href="/owner/properties/new" size="sm">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    New property
                </ButtonLink>
            </div>
            {properties.length ? (
                <ul className="mt-4 space-y-3">
                    {properties.map((property) => (
                        <li key={property.id} className="rounded-2xl border border-sand bg-white p-5">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge tone={propertyStatusMeta(property.status).tone}>{propertyStatusMeta(property.status).label}</Badge>
                                        {property.roomCount !== null ? <span className="text-[0.68rem] text-charcoal/50">{property.roomCount} room{property.roomCount === 1 ? "" : "s"}</span> : null}
                                        {property.fromPrice ? (
                                            <span className="text-[0.68rem] text-charcoal/50">from {formatCurrency(property.fromPrice, property.currency)}</span>
                                        ) : null}
                                    </div>
                                    <h3 className="mt-2 text-lg">
                                        <Link href={`/owner/properties/${encodeURIComponent(property.id)}`} className="hover:text-antique">{property.name}</Link>
                                    </h3>
                                    <p className="text-xs text-charcoal/55">{property.location}</p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <PublishToggle propertyId={property.id} status={property.status} canModerate={user.roles.includes("ADMIN")} />
                                    <ButtonLink href={`/owner/properties/${encodeURIComponent(property.id)}/rooms`} size="sm" variant="outline">
                                        <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        Rooms
                                    </ButtonLink>
                                    <Link href={`/owner/properties/${encodeURIComponent(property.id)}/edit`} className="rounded-full border border-sand p-2 text-forest/70 hover:text-forest" aria-label={`Edit ${property.name}`}>
                                        <Pencil className="h-3.5 w-3.5" />
                                    </Link>
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
            ) : (
                <div className="mt-4">
                    <EmptyState
                        title="No properties"
                        description="Add a property to begin. New listings are created as drafts until you publish them."
                        action={<ButtonLink href="/owner/properties/new">Create your first property</ButtonLink>}
                    />
                </div>
            )}
            <p className="mt-4 text-xs text-charcoal/45">
                Unpublishing (back to draft) and suspensions are handled by administrators. Image uploads are not supported by the backend yet.
            </p>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function OwnerPropertiesPage() {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <OwnerPropertiesContent />
        </Suspense>
    );
}
