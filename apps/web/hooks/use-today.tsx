"use client";

import { useSyncExternalStore } from "react";
import { todayIso } from "@/lib/format";

const subscribe = () => () => undefined;

/**
 * Today's date (YYYY-MM-DD) on the client, `null` during server prerender.
 * Cache Components forbids reading the current time while building the static
 * shell, so date defaults are filled in after hydration instead.
 */
export function useToday(): string | null {
    return useSyncExternalStore(subscribe, todayIso, () => null);
}
