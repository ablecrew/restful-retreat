import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Badge, DefinitionRow, EmptyState } from "@/components/ui/primitives";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { Pagination, pageFromParam } from "@/components/ui/pagination";
import { PropertyStatusActions } from "@/components/dashboard/admin/property-status-actions";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";
import { formatCurrency, formatDate, formatDateTime, propertyStatusMeta, propertyTypeLabel } from "@/lib/format";

export const metadata: Metadata = { title: "All properties" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * GET /api/v1/admin/properties?page&size · status via POST /admin/properties/{id}/status.
 * There is no admin detail endpoint, so details expand from the list data.
 */
async function AdminPropertiesContent({ searchParams }: { searchParams: SearchParams }) {
    const actor = await getSessionUser();
    if (!actor) redirect("/login?redirect=/admin/properties");
    const page = pageFromParam((await searchParams).page);
    const result = await load(serverData.adminProperties({ page }));
    if (!result.ok) return <EndpointUnavailable result={result} title="All properties" />;
    const { items, totalPages, total } = result.data;

    return (
        <div className="min-w-0 space-y-4">
            <p className="text-sm text-charcoal/60">
                Publish, unpublish (back to draft), suspend or archive any listing. Every change is validated by the backend.
            </p>
            {items.length === 0 ? (
                <EmptyState title="No properties yet" description="Listings created by owners will appear here." />
            ) : (
                <ul className="min-w-0 space-y-3">
                    {items.map((property) => {
                        const meta = propertyStatusMeta(property.status);
                        return (
                            <li key={property.id} className="min-w-0 overflow-hidden rounded-2xl border border-sand bg-white">
                                <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge tone={meta.tone}>{meta.label}</Badge>
                                            {property.fromPrice ? (
                                                <span className="text-[0.68rem] text-charcoal/50">from {formatCurrency(property.fromPrice, property.currency)}</span>
                                            ) : null}
                                        </div>
                                        <h3 className="mt-1.5 break-words text-lg">{property.name}</h3>
                                        <p className="break-words text-xs text-charcoal/55">
                                            {property.location}
                                            {property.ownerName || property.ownerEmail ? ` · ${[property.ownerName, property.ownerEmail].filter(Boolean).join(" · ")}` : ""}
                                        </p>
                                    </div>
                                    <PropertyStatusActions propertyId={property.id} status={property.status} name={property.name} />
                                </div>
                                <details className="group border-t border-sand/70">
                                    <summary className="cursor-pointer list-none px-4 py-2.5 text-xs font-semibold text-antique hover:text-forest">
                                        <span className="group-open:hidden">Show details</span>
                                        <span className="hidden group-open:inline">Hide details</span>
                                    </summary>
                                    <div className="px-4 pb-4">
                                        {property.description ? <p className="mb-3 text-sm leading-relaxed text-charcoal/70">{property.description}</p> : null}
                                        <dl className="text-sm">
                                            <DefinitionRow label="Property ID" value={<span className="font-mono text-xs">{property.id}</span>} />
                                            <DefinitionRow label="Owner" value={property.ownerName || "—"} />
                                            <DefinitionRow label="Owner email" value={property.ownerEmail || "—"} />
                                            <DefinitionRow label="Type" value={propertyTypeLabel(property.propertyType) ?? "—"} />
                                            <DefinitionRow label="Sleeps up to" value={property.maxGuests ?? "—"} />
                                            <DefinitionRow
                                                label="Whole property"
                                                value={property.wholePropertyPrice !== null ? `${formatCurrency(property.wholePropertyPrice, property.currency)} / night` : "Rooms only"}
                                            />
                                            <DefinitionRow label="Created" value={property.createdAt ? formatDate(property.createdAt) : "—"} />
                                            {property.updatedAt ? <DefinitionRow label="Last updated" value={formatDateTime(property.updatedAt)} /> : null}
                                        </dl>
                                        {property.status === "PUBLISHED" ? (
                                            <Link href={`/apartments/${property.id}`} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-antique hover:text-forest">
                                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> View public page
                                            </Link>
                                        ) : null}
                                    </div>
                                </details>
                            </li>
                        );
                    })}
                </ul>
            )}
            <Pagination basePath="/super-admin/properties" page={result.data.page} totalPages={totalPages} total={total} label="Properties pages" />
        </div>
    );
}

export default function AdminPropertiesPage(props: { searchParams: SearchParams }) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <AdminPropertiesContent {...props} />
        </Suspense>
    );
}
