import { PageSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "@/components/ui/app-image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
    ArrowRight,
    Bath,
    BedDouble,
    Check,
    Clock,
    Home,
    Mail,
    MapPin,
    Users,
} from "lucide-react";
import { AvailabilityChecker } from "@/components/property/availability-checker";
import { PropertyGallery } from "@/components/property/property-gallery";
import { Badge, ButtonLink, DefinitionRow } from "@/components/ui/primitives";
import { siteConfig } from "@/config/site";
import { serverData, settle } from "@/lib/data";
import { formatCurrency, humanizeStatus, mapsUrl, propertyTypeLabel, sanitizeIsoDate } from "@/lib/format";
import type { Room } from "@/types";

type PageProps = {
    params: Promise<{ id: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { id } = await params;
    const property = await settle(serverData.property(id), null);
    if (!property) return { title: "Apartment not found" };
    return {
        title: property.name,
        description: property.tagline ?? (property.description.slice(0, 150) || `${property.name} in ${property.location}`),
    };
}

function RoomCard({
                      room,
                      propertyId,
                      checkIn,
                      checkOut,
                  }: {
    room: Room;
    propertyId: string;
    checkIn?: string;
    checkOut?: string;
}) {
    const query = new URLSearchParams();
    if (checkIn) query.set("checkIn", checkIn);
    if (checkOut) query.set("checkOut", checkOut);
    query.set("roomId", room.id);
    return (
        <li className="overflow-hidden rounded-2xl border border-sand bg-white">
            <div className="grid gap-0 sm:grid-cols-[13rem_1fr]">
                <div className="relative aspect-[4/3] bg-sand sm:aspect-auto">
                    {room.imageUrl ? (
                        <Image
                            src={room.imageUrl}
                            alt={`${room.name} at Restful Retreat`}
                            fill
                            sizes="(min-width: 640px) 208px, 100vw"
                            className="object-cover"
                        />
                    ) : (
                        <div className="flex h-full min-h-28 items-center justify-center bg-champagne/50 text-[0.65rem] uppercase tracking-[0.2em] text-antique">
                            Photograph coming soon
                        </div>
                    )}
                </div>
                <div className="flex flex-col p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                            <h3 className="text-lg leading-snug">{room.name}</h3>
                            <p className="mt-1 flex items-center gap-1.5 text-xs text-charcoal/55">
                                <Users className="h-3.5 w-3.5 text-antique" aria-hidden="true" />
                                {room.roomType ? `${humanizeStatus(room.roomType)} · ` : ""}Sleeps {room.capacity}
                                {room.totalUnits > 1 ? ` · ${room.totalUnits} rooms` : ""}
                            </p>
                        </div>
                        <p className="font-serif text-xl text-forest">
                            {formatCurrency(room.pricePerNight, room.currency)}
                            <span className="ml-1 font-sans text-[0.65rem] font-medium text-charcoal/50">
                / night
              </span>
                        </p>
                    </div>
                    {room.description ? (
                        <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-charcoal/65">
                            {room.description}
                        </p>
                    ) : null}
                    {room.amenities.length ? (
                        <ul className="mt-3 flex flex-wrap gap-1.5">
                            {room.amenities.slice(0, 5).map((amenity) => (
                                <li key={amenity.id}>
                                    <Badge>{amenity.name}</Badge>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    <div className="mt-auto pt-4">
                        <ButtonLink
                            href={`/booking/${propertyId}?${query.toString()}`}
                            size="sm"
                            variant="secondary"
                        >
                            Reserve this room
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </ButtonLink>
                    </div>
                </div>
            </div>
        </li>
    );
}

async function ApartmentDetailContent({ params, searchParams }: PageProps) {
    const { id } = await params;
    const query = await searchParams;
    const property = await serverData.property(id);
    if (!property) notFound();

    const checkIn = sanitizeIsoDate(query.checkIn);
    const checkOut = sanitizeIsoDate(query.checkOut);
    const guestsParam = Number(Array.isArray(query.guests) ? query.guests[0] : query.guests);
    const guests = Number.isInteger(guestsParam) && guestsParam >= 1 && guestsParam <= 30 ? guestsParam : undefined;
    const bookingHref = `/booking/${property.id}${
        checkIn && checkOut ? `?checkIn=${checkIn}&checkOut=${checkOut}` : ""
    }`;

    return (
        <div className="container-page py-10 sm:py-14">
            <nav aria-label="Breadcrumb" className="text-xs text-charcoal/50">
                <ol className="flex items-center gap-2">
                    <li>
                        <Link href="/" className="hover:text-forest">
                            Home
                        </Link>
                    </li>
                    <li aria-hidden="true">/</li>
                    <li>
                        <Link href="/apartments" className="hover:text-forest">
                            Apartments
                        </Link>
                    </li>
                    <li aria-hidden="true">/</li>
                    <li className="text-forest" aria-current="page">
                        {property.name}
                    </li>
                </ol>
            </nav>

            <div className="mt-5 grid gap-8 lg:grid-cols-[1.65fr_1fr]">
                <div>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-antique">
                                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                                {property.location}
                            </p>
                            <h1 className="mt-2 text-4xl leading-tight sm:text-[2.9rem]">
                                {property.name}
                            </h1>
                            {property.tagline ? (
                                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-charcoal/65">
                                    {property.tagline}
                                </p>
                            ) : null}
                        </div>
                        <div className="text-right">
                            <p className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-charcoal/45">
                                From
                            </p>
                            <p className="font-serif text-2xl text-forest">
                                {property.fromPrice
                                    ? formatCurrency(property.fromPrice, property.currency)
                                    : "On request"}
                            </p>
                            <p className="text-[0.65rem] text-charcoal/50">per night, in KES</p>
                        </div>
                    </div>

                    <div className="mt-6">
                        <PropertyGallery
                            images={property.images}
                            hero={property.heroImage}
                            fallbackAlt={`${property.name} interior`}
                        />
                    </div>

                    <div className="mt-8 grid gap-3 sm:grid-cols-3">
                        {[
                            propertyTypeLabel(property.propertyType)
                                ? { icon: Home, label: propertyTypeLabel(property.propertyType) as string }
                                : null,
                            property.maxGuests !== null ? { icon: Users, label: `Sleeps up to ${property.maxGuests}` } : null,
                            property.bedrooms !== null
                                ? { icon: BedDouble, label: `${property.bedrooms} ${property.bedrooms === 1 ? "bedroom" : "bedrooms"}` }
                                : null,
                            property.bathrooms !== null
                                ? { icon: Bath, label: `${property.bathrooms} ${property.bathrooms === 1 ? "bathroom" : "bathrooms"}` }
                                : null,
                            property.checkInTime || property.checkOutTime
                                ? {
                                    icon: Clock,
                                    label: [property.checkInTime && `Check-in ${property.checkInTime}`, property.checkOutTime && `Check-out ${property.checkOutTime}`]
                                        .filter(Boolean)
                                        .join(" · "),
                                }
                                : null,
                        ].filter((item): item is { icon: typeof Users; label: string } => item !== null).map((item) => (
                            <div
                                key={item.label}
                                className="flex items-center gap-3 rounded-xl border border-sand bg-white px-4 py-3 text-sm text-forest"
                            >
                                <item.icon className="h-4 w-4 text-antique" aria-hidden="true" />
                                {item.label}
                            </div>
                        ))}
                    </div>

                    <section className="mt-10" aria-labelledby="about-stay">
                        <h2 id="about-stay" className="text-2xl">
                            About this stay
                        </h2>
                        <div className="mt-3 space-y-3 whitespace-pre-line text-sm leading-relaxed text-charcoal/70 sm:text-[0.95rem]">
                            {property.description}
                        </div>
                    </section>

                    {property.amenities.length ? (
                        <section className="mt-10" aria-labelledby="stay-amenities">
                            <h2 id="stay-amenities" className="text-2xl">
                                What is included
                            </h2>
                            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                                {property.amenities.map((amenity) => (
                                    <li
                                        key={amenity.id}
                                        className="flex items-center gap-2.5 rounded-lg border border-sand/70 bg-white px-3.5 py-2.5 text-sm text-forest"
                                    >
                                        <Check className="h-4 w-4 shrink-0 text-antique" aria-hidden="true" />
                                        {amenity.name}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ) : null}

                    <section className="mt-10" aria-labelledby="stay-rooms">
                        <h2 id="stay-rooms" className="text-2xl">
                            Rooms &amp; rates
                        </h2>
                        <p className="mt-1.5 text-sm text-charcoal/60">
                            Room availability is checked against live reservations.
                        </p>
                        {property.rooms.length ? (
                            <ul className="mt-5 space-y-4">
                                {property.rooms.map((room) => (
                                    <RoomCard
                                        key={room.id}
                                        room={room}
                                        propertyId={property.id}
                                        checkIn={checkIn}
                                        checkOut={checkOut}
                                    />
                                ))}
                            </ul>
                        ) : (
                            <div className="mt-4 rounded-xl border border-dashed border-sand bg-white px-4 py-8 text-center text-sm text-charcoal/60">
                                No rooms have been published for this stay yet. Please contact us
                                for current options.
                            </div>
                        )}
                    </section>

                    <section className="mt-10 rounded-2xl border border-sand bg-white p-6">
                        <h2 className="text-xl">Arrival &amp; location</h2>
                        <dl className="mt-3">
                            <DefinitionRow
                                label="Address"
                                value={[property.address, property.location].filter(Boolean).join(", ") || siteConfig.location}
                            />
                            {property.checkInTime ? <DefinitionRow label="Check-in" value={`From ${property.checkInTime}`} /> : null}
                            {property.checkOutTime ? <DefinitionRow label="Check-out" value={`By ${property.checkOutTime}`} /> : null}
                            <DefinitionRow label="Access" value="Approx. 300 m from the main road" />
                            <DefinitionRow
                                label="Enquiries"
                                value={
                                    <a href={`mailto:${siteConfig.email}`} className="underline underline-offset-4">
                                        {siteConfig.email}
                                    </a>
                                }
                            />
                        </dl>
                        {mapsUrl(property.latitude, property.longitude) ? (
                            <a
                                href={mapsUrl(property.latitude, property.longitude) as string}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-antique underline underline-offset-4 hover:text-forest"
                            >
                                View on map
                            </a>
                        ) : (
                            <p className="mt-3 text-xs leading-relaxed text-charcoal/50">
                                Email us ahead of travel for driving directions.
                            </p>
                        )}
                    </section>
                </div>

                <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
                    <div className="rounded-2xl border border-forest/15 bg-forest p-5 text-champagne">
                        <p className="text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-honey">
                            Reserve your stay
                        </p>
                        <p className="mt-2 font-serif text-2xl text-white">
                            {property.fromPrice
                                ? `${formatCurrency(property.fromPrice, property.currency)} per night`
                                : "Rates on request"}
                        </p>
                        <p className="mt-2 text-xs leading-relaxed text-champagne/70">
                            Choose a room and dates, then pay securely by card or mobile money.
                            Your reservation is held while payment is verified.
                        </p>
                        <ButtonLink href={bookingHref} className="mt-4 w-full" size="md">
                            Book this stay
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </ButtonLink>
                        <a
                            href={`mailto:${siteConfig.email}?subject=Enquiry: ${encodeURIComponent(property.name)}`}
                            className="mt-3 flex items-center justify-center gap-2 rounded-full border border-champagne/30 px-4 py-2.5 text-xs font-semibold text-champagne hover:bg-champagne/10"
                        >
                            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                            Ask a question first
                        </a>
                    </div>
                    <AvailabilityChecker
                        propertyId={property.id}
                        initialCheckIn={checkIn}
                        initialCheckOut={checkOut}
                        initialGuests={guests}
                        maxGuests={property.maxGuests}
                        offersWholeProperty={property.wholePropertyPrice !== null && property.wholePropertyPrice > 0}
                        rooms={property.rooms.map((room) => ({ id: room.id, name: room.name }))}
                    />
                </aside>
            </div>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function ApartmentDetailPage(props: Parameters<typeof ApartmentDetailContent>[0]) {
    return (
        <Suspense fallback={<PageSkeleton />}>
            <ApartmentDetailContent {...props} />
        </Suspense>
    );
}
