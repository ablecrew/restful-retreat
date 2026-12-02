"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { cx } from "@/components/ui/primitives";
import { activeNavHref } from "@/lib/nav";

type NavItem = { href: string; label: string };

/**
 * Dashboard tabs (guest, owner, admin). The current tab is highlighted and
 * marked aria-current="page". usePathname is request data on dynamic routes,
 * so the highlighted version streams inside its own Suspense boundary with a
 * plain list as the fallback.
 */
export function DashboardNav({ items, label }: { items: NavItem[]; label: string }) {
    const isGuest = label.toLowerCase() === "guest account";
    const isAdministration = label.toLowerCase() === "administration";
    const useGrid = isGuest || isAdministration;

    return (
        <nav
            aria-label={label}
            className={cx(
                "self-start rounded-2xl border border-sand bg-white p-2 shadow-sm lg:flex lg:flex-col lg:overflow-visible lg:shadow-none",
                !isGuest && "sticky top-0 z-30 lg:top-6",
                useGrid
                    ? "grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1"
                    : "flex gap-1 overflow-x-auto lg:overflow-visible",
            )}
        >
            <Suspense fallback={<NavLinks items={items} active={null} grid={useGrid} />}>
                <ActiveNavLinks items={items} grid={useGrid} />
            </Suspense>
        </nav>
    );
}

function ActiveNavLinks({ items, grid }: { items: NavItem[]; grid: boolean }) {
    const pathname = usePathname();
    return <NavLinks items={items} active={activeNavHref(pathname, items.map((item) => item.href))} grid={grid} />;
}

function NavLinks({ items, active, grid }: { items: NavItem[]; active: string | null; grid: boolean }) {
    const activeRef = useRef<HTMLAnchorElement>(null);

    // Keep the active item visible when navigating between dashboard sections.
    useEffect(() => {
        // Guest navigation is fully visible in its responsive grid, so it does
        // not need automatic scrolling that could move the phone viewport.
        if (!grid) activeRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
    }, [active, grid]);

    return (
        <>
            {items.map((item) => {
                const current = item.href === active;
                return (
                    <Link
                        key={item.href}
                        ref={current ? activeRef : undefined}
                        href={item.href}
                        aria-current={current ? "page" : undefined}
                        className={cx(
                            "relative min-w-0 rounded-xl px-3 py-2 text-sm font-medium leading-snug transition [overflow-wrap:anywhere]",
                            grid ? "w-full text-left" : "shrink-0 text-left",
                            current
                                ? "bg-forest text-champagne shadow-soft lg:pl-4 lg:before:absolute lg:before:inset-y-2 lg:before:left-1.5 lg:before:w-1 lg:before:rounded-full lg:before:bg-honey"
                                : "text-forest/70 hover:bg-ivory hover:text-forest",
                        )}
                    >
                        {item.label}
                    </Link>
                );
            })}
        </>
    );
}
