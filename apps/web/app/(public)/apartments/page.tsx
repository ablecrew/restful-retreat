import type { Metadata } from "next";
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { PropertyCard } from "@/components/property/property-card";
import {
    Alert,
    Badge,
    Button,
    ButtonLink,
    EmptyState,
    Field,
    Input,
    Select,
} from "@/components/ui/primitives";
import { Suspense } from "react";
import { serverData, safely } from "@/lib/data";
import { toPage } from "@/lib/api/normalize";
import { ListingResultsSkeleton } from "@/components/ui/skeletons";
import type { PropertySummary } from "@/types";
import { formatDate, sanitizeIsoDate } from "@/lib/format";

export const metadata: Metadata = {
    title: "Apartments",
    description:
        "Browse published Restful Retreat apartments in Kusa, with live room rates, capacity and amenities.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
    if (Array.isArray(value)) return value[0] ?? "";
    return value ?? "";
}

async function ApartmentsResults({ searchParams }: { searchParams: SearchParams }) {
    const params = await searchParams;
    const q = first(params.q).trim();
    const guests = Number(first(params.guests)) || undefined;
    const minPrice = Number(first(params.minPrice)) || undefined;
    const maxPrice = Number(first(params.maxPrice)) || undefined;
    const sortRaw = first(params.sort);
    const sort =
        sortRaw === "price_asc" || sortRaw === "price_desc" ? sortRaw : "newest";
    const page = Number(first(params.page)) || 1;
    // URL values are untrusted: only valid YYYY-MM-DD dates are used.
    const checkIn = sanitizeIsoDate(params.checkIn) ?? "";
    const checkOut = sanitizeIsoDate(params.checkOut) ?? "";

    const { data: rawResult, failed } = await safely(
        () =>
            serverData.properties({
                q: q || undefined,
                guests,
                minPrice,
                maxPrice,
                sort,
                page,
                pageSize: 9,
            }),
        { items: [], page: 1, pageSize: 9, total: 0, totalPages: 1 },
    );
    const result = toPage<PropertySummary>(rawResult, "GET /properties", undefined, { page, pageSize: 9 });

    const buildPageHref = (target: number) => {
        const next = new URLSearchParams();
        if (q) next.set("q", q);
        if (guests) next.set("guests", String(guests));
        if (minPrice) next.set("minPrice", String(minPrice));
        if (maxPrice) next.set("maxPrice", String(maxPrice));
        if (sort !== "newest") next.set("sort", sort);
        if (checkIn) next.set("checkIn", checkIn);
        if (checkOut) next.set("checkOut", checkOut);
        next.set("page", String(target));
        return `/apartments?${next.toString()}`;
    };

    return (
        <>

            {checkIn && checkOut ? (
                <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-forest/70">
                    <Badge tone="accent">
                        Dates {formatDate(checkIn)} – {formatDate(checkOut)}
                    </Badge>
                    <span>
            Dates are carried into each stay for a live availability check. The
            listing itself is not filtered by date.
          </span>
                </div>
            ) : null}

            <form
                method="get"
                action="/apartments"
                className="mt-8 rounded-2xl border border-sand bg-white p-4 sm:p-5"
                aria-label="Filter apartments"
            >
                {checkIn ? <input type="hidden" name="checkIn" value={checkIn} /> : null}
                {checkOut ? <input type="hidden" name="checkOut" value={checkOut} /> : null}
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-antique">
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    Refine
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
                    <Field label="Search" htmlFor="filter-q" className="lg:col-span-2">
                        <Input
                            id="filter-q"
                            name="q"
                            defaultValue={q}
                            placeholder="Name, location or description"
                        />
                    </Field>
                    <Field label="Guests" htmlFor="filter-guests">
                        <Select id="filter-guests" name="guests" defaultValue={guests ?? ""}>
                            <option value="">Any</option>
                            {[1, 2, 3, 4, 5, 6, 8].map((count) => (
                                <option key={count} value={count}>
                                    {count}+
                                </option>
                            ))}
                        </Select>
                    </Field>
                    <Field label="Nightly range (KES)" htmlFor="filter-min">
                        <div className="flex gap-2">
                            <Input
                                id="filter-min"
                                name="minPrice"
                                type="number"
                                min={0}
                                placeholder="Min"
                                defaultValue={minPrice ?? ""}
                            />
                            <Input
                                name="maxPrice"
                                type="number"
                                min={0}
                                placeholder="Max"
                                defaultValue={maxPrice ?? ""}
                                aria-label="Maximum nightly price"
                            />
                        </div>
                    </Field>
                    <Field label="Sort" htmlFor="filter-sort">
                        <Select id="filter-sort" name="sort" defaultValue={sort}>
                            <option value="newest">Newest first</option>
                            <option value="price_asc">Price: low to high</option>
                            <option value="price_desc">Price: high to low</option>
                        </Select>
                    </Field>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Button type="submit">Apply filters</Button>
                    <Link
                        href="/apartments"
                        className="text-xs font-semibold uppercase tracking-[0.14em] text-forest/60 underline underline-offset-4 hover:text-forest"
                    >
                        Reset
                    </Link>
                </div>
            </form>

            <div className="mt-8 flex items-center justify-between">
                <p className="text-sm text-charcoal/60" aria-live="polite">
                    {result.total} {result.total === 1 ? "stay" : "stays"} published
                </p>
                <p className="text-xs text-charcoal/45">
                    Page {result.page} of {result.totalPages}
                </p>
            </div>

            {failed ? (
                <div className="mt-6">
                    <Alert tone="warning" title="We could not load the collection">
                        The accommodation service did not respond. Please refresh, or contact
                        us and we will assist directly.
                    </Alert>
                </div>
            ) : null}

            {result.items.length ? (
                <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {result.items.map((property) => (
                        <PropertyCard key={property.id} property={property} />
                    ))}
                </div>
            ) : (
                <div className="mt-6">
                    <EmptyState
                        title={failed ? "Collection unavailable" : "No stays match those filters"}
                        description={
                            failed
                                ? "Our records could not be reached just now. Try again shortly, or send us an email and we will help personally."
                                : "Try widening your nightly range or reducing the guest count. If you have specific dates in mind, send us a note and we will suggest an alternative."
                        }
                        action={
                            <div className="flex flex-wrap justify-center gap-3">
                                <ButtonLink href="/apartments" variant="secondary">
                                    Clear filters
                                </ButtonLink>
                                <ButtonLink href="/contact" variant="outline">
                                    Contact our team
                                </ButtonLink>
                            </div>
                        }
                    />
                </div>
            )}

            {result.totalPages > 1 ? (
                <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-2">
                    {Array.from({ length: result.totalPages }, (_, index) => index + 1).map(
                        (target) => (
                            <Link
                                key={target}
                                href={buildPageHref(target)}
                                aria-current={target === result.page ? "page" : undefined}
                                className={`inline-flex h-9 w-9 items-center justify-center rounded-full border text-sm font-semibold transition ${
                                    target === result.page
                                        ? "border-forest bg-forest text-white"
                                        : "border-sand bg-white text-forest hover:border-forest/40"
                                }`}
                            >
                                {target}
                            </Link>
                        ),
                    )}
                </nav>
            ) : null}
        </>
    );
}

/**
 * Static shell: heading ships instantly (also on client navigation). Filters
 * and results depend on searchParams + live backend data, so they stream in.
 */
export default function ApartmentsPage({ searchParams }: { searchParams: SearchParams }) {
    return (
        <div className="container-page py-12 sm:py-16">
            <div className="max-w-2xl">
                <p className="eyebrow">The collection</p>
                <h1 className="mt-3 text-4xl leading-tight sm:text-5xl">
                    Apartments for slower days
                </h1>
                <p className="mt-4 text-sm leading-relaxed text-charcoal/65 sm:text-base">
                    Every rate, capacity and amenity below is read from our published
                    accommodation records. Availability is validated by the reservation
                    service when you continue to booking.
                </p>
            </div>
            <Suspense fallback={<ListingResultsSkeleton />}>
                <ApartmentsResults searchParams={searchParams} />
            </Suspense>
        </div>
    );
}
