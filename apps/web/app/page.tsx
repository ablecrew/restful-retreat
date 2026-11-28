import { PublicShell } from "@/components/layout/shells";
import Image from "@/components/ui/app-image";
import Link from "next/link";
import {
  ArrowRight,
  Coffee,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trees,
  Wifi,
} from "lucide-react";
import { SearchPanel } from "@/components/property/search-panel";
import { PropertyCard } from "@/components/property/property-card";
import { Alert, Badge, ButtonLink, EmptyState, SectionHeading } from "@/components/ui/primitives";
import { heroImages, siteConfig } from "@/config/site";
import { Suspense } from "react";
import { serverData, safely } from "@/lib/data";
import { toPage } from "@/lib/api/normalize";
import type { PropertySummary } from "@/types";
import { AmenityListSkeleton, PropertyGridSkeleton } from "@/components/ui/skeletons";

function HomeContent() {
  const bookHref = "/apartments";

  return (
      <div>
        <section className="relative isolate overflow-hidden">
          <div className="absolute inset-0">
            <Image
                src={heroImages.main}
                alt="A calm, light-filled Restful Retreat living space"
                fill
                priority
                sizes="100vw"
                className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-forest/92 via-forest/70 to-forest/25" />
          </div>
          <div className="container-page relative flex min-h-[36rem] flex-col justify-end pb-10 pt-24 sm:min-h-[40rem] lg:min-h-[44rem]">
            <div className="max-w-2xl animate-fade-up text-champagne">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.32em] text-honey">
                Kusa · Katito–Kendu Bay Road
              </p>
              <h1 className="mt-5 font-serif text-[2.6rem] leading-[1.06] text-white sm:text-6xl">
                Experience Comfort.
                <br />
                Discover Your Stay.
              </h1>
              <p className="mt-5 max-w-lg text-[0.98rem] leading-relaxed text-white/80 sm:text-lg">
                Find a welcoming place to relax, unwind and feel at home.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <ButtonLink href="/apartments" size="lg">
                  Explore Apartments
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </ButtonLink>
                <Link
                    href={bookHref}
                    className="inline-flex items-center gap-2 rounded-full border border-white/35 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Book Your Stay
                </Link>
              </div>
            </div>
            <div className="mt-10 max-w-4xl">
              <SearchPanel />
            </div>
          </div>
        </section>

        <div className="container-page">
          <section className="py-16 sm:py-20" aria-labelledby="featured-heading">
            <SectionHeading
                eyebrow="The collection"
                title="Restful stays, thoughtfully kept"
                description="Every residence is published from our live accommodation records — rates, capacities and amenities shown here come directly from the property service."
                action={
                  <ButtonLink href="/apartments" variant="outline" size="md">
                    View all apartments
                  </ButtonLink>
                }
            />
            <Suspense fallback={<PropertyGridSkeleton className="mt-10" />}>
              <FeaturedStays />
            </Suspense>
          </section>

          <section className="border-y border-sand py-16 sm:py-20" aria-labelledby="about-heading">
            <div className="grid items-center gap-10 lg:grid-cols-2">
              <div className="relative aspect-[5/4] overflow-hidden rounded-2xl">
                <Image
                    src={heroImages.arrival}
                    alt="Evening light at the Restful Retreat garden entrance"
                    fill
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    className="object-cover"
                />
              </div>
              <div>
                <p className="eyebrow">A quieter kind of stay</p>
                <h2 id="about-heading" className="mt-3 text-3xl leading-tight sm:text-4xl">
                  Arrive, exhale, and let the day slow down.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-charcoal/70 sm:text-[0.95rem]">
                  Restful Retreat sits about 300 metres from the Katito–Kendu Bay
                  Road in Kusa. The setting is deliberately unhurried: mature
                  greenery, generous rooms and the kind of details that make a short
                  stay feel settled.
                </p>
                <dl className="mt-7 grid gap-5 sm:grid-cols-2">
                  {[
                    {
                      icon: Sparkles,
                      title: "Considered interiors",
                      copy: "Warm textures, natural light and space to unpack properly.",
                    },
                    {
                      icon: Trees,
                      title: "Quiet surroundings",
                      copy: "Set back from the road, with gardens for slow mornings.",
                    },
                    {
                      icon: ShieldCheck,
                      title: "Secure reservations",
                      copy: "Server-verified payments and clear booking references.",
                    },
                    {
                      icon: Coffee,
                      title: "Easy arrival",
                      copy: "Simple directions, a 300m drive from the main road.",
                    },
                  ].map((item) => (
                      <div key={item.title} className="flex gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-champagne text-antique">
                      <item.icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                        <div>
                          <dt className="text-sm font-semibold text-forest">{item.title}</dt>
                          <dd className="mt-0.5 text-xs leading-relaxed text-charcoal/60">
                            {item.copy}
                          </dd>
                        </div>
                      </div>
                  ))}
                </dl>
                <div className="mt-7">
                  <ButtonLink href="/about" variant="outline" size="md">
                    Read our story
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </ButtonLink>
                </div>
              </div>
            </div>
          </section>

          <section className="py-16 sm:py-20" aria-labelledby="amenities-heading">
            <SectionHeading
                eyebrow="In every stay"
                title="Comforts that come as standard"
                description="These are the amenities currently assigned in our accommodation records. Each apartment page lists exactly what is available in your chosen room."
                action={
                  <ButtonLink href="/amenities" variant="outline" size="md">
                    All amenities
                  </ButtonLink>
                }
            />
            <Suspense fallback={<AmenityListSkeleton />}>
              <AmenityPreview />
            </Suspense>
          </section>

          <section className="pb-16 sm:pb-20" aria-labelledby="location-heading">
            <div className="grid overflow-hidden rounded-2xl border border-sand bg-white lg:grid-cols-2">
              <div className="relative min-h-[18rem]">
                <Image
                    src={heroImages.location}
                    alt="The rural landscape around Kusa, Kisumu County"
                    fill
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    className="object-cover"
                />
              </div>
              <div className="p-8 sm:p-10">
                <p className="eyebrow">Finding us</p>
                <h2 id="location-heading" className="mt-3 text-3xl">
                  Kusa, along the Katito–Kendu Bay Road
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-charcoal/65">
                  We are approximately 300 metres from the main road. Exact
                  coordinates are not published — please contact us before you
                  travel and we will share clear arrival directions.
                </p>
                <ul className="mt-6 space-y-3 text-sm text-forest">
                  <li className="flex gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-antique" aria-hidden="true" />
                    <span>{siteConfig.location}</span>
                  </li>
                  <li className="flex gap-3">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-antique" aria-hidden="true" />
                    <a href={`mailto:${siteConfig.email}`} className="underline underline-offset-4">
                      {siteConfig.email}
                    </a>
                  </li>
                </ul>
                <div className="mt-7 flex flex-wrap gap-3">
                  <ButtonLink href="/location" size="md" variant="secondary">
                    Arrival information
                  </ButtonLink>
                  <ButtonLink href="/contact" size="md" variant="outline">
                    Contact us
                  </ButtonLink>
                </div>
              </div>
            </div>
          </section>

          <section className="mb-4 overflow-hidden rounded-2xl bg-forest px-6 py-12 text-center sm:px-12">
            <Badge tone="accent" className="bg-champagne/15 text-champagne">
              Reserve directly with us
            </Badge>
            <h2 className="mx-auto mt-5 max-w-2xl text-3xl text-white sm:text-4xl">
              Your next quiet escape is a few details away.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-champagne/75">
              Choose your dates, select a room and pay securely by card or mobile
              money. Reservations are confirmed only after payment verification.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <ButtonLink href={bookHref} size="lg">
                Book Your Stay
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </ButtonLink>
              <a
                  href={`mailto:${siteConfig.email}`}
                  className="inline-flex items-center gap-2 rounded-full border border-champagne/40 px-6 py-3.5 text-sm font-semibold text-champagne transition hover:bg-champagne/10"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                {siteConfig.email}
              </a>
            </div>
          </section>
        </div>
      </div>
  );
}

