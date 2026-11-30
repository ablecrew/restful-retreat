import type { Metadata } from "next";
import Image from "@/components/ui/app-image";
import { ButtonLink } from "@/components/ui/primitives";
import { heroImages, siteConfig } from "@/config/site";

export const metadata: Metadata = {
    title: "About",
    description: "The story and hosting philosophy behind Restful Retreat in Kusa, Kenya.",
};

export default function AboutPage() {
    return (
        <div className="container-page py-12 sm:py-16">
            <div className="max-w-3xl">
                <p className="eyebrow">Our story</p>
                <h1 className="mt-3 text-4xl leading-tight sm:text-5xl">
                    A small collection of stays, kept with care.
                </h1>
                <p className="mt-5 text-sm leading-relaxed text-charcoal/70 sm:text-base">
                    Restful Retreat began with a simple idea: that a good stay should feel
                    unhurried. Our apartments sit in Kusa, along the Katito–Kendu Bay Road,
                    about 300 metres from the main road — close enough to be convenient,
                    far enough to feel quiet.
                </p>
            </div>

            <div className="mt-10 grid gap-8 lg:grid-cols-2">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
                    <Image src={heroImages.about} alt="The living space at Restful Retreat" fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" />
                </div>
                <div className="space-y-4 text-sm leading-relaxed text-charcoal/70">
                    <p>
                        We host guests who are travelling for work, returning to family, or
                        simply looking for a few slower days away from the city. The houses are
                        furnished to be lived in rather than photographed: comfortable beds,
                        proper kitchens, generous light and places to sit with a book.
                    </p>
                    <p>
                        Every listing on this website is published from our live accommodation
                        records. What you see — the room names, the capacities, the nightly rates
                        in Kenyan Shillings and the amenities assigned to each space — is what our
                        team maintains, not a static brochure.
                    </p>
                    <p>
                        We keep the booking process equally direct: choose a room and dates, see
                        the total before you commit, and pay by card or mobile money. A reservation
                        is only confirmed once payment has been verified on our server.
                    </p>
                    <div className="rounded-xl border border-sand bg-white p-4">
                        <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-antique">
                            Where to find us
                        </p>
                        <p className="mt-1.5 text-sm text-forest">{siteConfig.location}</p>
                        <p className="mt-1 text-xs text-charcoal/55">
                            We do not publish precise coordinates. Email us before travelling and we
                            will send clear directions.
                        </p>
                    </div>
                </div>
            </div>


            <section className="mt-16 grid items-center gap-8 rounded-3xl border border-sand bg-white p-5 shadow-sm sm:p-8 lg:grid-cols-[0.85fr_1.15fr]">
                <div className="relative mx-auto w-full max-w-sm">
                    <div className="absolute -inset-2 rounded-3xl border border-antique/40" />

                    <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-sand">
                        <Image
                            src="/images/james-juma-ombago.jpeg"
                            alt="James Juma Ombago, Founder and CEO of Restful Retreat Kusa"
                            fill
                            sizes="(min-width: 1024px) 40vw, 100vw"
                            className="object-cover"
                        />
                    </div>

                    <div className="relative -mt-7 mx-4 rounded-xl border border-sand bg-white p-4 shadow-lg">
                        <h3 className="text-lg font-semibold text-forest">
                            James Juma Ombago
                        </h3>
                        <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-antique">
                            Founder & CEO
                        </p>
                    </div>
                </div>

                <div className="space-y-5">
                    <div>
                        <p className="eyebrow">Leadership & vision</p>
                        <h2 className="mt-3 text-3xl leading-tight sm:text-4xl">
                            Meet the Founder
                        </h2>
                    </div>

                    <div className="space-y-4 text-sm leading-relaxed text-charcoal/70 sm:text-base">
                        <p>
                            James Juma Ombago is a hospitality entrepreneur and the
                            Founder and Chief Executive Officer of Restful Retreat Kusa,
                            located 300 metres off the Katito - Kendu Bay road.
                        </p>

                        <p>
                            Under his leadership, Restful Retreat Kusa has grown into a
                            preferred destination for travelers, families, corporates
                            and local communities seeking comfort and tranquility.
                            The retreat offers fully furnished AirBnBs, a restaurant
                            serving quality meals, and versatile outdoor and indoor
                            spaces for meetings, conferences, birthdays, weddings
                            and other social events.
                        </p>

                        <p>
                            Driven by a passion for hospitality and community
                            development, James is committed to creating a welcoming
                            environment where guests can rest, recharge and create
                            memorable experiences. His hands-on leadership style
                            focuses on excellent customer service, cleanliness,
                            affordability and a true home-away-from-home feeling.
                        </p>

                        <p>
                            James continues to expand Restful Retreat Kusa as a hub
                            for relaxation, business and celebration in the
                            Katito - Kendu Bay region.
                        </p>
                    </div>
                </div>
            </section>


            <section className="mt-14 grid gap-6 sm:grid-cols-3">
                {[
                    { title: "Quiet by design", copy: "A setting away from the road, with gardens and space between rooms." },
                    { title: "Considered comfort", copy: "Well-kept interiors, reliable water and power, and the essentials done properly." },
                    { title: "Straightforward hosting", copy: "Clear rates, verified payments and a real person answering your email." },
                ].map((value) => (
                    <div key={value.title} className="rounded-2xl border border-sand bg-white p-5">
                        <h2 className="text-lg">{value.title}</h2>
                        <p className="mt-2 text-sm leading-relaxed text-charcoal/65">{value.copy}</p>
                    </div>
                ))}
            </section>

            <div className="mt-12 flex flex-wrap gap-3">
                <ButtonLink href="/apartments">Explore apartments</ButtonLink>
                <ButtonLink href="/contact" variant="outline">Talk to us</ButtonLink>
            </div>
        </div>
    );
}
