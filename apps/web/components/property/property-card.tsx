import Image from "@/components/ui/app-image";
import Link from "next/link";
import { Bath, BedDouble, Home, MapPin, Users } from "lucide-react";
import { formatCurrency, propertyTypeLabel } from "@/lib/format";
import type { PropertySummary } from "@/types";
import { Badge } from "@/components/ui/primitives";


export function PropertyCard({ property }: { property: PropertySummary }) {
    return (
        <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-sand bg-white shadow-soft transition-transform duration-300 hover:-translate-y-1">
            <Link href={`/apartments/${property.id}`} className="relative block aspect-[4/3] overflow-hidden">
                {property.heroImage ? (
                    <Image
                        src={property.heroImage}
                        alt={`${property.name} in ${property.location}`}
                        fill
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                ) : (
                    <span className="flex h-full w-full items-center justify-center bg-champagne/50 text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-antique">
            Photography coming soon
          </span>
                )}
                <div className="absolute inset-x-3 top-3 flex items-center justify-between">
                    <Badge tone="accent" className="bg-white/95">
                        {property.reservationType === "ROOM_ONLY" ? "Rooms available" : "Rooms & whole residence"}
                    </Badge>
                </div>
            </Link>
            <div className="flex flex-1 flex-col p-5">
                <p className="flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-antique">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {property.location}
                </p>
                <h3 className="mt-2 text-[1.35rem] leading-snug">
                    <Link href={`/apartments/${property.id}`} className="hover:text-antique">
                        {property.name}
                    </Link>
                </h3>
                {property.tagline ? (
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-charcoal/60">
                        {property.tagline}
                    </p>
                ) : null}
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-charcoal/60">
                    {propertyTypeLabel(property.propertyType) ? (
                        <span className="inline-flex items-center gap-1.5">
              <Home className="h-3.5 w-3.5 text-antique" aria-hidden="true" />
                            {propertyTypeLabel(property.propertyType)}
            </span>
                    ) : null}
                    {property.bedrooms !== null ? (
                        <span className="inline-flex items-center gap-1.5">
              <BedDouble className="h-3.5 w-3.5 text-antique" aria-hidden="true" />
                            {property.bedrooms} {property.bedrooms === 1 ? "bedroom" : "bedrooms"}
            </span>
                    ) : null}
                    {property.bathrooms !== null ? (
                        <span className="inline-flex items-center gap-1.5">
              <Bath className="h-3.5 w-3.5 text-antique" aria-hidden="true" />
                            {property.bathrooms} {property.bathrooms === 1 ? "bath" : "baths"}
            </span>
                    ) : null}
                    {property.maxGuests !== null ? (
                        <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-antique" aria-hidden="true" />
              Sleeps up to {property.maxGuests}
            </span>
                    ) : null}
                </div>
                <div className="mt-5 flex items-end justify-between border-t border-sand/80 pt-4">
                    <div>
                        <p className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-charcoal/45">
                            From
                        </p>
                        <p className="mt-0.5 font-serif text-xl text-forest">
                            {property.fromPrice
                                ? formatCurrency(property.fromPrice, property.currency)
                                : "Rate on request"}
                            <span className="ml-1 font-sans text-[0.68rem] font-medium text-charcoal/50">
                / night
              </span>
                        </p>
                    </div>
                    <Link
                        href={`/apartments/${property.id}`}
                        className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-antique underline decoration-honey decoration-2 underline-offset-4 hover:text-forest"
                    >
                        View stay
                    </Link>
                </div>
            </div>
        </article>
    );
}
