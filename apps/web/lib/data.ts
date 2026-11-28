import "server-only";
import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import { ApiClientError } from "@/lib/api/client";
import { serverApi } from "@/lib/api/server";
import { isEndpointMissing } from "@/lib/api/errors";
import { idSegment, isUsableId } from "@/lib/api/ids";
import {
    normalizeAdminNotification,
    normalizeContactEnquiry,
    normalizeAdminProperty,
    normalizeAdminStats,
    normalizeAdminUser,
    normalizeAmenity,
    normalizeBooking,
    normalizeKnowledgeEntry,
    normalizeNotification,
    normalizeOwnerStats,
    normalizePayment,
    normalizePropertyDetail,
    normalizePropertySummary,
    normalizeRoom,
    normalizeUser,
    springPageParams,
    toList,
    toPage,
} from "@/lib/api/normalize";
import type {
    OwnerBookingQuery,
    Paginated,
    Payment,
    PropertyDetail,
    PropertyQuery,
    PropertySummary,
    PublicUser,
} from "@/types";

/**
 * Typed data access for Server Components. Every call goes through the v1
 * HTTP contract (see lib/api/server.ts) — identity always comes from the
 * session cookie on the backend, never from IDs supplied by the page. The
 * optional `_userId` / `_user` parameters are accepted for call-site clarity
 * only and are intentionally not sent.
 */

/** Path-safe id; refuses empty/"undefined" ids before any request (see lib/api/ids.ts). */
const enc = (value: unknown) => idSegment(value);

function queryString(query: object): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null && value !== "") {
            params.set(key, String(value));
        }
    }
    return params.size ? `?${params.toString()}` : "";
}

async function orNull<T>(request: Promise<T>): Promise<T | null> {
    try {
        return await request;
    } catch (error) {
        unstable_rethrow(error);
        return null;
    }
}

/**
 * Resolve a backend call, substituting `fallback` on API failure. Next.js
 * control-flow signals (prerender interruption, redirect, notFound) are
 * always re-thrown so Cache Components and routing keep working.
 */
export async function settle<T>(request: Promise<T>, fallback: T): Promise<T> {
    try {
        return await request;
    } catch (error) {
        unstable_rethrow(error);
        return fallback;
    }
}

export type OwnerPropertySummary = PropertySummary & { roomCount: number | null };

/**
 * Confirmed list endpoints: a 404 means "nothing to list" (some services
 * answer 404 for an owner with no properties yet), not a missing route.
 * Missing ids are still errors.
 */
async function listOrEmpty<T>(request: Promise<T>, empty: T): Promise<T> {
    try {
        return await request;
    } catch (error) {
        if (error instanceof ApiClientError && error.status === 404 && error.code !== "MISSING_ID") return empty;
        throw error;
    }
}

