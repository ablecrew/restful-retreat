/**
 * Image host configuration — shared by next.config.ts and <AppImage>.
 *
 * - Local files in /public (brand photography, logo) need no configuration.
 * - Listing photos come from the backend. Supabase Storage is allowed by
 *   default; add other hosts (e.g. a CDN) with NEXT_PUBLIC_IMAGE_HOSTS.
 * - Any other host still renders (unoptimized) instead of crashing the page.
 *
 * NEXT_PUBLIC_ so the same list is inlined into client components.
 */

/** Hostname patterns, using Next's wildcard syntax ("*." one label, "**." any depth). */
export const DEFAULT_IMAGE_HOSTS = [
    "**.supabase.co",
    "**.supabase.in",
    "images.pexels.com",
] as const;

export function configuredImageHosts(
    extra: string | undefined = process.env.NEXT_PUBLIC_IMAGE_HOSTS,
): string[] {
    const custom = (extra ?? "")
        .split(",")
        .map((host) => host.trim().toLowerCase())
        .filter(Boolean);
    return Array.from(new Set<string>([...DEFAULT_IMAGE_HOSTS, ...custom]));
}

/** `images.remotePatterns` entries for next.config.ts. */
export function imageRemotePatterns(hosts: string[] = configuredImageHosts()) {
    return hosts.map((hostname) => ({ protocol: "https" as const, hostname }));
}

/** Mirrors Next's hostname wildcard matching for remotePatterns. */
export function matchesHostPattern(hostname: string, pattern: string): boolean {
    const host = hostname.toLowerCase();
    const rule = pattern.toLowerCase();
    if (rule.startsWith("**.")) {
        return host.endsWith(`.${rule.slice(3)}`);
    }
    if (rule.startsWith("*.")) {
        const base = rule.slice(2);
        if (!host.endsWith(`.${base}`)) return false;
        const label = host.slice(0, -(base.length + 1));
        return label.length > 0 && !label.includes(".");
    }
    return host === rule;
}

/** True when next/image may optimise this src without a config error. */
export function isOptimizableImage(
    src: string,
    hosts: string[] = configuredImageHosts(),
): boolean {
    if (src.startsWith("/") && !src.startsWith("//")) return true;
    try {
        const url = new URL(src);
        return url.protocol === "https:" && hosts.some((rule) => matchesHostPattern(url.hostname, rule));
    } catch {
        return false;
    }
}
