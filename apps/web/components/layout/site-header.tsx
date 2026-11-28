"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { buttonClasses, cx } from "@/components/ui/primitives";
import { mainNav, siteConfig } from "@/config/site";
import { activeNavHref } from "@/lib/nav";

/**
 * Static header chrome. Session-dependent links arrive as server-rendered
 * slots (`desktopAccount`, `mobileAccount`) streamed behind <Suspense>.
 */
export function SiteHeader({
                               desktopAccount,
                               mobileAccount,
                           }: {
    desktopAccount: ReactNode;
    mobileAccount: ReactNode;
}) {
    const [open, setOpen] = useState(false);

    // Close the mobile menu whenever a link inside it is followed.
    const closeOnLink = (event: React.MouseEvent<HTMLElement>) => {
        if ((event.target as HTMLElement).closest("a")) setOpen(false);
    };

    return (
        <header className="sticky top-0 z-50 border-b border-sand/70 bg-ivory/95 backdrop-blur">
            <div className="hidden border-b border-sand/60 md:block">
                <div className="container-page flex items-center justify-between py-1.5 text-[0.66rem] uppercase tracking-[0.18em] text-forest/60">
                    <p>{siteConfig.shortLocation}</p>
                    <div className="flex items-center gap-5">
                        <a href={`mailto:${siteConfig.email}`} className="hover:text-antique">
                            {siteConfig.email}
                        </a>
                        <span className="text-antique">Kusa · Katito–Kendu Bay Road</span>
                    </div>
                </div>
            </div>
            <div className="container-page flex h-[4.5rem] items-center justify-between gap-4">
                <Logo priority />
                <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
                    {/* usePathname() is request data on dynamic routes, so it streams in its own boundary. */}
                    <Suspense fallback={<MainNavLinks pathname={null} />}>
                        <ActiveMainNavLinks />
                    </Suspense>
                </nav>
                <div className="hidden items-center gap-2 lg:flex">
                    {desktopAccount}
                    <Link href="/apartments" className={buttonClasses("primary", "sm")}>
                        Book your stay
                    </Link>
                </div>
                <button
                    type="button"
                    onClick={() => setOpen((value) => !value)}
                    aria-expanded={open}
                    aria-controls="mobile-menu"
                    aria-label={open ? "Close navigation" : "Open navigation"}
                    className="rounded-full border border-sand p-2.5 text-forest lg:hidden"
                >
                    {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
            </div>

            <div id="mobile-menu" hidden={!open} className="border-t border-sand bg-ivory lg:hidden">
                <nav
                    aria-label="Mobile"
                    onClickCapture={closeOnLink}
                    className="container-page flex flex-col gap-1 py-4"
                >
                    {mainNav.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className="rounded-lg px-3 py-2.5 text-sm font-medium text-forest hover:bg-white"
                        >
                            {item.label}
                        </Link>
                    ))}
                    <div className="my-2 hairline" />
                    {mobileAccount}
                    <Link href="/apartments" className={buttonClasses("primary", "md", "mt-3 w-full")}>
                        Book your stay
                    </Link>
                </nav>
            </div>
        </header>
    );
}

function ActiveMainNavLinks() {
    return <MainNavLinks pathname={usePathname()} />;
}

function MainNavLinks({ pathname }: { pathname: string | null }) {
    return (
        <>
            {mainNav.map((item) => {
                const active = item.href === activeNavHref(pathname, mainNav.map((entry) => entry.href));
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cx(
                            "rounded-full px-3 py-2 text-[0.82rem] font-medium transition-colors",
                            active ? "text-antique" : "text-forest/75 hover:text-forest",
                        )}
                    >
                        {item.label}
                    </Link>
                );
            })}
        </>
    );
}
