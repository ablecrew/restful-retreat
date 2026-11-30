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
    return (
        <nav
            aria-label={label}
            className={cx(
                "sticky top-0 z-50 self-start max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-2xl border border-sand bg-white p-2 shadow-md lg:top-4 lg:flex lg:flex-col lg:shadow-none",
                label.toLowerCase() === "administration"
                    ? "grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1"
                    : "flex gap-1 overflow-x-auto lg:overflow-visible",
            )}
        >
            <Suspense fallback={<NavLinks items={items} active={null} />}>
                <ActiveNavLinks items={items} />
            </Suspense>
        </nav>
    );
}

function ActiveNavLinks({ items }: { items: NavItem[] }) {
    const pathname = usePathname();
    return <NavLinks items={items} active={activeNavHref(pathname, items.map((item) => item.href))} />;
}

function NavLinks({ items, active }: { items: NavItem[]; active: string | null }) {
    const activeRef = useRef<HTMLAnchorElement>(null);

    // Keep the active item visible when navigating between dashboard sections.
    useEffect(() => {
        activeRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
    }, [active]);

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
                            "relative min-w-0 rounded-xl px-3 py-2 text-left text-sm font-medium leading-snug transition [overflow-wrap:anywhere]",
                            "shrink-0",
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
