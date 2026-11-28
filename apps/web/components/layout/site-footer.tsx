import Link from "next/link";
import { cacheLife } from "next/cache";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { legalLinks, mainNav, siteConfig } from "@/config/site";

/**
 * Cache Components: reading the current time during prerender must be cached.
 * The year is part of the static shell and refreshed daily.
 */
async function CopyrightYear() {
    "use cache";
    cacheLife("days");
    return <>{new Date().getFullYear()}</>;
}

export function SiteFooter() {
    return (
        <footer className="mt-20 bg-forest text-champagne/85">
            <div className="container-page py-14">
                <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
                    <div>
                        <Logo surface="dark" size="lg" />
                        <p className="mt-4 max-w-xs text-sm leading-relaxed text-champagne/70">
                            A quiet collection of considered apartments in Kusa, created for
                            unhurried stays and slow mornings.
                        </p>
                    </div>
                    <div>
                        <h2 className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-honey">
                            Explore
                        </h2>
                        <ul className="mt-4 space-y-2.5 text-sm">
                            {mainNav.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} className="text-champagne/75 hover:text-champagne">
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                            <li>
                                <Link href="/account" className="text-champagne/75 hover:text-champagne">
                                    My account
                                </Link>
                            </li>
                            <li>
                                <Link href="/assistant" className="text-champagne/75 hover:text-champagne">
                                    Ask the assistant
                                </Link>
                            </li>
                        </ul>
                    </div>
                    <div>
                        <h2 className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-honey">
                            Policies
                        </h2>
                        <ul className="mt-4 space-y-2.5 text-sm">
                            {legalLinks.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} className="text-champagne/75 hover:text-champagne">
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div>
                        <h2 className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-honey">
                            Visit
                        </h2>
                        <ul className="mt-4 space-y-3 text-sm text-champagne/75">
                            <li className="flex gap-2.5">
                                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-honey" aria-hidden="true" />
                                <span>{siteConfig.location}</span>
                            </li>
                            <li className="flex gap-2.5">
                                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-honey" aria-hidden="true" />
                                <a href={`mailto:${siteConfig.email}`} className="hover:text-champagne">
                                    {siteConfig.email}
                                </a>
                            </li>
                            <li className="flex gap-2.5">
                                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-honey" aria-hidden="true" />
                                <a href={`tel:${siteConfig.phone}`} className="hover:text-champagne">
                                    {siteConfig.phone}
                                </a>
                            </li>
                            <li className="flex gap-2.5">
                                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-honey" aria-hidden="true" />
                                <span>{siteConfig.responseTime}</span>
                            </li>
                        </ul>
                    </div>
                </div>
                <div className="mt-12 border-t border-champagne/15 pt-6 text-xs text-champagne/55">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <p>
                            © <CopyrightYear /> Restful Retreat. All rights reserved. Rates are quoted in
                            Kenyan Shillings (KES) from live accommodation records.
                        </p>
                        <p>
                            Card payments by Paystack · Mobile money by Paystack &amp; M-Pesa.
                            Payment confirmation is always verified server-side.
                        </p>
                    </div>
                </div>
            </div>
        </footer>
    );
}
