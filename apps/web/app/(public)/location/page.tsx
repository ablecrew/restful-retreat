import type { Metadata } from "next";
import Image from "@/components/ui/app-image";
import { Compass, Mail, MapPin, Milestone } from "lucide-react";
import { ButtonLink } from "@/components/ui/primitives";
import { heroImages, siteConfig } from "@/config/site";

export const metadata: Metadata = {
    title: "Location & arrival",
    description: "Directions to Restful Retreat in Kusa, off the Katito–Kendu Bay Road.",
};

export default function LocationPage() {
    return (
        <div className="container-page py-12 sm:py-16">
            <div className="max-w-2xl">
                <p className="eyebrow">Finding the retreat</p>
                <h1 className="mt-3 text-4xl sm:text-5xl">Kusa, off the main road</h1>
                <p className="mt-4 text-sm leading-relaxed text-charcoal/65 sm:text-base">
                    Restful Retreat is in Kusa, along the Katito–Kendu Bay Road, approximately 300
                    metres from the main road. We deliberately do not publish precise map
                    coordinates or a telephone number; email us before you travel and we will
                    share clear, confirmed directions.
                </p>
            </div>
            <div className="mt-8 overflow-hidden rounded-2xl border border-sand bg-white">
                <div className="relative aspect-[21/9]">
                    <Image src={heroImages.location} alt="The landscape around Kusa, Kisumu County" fill sizes="100vw" className="object-cover" />
                </div>
                <div className="grid gap-6 p-6 sm:grid-cols-3">
                    <div>
                        <p className="flex items-center gap-2 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-antique">
                            <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Address
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-forest">{siteConfig.location}</p>
                    </div>
                    <div>
                        <p className="flex items-center gap-2 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-antique">
                            <Milestone className="h-3.5 w-3.5" aria-hidden="true" /> Access
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-forest">
                            About 300 m from the Katito–Kendu Bay Road. Exact coordinates are not published.
                        </p>
                    </div>
                    <div>
                        <p className="flex items-center gap-2 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-antique">
                            <Compass className="h-3.5 w-3.5" aria-hidden="true" /> Before you travel
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-forest">
                            Email {siteConfig.email} with your reservation reference and we will confirm arrival arrangements.
                        </p>
                    </div>
                </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
                <a href={`mailto:${siteConfig.email}?subject=Arrival directions request`} className="inline-flex items-center gap-2 rounded-full bg-honey px-5 py-2.5 text-sm font-semibold text-forest hover:bg-honey-dark">
                    <Mail className="h-4 w-4" aria-hidden="true" /> Request directions
                </a>
                <ButtonLink href="/apartments" variant="outline">Explore apartments</ButtonLink>
            </div>
            <p className="mt-6 text-xs leading-relaxed text-charcoal/45">
                No telephone number or map pin is displayed because neither has been supplied by the owner for publication.
            </p>
        </div>
    );
}
