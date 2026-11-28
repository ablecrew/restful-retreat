/**
 * Which navigation item is current for a pathname: the item whose href is the
 * longest whole-segment prefix of the path. "/admin" is active only on the
 * overview, "/admin/users" stays active on "/admin/users/42".
 */
export function activeNavHref(pathname: string | null | undefined, hrefs: readonly string[]): string | null {
    if (!pathname) return null;
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    let best: string | null = null;
    for (const href of hrefs) {
        const matches = path === href || (href !== "/" && path.startsWith(`${href}/`));
        if (matches && (best === null || href.length > best.length)) best = href;
    }
    return best;
}