/** Live listings — request-time data, streamed behind the grid skeleton. */
async function FeaturedStays() {
  const { data: rawFeatured, failed } = await safely(
      () => serverData.properties(),
      { items: [], page: 1, pageSize: 3, total: 0, totalPages: 1 },
  );
  const featured = toPage<PropertySummary>(rawFeatured, "GET /properties");
  if (failed) {
    return (
        <div className="mt-10">
          <Alert tone="warning" title="Live availability is temporarily unreachable">
            We could not load our apartments just now. Please try again shortly, or email{" "}
            {siteConfig.email} and our team will help with your stay.
          </Alert>
        </div>
    );
  }
  return (
      <>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.items.slice(0, 3).map((property) => (
              <PropertyCard key={property.id} property={property} />
          ))}
        </div>
        {featured.items.length === 0 ? (
            <div className="mt-10">
              <EmptyState
                  title="No apartments are published yet"
                  description="Our collection is being prepared. Leave us your dates and we will let you know as soon as a residence is available to book."
                  action={
                    <ButtonLink href="/contact">
                      Enquire about your stay
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </ButtonLink>
                  }
              />
            </div>
        ) : null}
      </>
  );
}

/** Amenity catalogue preview — request-time data. */
async function AmenityPreview() {
  const { data: amenities } = await safely(() => serverData.amenities(), []);
  const amenityPreview = amenities.slice(0, 8);
  if (amenityPreview.length === 0) {
    return (
        <p className="mt-10 rounded-xl border border-dashed border-sand bg-white px-4 py-6 text-sm text-charcoal/60">
          The amenity catalogue is being curated. Ask us about specific requirements when you
          enquire.
        </p>
    );
  }
  return (
      <>
        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {amenityPreview.map((amenity) => (
              <li
                  key={amenity.id}
                  className="flex items-center gap-3 rounded-xl border border-sand bg-white px-4 py-3.5"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ivory text-antique">
                  <Wifi className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-sm font-medium text-forest">{amenity.name}</span>
              </li>
          ))}
        </ul>
      </>
  );
}

export default function HomePage() {
  return (
      <PublicShell>
        <HomeContent />
      </PublicShell>
  );
}
