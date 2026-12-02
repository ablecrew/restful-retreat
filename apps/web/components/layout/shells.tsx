import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { LogOut, ExternalLink } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { buttonClasses, cx } from "@/components/ui/primitives";
import type { PublicUser } from "@/types";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { DashboardNav } from "@/components/layout/dashboard-nav";
import { AssistantWidget } from "@/components/assistant/assistant-widget";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { HeaderAccount, HeaderAccountFallback } from "@/components/layout/header-account";

export function PublicShell({ children }: { children: ReactNode }) {
    return (
        <div className="flex min-h-screen flex-col">
            <SiteHeader
                desktopAccount={
                    <Suspense fallback={<HeaderAccountFallback variant="desktop" />}>
                        <HeaderAccount variant="desktop" />
                    </Suspense>
                }
                mobileAccount={
                    <Suspense fallback={<HeaderAccountFallback variant="mobile" />}>
                        <HeaderAccount variant="mobile" />
                    </Suspense>
                }
            />
            <main id="main-content" className="flex-1">
                {children}
            </main>
            <SiteFooter />
            <AssistantWidget />
        </div>
    );
}

export function DashboardShell({
                                   user,
                                   title,
                                   description,
                                   nav,
                                   children,
                                   eyebrow,
                               }: {
    user: PublicUser;
    title: string;
    description?: string;
    nav: { href: string; label: string }[];
    children: ReactNode;
    eyebrow: string;
}) {
    return (
        <div className="min-h-screen bg-ivory">
            <header className="border-b border-sand bg-white">
                <div className="container-page flex min-h-[4.5rem] flex-wrap items-center justify-between gap-2 py-2 sm:h-[4.5rem] sm:flex-nowrap sm:py-0">
                    <div className="flex min-w-0 items-center gap-2 sm:gap-5">
                        <Logo className="max-w-[9rem] overflow-hidden sm:max-w-none" />
                        <span className="hidden h-6 w-px bg-sand sm:block" />
                        <span className="hidden text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-antique sm:block">
              {eyebrow}
            </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                        <Link
                            href="/"
                            className="hidden items-center gap-1.5 text-xs font-semibold text-forest/65 hover:text-forest sm:flex"
                        >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            Visit website
                        </Link>
                        <span className="hidden text-xs text-charcoal/60 md:inline">{user.email}</span>
                        <SignOutButton />
                    </div>
                </div>
            </header>

            <div className="container-page min-w-0 py-6 sm:py-8 lg:py-10">
                <div className="grid min-w-0 gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
                    <div className="min-w-0">
                        <DashboardNav items={nav} label={eyebrow} />
                        <div className="mt-4 hidden rounded-2xl border border-sand bg-white p-4 lg:block">
                            <p className="text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-antique">
                                Signed in as
                            </p>
                            <p className="mt-2 truncate text-sm font-semibold text-forest">{user.fullName}</p>
                            <p className="truncate text-xs text-charcoal/55">{user.email}</p>
                            <p className="mt-3 inline-flex rounded-full bg-champagne px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-antique">
                                {user.roles.join(" · ")}
                            </p>
                        </div>
                    </div>
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                        <div className="mb-6 min-w-0">
                            <h1 className="break-words text-2xl sm:text-[2.15rem]">{title}</h1>
                            {description ? (
                                <p className="mt-2 max-w-2xl break-words text-sm leading-relaxed text-charcoal/65">
                                    {description}
                                </p>
                            ) : null}
                        </div>
                        {children}
                    </div>
                </div>
            </div>
            <AssistantWidget />
        </div>
    );
}

export function SignOutLink() {
    return (
        <Link href="/login" className={buttonClasses("outline", "sm", "gap-1.5")}>
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign in
        </Link>
    );
}