export const serverData = {
    /** GET /auth/me — memoised per request (header, gate and page share one call). */
    currentUser: cache(async (): Promise<PublicUser | null> => {
        try {
            return normalizeUser(await serverApi<unknown>("/auth/me"));
        } catch (error) {
            if (error instanceof ApiClientError && error.status === 401) return null;
            throw error;
        }
    }),

    /* Public catalogue ------------------------------------------------------ */
    /** GET /amenities */
    amenities: async () => toList(await serverApi<unknown>("/amenities"), "GET /amenities", normalizeAmenity),
    /**
     * GET /properties. Filters are only sent when the visitor sets them; paging
     * follows Spring Data (0-based `page`, `size`). Plain lists are one page.
     */
    properties: async (query: PropertyQuery = {}): Promise<Paginated<PropertySummary>> => {
        const { page, pageSize, sort, ...filters } = query;
        const params = {
            ...filters,
            ...(sort && sort !== "newest" ? { sort } : {}),
            ...springPageParams(page, pageSize),
        };
        const raw = await serverApi<unknown>(`/properties${queryString(params)}`);
        const result = toPage(raw, "GET /properties", normalizePropertySummary, { page, pageSize });
        return { ...result, items: result.items.filter((item) => isUsableId(item.id)) };
    },
    /** GET /properties/{id}, enriched with active rooms and their image galleries. */
    property: async (id: string) => {
        const [detail, rooms] = await Promise.all([
            orNull(serverApi<unknown>(`/properties/${enc(id)}`).then(normalizePropertyDetail)),
            settle(serverApi<unknown>(`/properties/${enc(id)}/rooms`).then((raw) => toList(raw, "GET /properties/{id}/rooms", normalizeRoom)), []),
        ]);
        return detail ? { ...detail, rooms: rooms && rooms.length ? rooms : detail.rooms } : null;
    },

    /* Guest ------------------------------------------------------------------ */
    /** GET /bookings — the signed-in user's bookings. */
    bookings: async (_userId?: string) =>
        toList(await listOrEmpty(serverApi<unknown>("/bookings"), []), "GET /bookings", normalizeBooking),
    /** GET /bookings/{bookingId} */
    booking: (id: string, _user?: PublicUser) =>
        orNull(serverApi<unknown>(`/bookings/${enc(id)}`).then(normalizeBooking)),
    /** GET /bookings/{bookingId}/payments — newest first. */
    bookingPayments: async (bookingId: string) =>
        newestFirst(
            toList(
                await listOrEmpty(serverApi<unknown>(`/bookings/${enc(bookingId)}/payments`), []),
                "GET /bookings/{bookingId}/payments",
                normalizePayment,
            ).map((payment) => ({ ...payment, bookingId: payment.bookingId || bookingId })),
        ),
    /** GET /notifications?page&size — the signed-in user's notifications, newest first. */
    notifications: async (query: AdminListQuery = {}) => {
        const raw = await serverApi<unknown>(`/notifications${adminQuery(query)}`);
        return toPage(raw, "GET /notifications", normalizeNotification, { page: query.page, pageSize: query.pageSize ?? ADMIN_PAGE_SIZE });
    },
    /** GET /payments/{paymentId} */
    payment: (paymentId: string) =>
        orNull(serverApi<unknown>(`/payments/${enc(paymentId)}`).then(normalizePayment)),
    /**
     * The backend has no "all my payments" endpoint, so payments are gathered
     * from GET /bookings/{id}/payments for the newest bookings.
     */
    myPayments: async (limit = 20): Promise<Payment[]> => {
        const bookings = (await serverData.bookings()).slice(0, limit);
        const lists = await Promise.all(
            bookings.map(async (booking) =>
                (await serverData.bookingPayments(booking.id)).map((payment) => ({
                    ...payment,
                    bookingReference: payment.bookingReference || booking.reference,
                })),
            ),
        );
        return newestFirst(lists.flat());
    },

    /* Owner ------------------------------------------------------------------ */
    /** GET /owner/properties */
    ownerProperties: async (_ownerId?: string) =>
        toList(await listOrEmpty(serverApi<unknown>("/owner/properties"), []), "GET /owner/properties", (item) => ({
            ...normalizePropertySummary(item),
            roomCount:
                typeof (item as { roomCount?: unknown })?.roomCount === "number"
                    ? (item as { roomCount: number }).roomCount
                    : null,
        })).filter((item) => isUsableId(item.id)) as OwnerPropertySummary[],
    /** GET /owner/properties/{propertyId}/rooms */
    ownerRooms: async (propertyId: string) =>
        toList(
            await listOrEmpty(serverApi<unknown>(`/owner/properties/${enc(propertyId)}/rooms`), []),
            "GET /owner/properties/{id}/rooms",
            normalizeRoom,
        ),
    /** GET /owner/properties/{propertyId}/amenities */
    ownerPropertyAmenities: async (propertyId: string) =>
        toList(
            await listOrEmpty(serverApi<unknown>(`/owner/properties/${enc(propertyId)}/amenities`), []),
            "GET /owner/properties/{id}/amenities",
            normalizeAmenity,
        ),
    /**
     * GET /owner/properties/{id}, enriched with its rooms and amenities from
     * their own endpoints (used when the detail response doesn't embed them).
     */
    ownerProperty: async (id: string, _user?: PublicUser): Promise<PropertyDetail> => {
        const [detail, rooms, amenities] = await Promise.all([
            serverApi<unknown>(`/owner/properties/${enc(id)}`).then(normalizePropertyDetail),
            settle(serverData.ownerRooms(id), null),
            settle(serverData.ownerPropertyAmenities(id), null),
        ]);
        const mergedRooms = rooms && rooms.length ? rooms : detail.rooms;
        return {
            ...detail,
            rooms: mergedRooms,
            amenities: amenities && amenities.length ? amenities : detail.amenities,
            fromPrice:
                detail.fromPrice ??
                (mergedRooms.length ? Math.min(...mergedRooms.map((room) => room.pricePerNight)) : null),
        };
    },

    /**
     * GET /owner/bookings?status&from&to&page&size — reservations on the
     * owner's properties. `page` is 1-based here, 0-based on the wire; plain
     * lists are treated as a single page.
     */
    ownerBookings: async (query: OwnerBookingQuery = {}) => {
        const { status, from, to, page = 1, pageSize = OWNER_PAGE_SIZE } = query;
        const raw = await listOrEmpty(
            serverApi<unknown>(
                `/owner/bookings${queryString({ status: status || undefined, from: from || undefined, to: to || undefined, page: Math.max(0, page - 1), size: pageSize })}`,
            ),
            [],
        );
        const result = toPage(raw, "GET /owner/bookings", normalizeBooking, { page, pageSize });
        return { ...result, items: result.items.filter((item) => isUsableId(item.id)) };
    },
    /** GET /owner/bookings/{bookingId} */
    ownerBooking: (bookingId: string) =>
        orNull(serverApi<unknown>(`/owner/bookings/${enc(bookingId)}`).then(normalizeBooking)),
    /** GET /owner/stats */
    ownerStats: async () => normalizeOwnerStats(await serverApi<unknown>("/owner/stats")),

    /* Admin ------------------------------------------------------------------ */
    /** GET /admin/stats */
    adminStats: async () => normalizeAdminStats(await serverApi<unknown>("/admin/stats")),
    /** GET /admin/users?page&size&search (page is 1-based here, 0-based on the wire). */
    adminUsers: async (query: AdminListQuery = {}) => {
        const raw = await serverApi<unknown>(`/admin/users${adminQuery(query)}`);
        return toPage(raw, "GET /admin/users", normalizeAdminUser, { page: query.page, pageSize: query.pageSize ?? ADMIN_PAGE_SIZE });
    },
    /** GET /admin/users/{userId} */
    adminUser: (userId: string) =>
        orNull(serverApi<unknown>(`/admin/users/${enc(userId)}`).then(normalizeAdminUser)),
    /** GET /admin/properties?page&size */
    adminProperties: async (query: AdminListQuery = {}) => {
        const raw = await serverApi<unknown>(`/admin/properties${adminQuery(query)}`);
        const result = toPage(raw, "GET /admin/properties", normalizeAdminProperty, { page: query.page, pageSize: query.pageSize ?? ADMIN_PAGE_SIZE });
        return { ...result, items: result.items.filter((item) => isUsableId(item.id)) };
    },
    /** GET /admin/payments?page&size — read-only. */
    adminPayments: async (query: AdminListQuery = {}) => {
        const raw = await serverApi<unknown>(`/admin/payments${adminQuery(query)}`);
        return toPage(raw, "GET /admin/payments", normalizePayment, { page: query.page, pageSize: query.pageSize ?? ADMIN_PAGE_SIZE });
    },
    /** GET /admin/assistant/knowledge?page&size */
    adminKnowledge: async (query: AdminListQuery = {}) => {
        const raw = await serverApi<unknown>(`/admin/assistant/knowledge${adminQuery(query)}`);
        return toPage(raw, "GET /admin/assistant/knowledge", normalizeKnowledgeEntry, { page: query.page, pageSize: query.pageSize ?? ADMIN_PAGE_SIZE });
    },
    /** GET /admin/contact-enquiries?page&size — ADMIN contact inbox. */
    adminContactEnquiries: async (query: AdminListQuery = {}) => {
        const raw = await serverApi<unknown>(`/admin/contact-enquiries${adminQuery(query)}`);
        return toPage(raw, "GET /admin/contact-enquiries", normalizeContactEnquiry, { page: query.page, pageSize: query.pageSize ?? ADMIN_PAGE_SIZE });
    },
    /** GET /admin/contact-enquiries/{id} */
    adminContactEnquiry: (id: string) =>
        orNull(serverApi<unknown>(`/admin/contact-enquiries/${enc(id)}`).then(normalizeContactEnquiry)),
    /** GET /admin/notifications?page&size — delivery history. */
    adminNotifications: async (query: AdminListQuery = {}) => {
        const raw = await serverApi<unknown>(`/admin/notifications${adminQuery(query)}`);
        return toPage(raw, "GET /admin/notifications", normalizeAdminNotification, { page: query.page, pageSize: query.pageSize ?? ADMIN_PAGE_SIZE });
    },
};

