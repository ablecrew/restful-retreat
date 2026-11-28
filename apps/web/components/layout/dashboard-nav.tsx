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
            className="flex gap-1 overflow-x-auto rounded-2xl border border-sand bg-white p-2 lg:sticky lg:top-6 lg:flex-col lg:overflow-visible"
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

    // On narrow screens the tabs scroll horizontally: keep the current one in view.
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
                            "relative shrink-0 rounded-xl px-3 py-2 text-sm font-medium transition",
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
