const PLACEHOLDERS = new Set(["", "undefined", "null", "nan", "[object object]"]);
/** Raw NUL can never appear in an encodeURIComponent() result, so it can't collide with a real id. */
const MISSING = "\u0000missing-id:";

/** True for a real resource id (not empty, not "undefined"/"null" from a bad link). */
export function isUsableId(value: unknown): value is string {
    if (typeof value === "number") return Number.isFinite(value);
    return typeof value === "string" && !PLACEHOLDERS.has(value.trim().toLowerCase());
}

/**
 * Path segment for an id. A missing id becomes a marker that apiFetch /
 * serverApi reject *before* any request is sent — so a broken link can never
 * produce calls like `/owner/properties/undefined/amenities`. Because the
 * rejection happens inside those async functions, callers (orNull, settle,
 * load, Promise.allSettled) handle it like any other failed request.
 */
export function idSegment(value: unknown, label = "resource"): string {
    return isUsableId(value) ? encodeURIComponent(String(value).trim()) : `${MISSING}${label}`;
}

/** The label of the first missing id in a path, or null. */
export function missingIdIn(path: string): string | null {
    const index = path.indexOf(MISSING);
    if (index === -1) return null;
    return path.slice(index + MISSING.length).split(/[/?]/)[0] || "resource";
}

/** Readable form for logs ("/owner/properties/{missing id}/amenities"). */
export function describeMissingIdPath(path: string): string {
    return path.replace(new RegExp(`${MISSING}[^/?]*`, "g"), "{missing id}");
}

/** First usable id among candidate keys (backends differ: id, propertyId, uuid…). */
export function firstId(...candidates: unknown[]): string {
    for (const candidate of candidates) {
        if (isUsableId(candidate)) return String(candidate).trim();
    }
    return "";
}
