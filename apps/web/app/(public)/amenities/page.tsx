import { PageSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Check } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui/primitives";
import { serverData, safely } from "@/lib/data";

export const metadata: Metadata = {
    title: "Amenities",
    description: "The amenity catalogue maintained for Restful Retreat apartments and rooms.",
};

async function AmenitiesContent() {
    const { data: amenities, failed } = await safely(() => serverData.amenities(), []);
    const grouped = amenities.reduce<Record<string, typeof amenities>>((groups, amenity) => {
        const key = amenity.category || "GENERAL";
        groups[key] = [...(groups[key] ?? []), amenity];
        return groups;
    }, {});

    return (
        <div className="container-page py-12 sm:py-16">
            <div className="max-w-2xl">
                <p className="eyebrow">In the stays</p>
                <h1 className="mt-3 text-4xl sm:text-5xl">Amenities, as listed</h1>
                <p className="mt-4 text-sm leading-relaxed text-charcoal/65 sm:text-base">
                    This catalogue is maintained by our team and assigned to individual properties
                    and rooms. Each apartment page shows exactly what is available in your chosen
                    space — we do not display invented extras.
                </p>
            </div>

            {failed ? (
                <div className="mt-8">
                    <EmptyState title="The catalogue is unavailable" description="We could not reach the amenity catalogue just now. Please try again shortly, or email us with your requirements." action={<ButtonLink href="/contact" variant="outline">Contact us</ButtonLink>} />
                </div>
            ) : amenities.length === 0 ? (
                <div className="mt-8">
                    <EmptyState title="Catalogue being prepared" description="No amenities have been added yet. Email us and we will confirm what your chosen apartment includes." action={<ButtonLink href="/contact">Ask about a stay</ButtonLink>} />
                </div>
            ) : (
                <div className="mt-10 space-y-8">
                    {Object.entries(grouped).map(([category, entries]) => (
                        <section key={category} aria-labelledby={`category-${category}`}>
                            <h2 id={`category-${category}`} className="text-xl capitalize">
                                {category.toLowerCase()}
                            </h2>
                            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                {entries.map((amenity) => (
                                    <li key={amenity.id} className="flex items-start gap-2.5 rounded-xl border border-sand bg-white px-4 py-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-champagne text-antique">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                                        <div>
                                            <p className="text-sm font-medium text-forest">{amenity.name}</p>
                                            {amenity.description ? <p className="text-xs text-charcoal/55">{amenity.description}</p> : null}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
            )}
            <p className="mt-8 rounded-xl border border-sand bg-white px-4 py-3 text-xs leading-relaxed text-charcoal/55">
                Amenity assignments are managed through the platform. If something you need is not
                listed for a particular room, ask us before booking.
            </p>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function AmenitiesPage() {
    return (
        <Suspense fallback={<PageSkeleton />}>
            <AmenitiesContent />
        </Suspense>
    );
}
