import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "@/components/ui/app-image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ExternalLink, Pencil, Settings2 } from "lucide-react";
import { Badge, ButtonLink, DefinitionRow } from "@/components/ui/primitives";
import { PublishToggle } from "@/components/dashboard/owner/owner-forms";
import { ImageManager } from "@/components/dashboard/owner/image-manager";
import { getSessionUser } from "@/lib/auth/guards";
import { serverData, settle } from "@/lib/data";
import { formatCurrency, propertyStatusMeta } from "@/lib/format";

export const metadata: Metadata = { title: "Property" };

async function OwnerPropertyContent({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const user = await getSessionUser();
    if (!user) redirect(`/login?redirect=/owner/properties/${id}`);
    const property = await settle(serverData.ownerProperty(id, user), null);
    if (!property) notFound();
    return (
        <div className="space-y-5">
            <Link href="/owner/properties" className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest/60 hover:text-forest">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Properties
            </Link>
            <div className="overflow-hidden rounded-2xl border border-sand bg-white">
                <div className="relative aspect-[21/9] bg-sand">
                    {property.heroImage ? <Image src={property.heroImage} alt={property.name} fill sizes="100vw" className="object-cover" /> : null}
                </div>
                <div className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <Badge tone={propertyStatusMeta(property.status).tone}>{propertyStatusMeta(property.status).label}</Badge>
                            <h2 className="mt-2 text-2xl">{property.name}</h2>
                            <p className="text-sm text-charcoal/55">{property.location}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <PublishToggle propertyId={property.id} status={property.status} canModerate={user.roles.includes("ADMIN")} />
                            <ButtonLink href={`/owner/properties/${property.id}/edit`} size="sm" variant="outline">
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                            </ButtonLink>
                            <ButtonLink href={`/owner/properties/${property.id}/rooms`} size="sm" variant="outline">
                                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" /> Rooms
                            </ButtonLink>
                            {property.status === "PUBLISHED" ? (
                                <a href={`/apartments/${property.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-sand px-3 py-2 text-xs font-semibold text-forest/70 hover:text-forest">
                                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> View public page
                                </a>
                            ) : null}
                        </div>
                    </div>
                    <dl className="mt-4 text-sm">
                        <DefinitionRow label="Description" value={<span className="line-clamp-3 text-left">{property.description}</span>} />
                        <DefinitionRow label="Reservation types" value={property.reservationType.replace(/_/g, " ")} />
                        <DefinitionRow label="Rooms" value={property.rooms.length} />
                        <DefinitionRow label="From" value={property.fromPrice ? formatCurrency(property.fromPrice, property.currency) : "—"} />
                        <DefinitionRow label="Amenities" value={property.amenities.map((a) => a.name).join(", ") || "None assigned"} />
                    </dl>
                </div>
            </div>
            <ImageManager propertyId={property.id} initialImages={property.images} title="Property photographs" />
            <div>
                <h3 className="text-lg">Rooms</h3>
                {property.rooms.length ? (
                    <ul className="mt-2 space-y-2">
                        {property.rooms.map((room) => (
                            <li key={room.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sand bg-white px-4 py-3">
                                <span className="text-sm font-medium text-forest">{room.name}</span>
                                <span className="text-xs text-charcoal/60">Sleeps {room.capacity} · {room.totalUnits} unit{room.totalUnits === 1 ? "" : "s"} · {formatCurrency(room.pricePerNight, room.currency)}/night</span>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="mt-2 rounded-xl border border-dashed border-sand bg-white px-4 py-5 text-sm text-charcoal/55">No rooms yet. Add rooms before publishing.</p>
                )}
            </div>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function OwnerPropertyPage(props: Parameters<typeof OwnerPropertyContent>[0]) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <OwnerPropertyContent {...props} />
        </Suspense>
    );
}
