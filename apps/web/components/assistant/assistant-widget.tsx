"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Bot, Maximize2, MessageCircle, X } from "lucide-react";
import { AssistantChat } from "@/components/assistant/assistant-chat";

/**
 * Floating assistant launcher, available on public pages and dashboards.
 * The chat mounts only when opened, so nothing is requested until then.
 * Hidden on /assistant, which shows the full-page chat instead.
 */
export function AssistantWidget() {
    return (
        <Suspense fallback={null}>
            <Widget />
        </Suspense>
    );
}

function Widget() {
    const pathname = usePathname();
    const [open, setOpen] = useState(false);
    const launcherRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setOpen(false);
                launcherRef.current?.focus();
            }
        };
        window.addEventListener("keydown", onKey);
        panelRef.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus();
        return () => window.removeEventListener("keydown", onKey);
    }, [open]);

    if (pathname === "/assistant") return null;

    return (
        <>
            {open ? (
                <div
                    ref={panelRef}
                    role="dialog"
                    aria-modal="false"
                    aria-label="Restful Retreat assistant"
                    className="fixed bottom-20 right-4 z-[55] flex h-[min(36rem,calc(100vh-7rem))] w-[min(25rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-sand bg-white shadow-card"
                >
                    <div className="flex items-center justify-between gap-2 bg-forest px-4 py-3 text-champagne">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <Bot className="h-4 w-4 text-honey" aria-hidden="true" /> Restful Retreat assistant
                        </p>
                        <div className="flex items-center gap-1">
                            <Link href="/assistant" onClick={() => setOpen(false)} aria-label="Open full screen"
                                  className="rounded-full p-1.5 text-champagne/80 hover:bg-white/10 hover:text-champagne">
                                <Maximize2 className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            <button type="button" onClick={() => { setOpen(false); launcherRef.current?.focus(); }} aria-label="Close assistant"
                                    className="rounded-full p-1.5 text-champagne/80 hover:bg-white/10 hover:text-champagne">
                                <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>
                    </div>
                    <AssistantChat variant="widget" autoLoad onClose={() => setOpen(false)} />
                </div>
            ) : null}
            <button
                ref={launcherRef}
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                aria-label={open ? "Close assistant" : "Ask the Restful Retreat assistant"}
                className="fixed bottom-4 right-4 z-[55] inline-flex h-13 items-center gap-2 rounded-full bg-forest px-4 py-3 text-sm font-semibold text-champagne shadow-card transition hover:bg-forest-deep"
            >
                {open ? <X className="h-5 w-5" aria-hidden="true" /> : <MessageCircle className="h-5 w-5 text-honey" aria-hidden="true" />}
                <span className="hidden sm:inline">{open ? "Close" : "Ask us"}</span>
            </button>
        </>
    );
}