export const ADMIN_PAGE_SIZE = 20;
export const OWNER_PAGE_SIZE = 20;
export type AdminListQuery = { page?: number; pageSize?: number; search?: string };

/** Spring Pageable: page is 0-based on the wire; `search` only when set. */
function adminQuery({ page = 1, pageSize = ADMIN_PAGE_SIZE, search }: AdminListQuery): string {
    return queryString({ page: Math.max(0, page - 1), size: pageSize, search: search?.trim() || undefined });
}

function newestFirst<T extends { createdAt: string }>(items: T[]): T[] {
    return [...items].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

/** Public pages degrade to an empty state if the backend is unreachable. */
export async function safely<T>(
    action: () => Promise<T>,
    fallback: T,
): Promise<{ data: T; failed: boolean }> {
    try {
        return { data: await action(), failed: false };
    } catch (error) {
        unstable_rethrow(error);
        // Request cancelled by Next.js (navigation away / abandoned render): not a backend failure.
        if (error instanceof Error && error.name === "AbortError") return { data: fallback, failed: true };
        const detail =
            error instanceof ApiClientError
                ? `${error.code} (HTTP ${error.status || "network"}) — ${error.message}`
                : error instanceof Error
                    ? `${error.name}: ${error.message}`
                    : "unknown error";
        console.error("[data] request failed:", detail);
        return { data: fallback, failed: true };
    }
}

/* -------------------------------------------------------------------------- */
/* Section loading                                                             */
/* -------------------------------------------------------------------------- */

export type LoadFailure = {
    ok: false;
    /** HTTP status (0 = network / not configured). */
    status: number;
    code: string;
    message: string;
    /** e.g. "GET /api/v1/bookings" when known. */
    endpoint: string | null;
    /** The backend has no such endpoint (404 / 405 / 501). */
    missing: boolean;
};
export type Loaded<T> = { ok: true; data: T } | LoadFailure;

const reportedMissing = new Set<string>();

/**
 * Load one dashboard section. Unlike `settle(…, [])`, a failure is never
 * disguised as "no data": the page can say the endpoint is missing, access
 * is denied, or the service is down. Next.js control-flow signals are re-thrown.
 */
export async function load<T>(request: Promise<T>): Promise<Loaded<T>> {
    try {
        return { ok: true, data: await request };
    } catch (error) {
        unstable_rethrow(error);
        const api = error instanceof ApiClientError ? error : null;
        const status = api?.status ?? 0;
        const failure: LoadFailure = {
            ok: false,
            status,
            code: api?.code ?? (error instanceof Error ? error.name : "UNKNOWN"),
            message: api?.message ?? "The booking service could not be reached.",
            endpoint: api?.endpoint ?? null,
            // Bare 404/405/501 = no such route. A 404 with a message (e.g. "Property not found") is a real "not found".
            missing: api ? isEndpointMissing(api) : false,
        };
        if (failure.missing && failure.endpoint && !reportedMissing.has(failure.endpoint)) {
            reportedMissing.add(failure.endpoint);
            console.warn(`[api] ${failure.endpoint} → HTTP ${status}: not implemented by the backend; the page shows it as unavailable.`);
        }
        return failure;
    }
}
