import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { ContactForm } from "@/components/contact/contact-form";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
    title: "Contact",
    description: "Contact Restful Retreat about a stay, an existing reservation or a payment.",
};

export default function ContactPage() {
    return (
        <div className="container-page py-12 sm:py-16">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr]">
                <div>
                    <p className="eyebrow">Get in touch</p>
                    <h1 className="mt-3 text-4xl sm:text-5xl">We would be glad to help</h1>
                    <p className="mt-4 text-sm leading-relaxed text-charcoal/65 sm:text-base">
                        For arrival directions, availability questions, existing reservations or payment
                        queries, send us a message using the form. Include your reservation reference where you have one.
                    </p>
                    <ul className="mt-7 space-y-4 text-sm">
                        <li className="flex gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-champagne text-antique">
                <Mail className="h-4 w-4" aria-hidden="true" />
              </span>
                            <span>
                <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-antique">Email</span>
                <a href={`mailto:${siteConfig.email}`} className="text-forest underline underline-offset-4">{siteConfig.email}</a>
              </span>
                        </li>
                        <li className="flex gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-champagne text-antique">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </span>
                            <span>
                <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-antique">Location</span>
                <span className="text-forest">{siteConfig.location}</span>
              </span>
                        </li>
                        <li className="flex gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-champagne text-antique">
                <Phone className="h-4 w-4" aria-hidden="true" />
              </span>
                            <span>
                <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-antique">Phone / WhatsApp</span>
                <a href={`tel:${siteConfig.phone}`} className="text-forest underline underline-offset-4">{siteConfig.phone}</a>
                <a href={`https://wa.me/${siteConfig.phone.replace(/\D/g, "")}`} className="ml-2 text-forest underline underline-offset-4">WhatsApp</a>
              </span>
                        </li>
                        <li className="flex gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-champagne text-antique">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
                            <span>
                <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-antique">Response</span>
                <span className="text-forest">{siteConfig.responseTime}</span>
              </span>
                        </li>
                    </ul>
                </div>

                <ContactForm />
            </div>
        </div>
    );
}
