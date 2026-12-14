import { nightsBetween, toCalendarDate, toIsoDateTime } from "@/lib/format";
import { firstId } from "@/lib/api/ids";
import type {
    AvailabilityEntry,
    OwnerDashboardStats,
    ChatMessage,
    ChatRole,
    Conversation,
    KnowledgeEntry,
    AdminDashboardStats,
    AdminNotification,
    ContactEnquiry,
    ContactEnquiryStatus,
    AdminProperty,
    AdminUser,
    CurrencyAmount,
    StatusCount,
    Booking,
    Notification,
    Payment,
    PaymentInitiation,
    PublicUser,
    Role,
    Amenity,
    AvailabilityResult,
    Paginated,
    PropertyDetail,
    PropertySummary,
    Room,
    PropertyImage,
} from "@/types";

/**
 * Response normalisation for the Spring Boot API.
 *
 * Spring endpoints commonly return collections in one of several envelopes.
 * The UI always receives the same shape, whichever of these the backend uses:
 *
 *   [ ... ]                                   plain List<T>
 *   { content: [...], totalElements, number } Spring Data Page<T> (0-based `number`)
 *   { content: [...], page: { ... } }         Spring Data PagedModel (Boot 3.3+)
 *   { _embedded: { anyName: [...] } }         Spring HATEOAS
 *   { data: <any of the above> }              custom ApiResponse<T> wrapper
 *   { items: [...] } / { results: [...] }     other paged wrappers
 *
 * Only envelopes are unwrapped — field names inside DTOs are never guessed.
 * Missing collections become [] so a contract gap renders an empty state
 * instead of crashing the page. Mismatches are reported once in development.
 */

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const num = (value: unknown): number | undefined =>
    typeof value === "number" && Number.isFinite(value) ? value : undefined;

/** Unwrap a `{ data: ... }` response wrapper (one level). */
export function unwrapData(raw: unknown): unknown {
    if (isObject(raw) && "data" in raw && Object.keys(raw).every((k) => WRAPPER_KEYS.has(k))) {
        return raw.data;
    }
    return raw;
}
const WRAPPER_KEYS = new Set(["data", "success", "status", "message", "code", "timestamp", "errors", "meta"]);

/** Find the array inside any supported collection envelope, or null. */
export function extractList(raw: unknown): unknown[] | null {
    const value = unwrapData(raw);
    if (Array.isArray(value)) return value;
    if (!isObject(value)) return null;
    for (const key of ["content", "items", "results", "data"] as const) {
        const candidate = value[key];
        if (Array.isArray(candidate)) return candidate;
        if (isObject(candidate)) {
            const nested = extractList(candidate);
            if (nested) return nested;
        }
    }
    if (isObject(value._embedded)) {
        const first = Object.values(value._embedded).find(Array.isArray);
        if (first) return first as unknown[];
    }
    return null;
}

const warned = new Set<string>();
function reportContract(endpoint: string, problem: string) {
    if (process.env.NODE_ENV === "production") return;
    const key = `${endpoint}:${problem}`;
    if (warned.has(key)) return;
    warned.add(key);
    console.warn(`[api-contract] ${endpoint}: ${problem}`);
}

/** Any collection response → T[] (never undefined). */
export function toList<T>(raw: unknown, endpoint = "response", map?: (item: unknown) => T): T[] {
    const list = extractList(raw);
    if (!list) {
        reportContract(
            endpoint,
            `expected a list but received ${describe(raw)}. Returned [] so the page shows its empty state.`,
        );
        return [];
    }
    return map ? list.map(map) : (list as T[]);
}

/** Any collection response → Paginated<T>, converting Spring's 0-based page index. */
export function toPage<T>(
    raw: unknown,
    endpoint = "response",
    map?: (item: unknown) => T,
    requested: { page?: number; pageSize?: number } = {},
): Paginated<T> {
    const items = toList<T>(raw, endpoint, map);
    const value = unwrapData(raw);
    const meta = isObject(value) ? value : {};
    const pageMeta = isObject(meta.page) ? meta.page : {};

    // Spring Data: `number` is 0-based. Our own `page` field is 1-based.
    const springIndex = num(meta.number) ?? num(pageMeta.number);
    const page =
        springIndex !== undefined ? springIndex + 1 : num(meta.page) ?? requested.page ?? 1;
    const pageSize =
        num(meta.size) ?? num(pageMeta.size) ?? num(meta.pageSize) ?? requested.pageSize ?? (items.length || 1);
    const total =
        num(meta.totalElements) ?? num(pageMeta.totalElements) ?? num(meta.total) ?? items.length;
    const totalPages =
        num(meta.totalPages) ?? num(pageMeta.totalPages) ?? Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

    return { items, page, pageSize, total, totalPages: Math.max(1, totalPages) };
}

function describe(raw: unknown): string {
    if (raw === null || raw === undefined) return String(raw);
    if (Array.isArray(raw)) return "an array";
    if (isObject(raw)) return `an object with keys [${Object.keys(raw).slice(0, 8).join(", ")}]`;
    return typeof raw;
}

function checkFields(endpoint: string, raw: Json, required: string[]) {
    const missing = required.filter((key) => raw[key] === undefined);
    if (missing.length) {
        reportContract(
            endpoint,
            `missing field(s) ${missing.join(", ")} — received keys [${Object.keys(raw).join(", ")}]. Align types/index.ts with the backend DTO.`,
        );
    }
}

const str = (value: unknown, fallback = ""): string =>
    typeof value === "string" ? value : value === undefined || value === null ? fallback : String(value);
const strOrNull = (value: unknown): string | null =>
    typeof value === "string" && value.length > 0 ? value : null;
const intOr = (value: unknown, fallback: number): number => num(value) ?? fallback;
const intOrNull = (value: unknown): number | null => num(value) ?? null;

export function normalizeAmenity(raw: unknown): Amenity {
    const a = isObject(raw) ? raw : {};
    return {
        id: firstId(a.id, a.amenityId, a.uuid),
        name: str(a.name),
        slug: str(a.slug),
        category: str(a.category, "GENERAL"),
        description: strOrNull(a.description),
    };
}

export function normalizeImage(raw: unknown): PropertyImage {
    const image = isObject(raw) ? raw : {};
    return {
        id: firstId(image.id, image.imageId, image.url),
        propertyId: strOrNull(image.propertyId) ?? undefined,
        roomId: strOrNull(image.roomId),
        url: str(image.url ?? image.publicUrl),
        alt: strOrNull(image.alt ?? image.altText),
        sortOrder: numberish(image.sortOrder) ?? 0,
        primary: image.primary === true || image.isPrimary === true,
        createdAt: strOrNull(image.createdAt) ?? undefined,
    };
}

export function normalizeRoom(raw: unknown): Room {
    const r = isObject(raw) ? raw : {};
    checkFields("room", r, ["id", "name", "capacity", "pricePerNight"]);
    const images = toList(r.images ?? [], "room.images", normalizeImage).filter((image) => image.url);
    const primaryImage = images.find((image) => image.primary) ?? images[0];
    return {
        id: firstId(r.id, r.roomId, r.uuid),
        propertyId: firstId(r.propertyId, isObject(r.property) ? r.property.id : undefined),
        name: str(r.name),
        description: strOrNull(r.description),
        roomType: strOrNull(r.roomType)?.toUpperCase() ?? null,
        capacity: numberish(r.capacity) ?? 0,
        pricePerNight: numberish(r.pricePerNight) ?? 0,
        currency: str(r.currency, "KES"),
        imageUrl: strOrNull(r.imageUrl ?? r.coverImageUrl) ?? primaryImage?.url ?? null,
        images,
        totalUnits: numberish(r.quantity ?? r.totalUnits) ?? 1,
        amenities: toList(r.amenities ?? [], "room.amenities", normalizeAmenity),
        status: strOrNull(r.status),
        ...(typeof r.available === "boolean" ? { available: r.available } : {}),
    };
}

/** LocalTime ("14:00:00", "14:00", [14, 0]) → "HH:mm", or null. */
export function toTimeOfDay(value: unknown): string | null {
    if (Array.isArray(value) && value.length >= 2 && value.every((n) => Number.isInteger(n))) {
        const [h, m] = value as number[];
        return h >= 0 && h < 24 && m >= 0 && m < 60 ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` : null;
    }
    if (typeof value !== "string") return null;
    const match = /^([01]?\d|2[0-3]):([0-5]\d)/.exec(value.trim());
    return match ? `${match[1].padStart(2, "0")}:${match[2]}` : null;
}

export function normalizePropertySummary(raw: unknown): PropertySummary {
    const p = isObject(raw) ? raw : {};
    checkFields("property", p, ["name"]);
    if (!firstId(p.id, p.propertyId, p.uuid)) {
        reportContract("property", `no id field (looked for id, propertyId, uuid) — received keys [${Object.keys(p).join(", ")}]. Links to this property are disabled.`);
    }
    const city = str(p.city).trim();
    const county = strOrNull(p.county);
    const country = str(p.country).trim();
    const location = str(p.location).trim() || [city, county, country].filter(Boolean).join(", ");
    if (!location) reportContract("property", `no city/country or location — received keys [${Object.keys(p).join(", ")}].`);
    const wholePropertyPrice = numberish(p.wholePropertyPricePerNight ?? p.wholePropertyPrice);
    const maxGuests = numberish(p.maxGuests ?? p.wholePropertyCapacity);
    const declaredType = strOrNull(p.reservationType);
    const imageCandidates = Array.isArray(p.images) ? p.images : [];
    const primaryImage = imageCandidates.find((item) => isObject(item) && (item.primary === true || item.isPrimary === true));
    const firstImage = imageCandidates[0];
    const imageFallback = isObject(primaryImage) ? primaryImage.url : isObject(firstImage) ? firstImage.url : undefined;
    return {
        id: firstId(p.id, p.propertyId, p.uuid),
        name: str(p.name, "Untitled stay"),
        tagline: strOrNull(p.tagline),
        propertyType: strOrNull(p.propertyType)?.toUpperCase() ?? null,
        city,
        county,
        country,
        location,
        status: str(p.status, "PUBLISHED").toUpperCase() as PropertySummary["status"],
        reservationType: (declaredType ??
            (wholePropertyPrice !== null && wholePropertyPrice > 0 ? "BOTH" : "ROOM_ONLY")) as PropertySummary["reservationType"],
        wholePropertyPrice,
        wholePropertyCapacity: maxGuests,
        maxGuests,
        currency: str(p.currency, "KES"),
        bedrooms: numberish(p.bedrooms),
        bathrooms: numberish(p.bathrooms),
        heroImage: strOrNull(p.heroImage ?? p.coverImageUrl ?? p.imageUrl ?? imageFallback),
        fromPrice: numberish(p.fromPrice ?? p.minPricePerNight),
        checkInTime: toTimeOfDay(p.checkInTime),
        checkOutTime: toTimeOfDay(p.checkOutTime),
        createdAt: toIsoDateTime(p.createdAt) ?? "",
    };
}

export function normalizePropertyDetail(raw: unknown): PropertyDetail {
    const value = unwrapData(raw);
    const p = isObject(value) ? value : {};
    const summary = normalizePropertySummary(p);
    const rooms = toList(p.rooms ?? [], "property.rooms", normalizeRoom);
    const images = toList(p.images ?? [], "property.images", (item) => {
        if (typeof item === "string") return { id: item, url: item, alt: null, sortOrder: 0, primary: false };
        return normalizeImage(item);
    }).filter((image) => image.url).sort((a, b) => Number(b.primary) - Number(a.primary) || a.sortOrder - b.sortOrder);
    return {
        ...summary,
        fromPrice:
            summary.fromPrice ??
            (rooms.length ? Math.min(...rooms.map((room) => room.pricePerNight)) : summary.wholePropertyPrice),
        heroImage: summary.heroImage ?? images[0]?.url ?? null,
        description: str(p.description),
        address: strOrNull(p.addressLine ?? p.address),
        postalCode: strOrNull(p.postalCode),
        latitude: numberish(p.latitude),
        longitude: numberish(p.longitude),
        ownerId: str(p.ownerId),
        images,
        rooms,
        amenities: toList(p.amenities ?? [], "property.amenities", normalizeAmenity),
    };
}

/** One availability entry (fields per the backend: bookingScope, roomId, availableUnits, nightlyRate…). */
export function normalizeAvailabilityEntry(raw: unknown): AvailabilityEntry {
    const e = isObject(raw) ? raw : {};
    const roomId = firstId(e.roomId, isObject(e.room) ? e.room.id : undefined) || null;
    const scope = str(e.bookingScope ?? e.scope, roomId ? "ROOM" : "WHOLE_PROPERTY").toUpperCase();
    const units = numberish(e.availableUnits ?? e.remaining ?? e.availableRooms);
    const available = e.available === true || (e.available === undefined && (units ?? 0) > 0);
    return {
        scope: scope === "WHOLE_PROPERTY" ? "WHOLE_PROPERTY" : "ROOM",
        roomId,
        roomName: strOrNull(e.roomName ?? (isObject(e.room) ? e.room.name : undefined)),
        available,
        availableUnits: units ?? (available ? 1 : 0),
        nightlyRate: numberish(e.nightlyRate ?? e.pricePerNight),
        currency: str(e.currency, "KES"),
    };
}

/** List response (plain array or any supported envelope) → entries. */
export function normalizeAvailabilityEntries(raw: unknown): AvailabilityEntry[] {
    return toList(raw, "GET /properties/{id}/availability", normalizeAvailabilityEntry);
}

/**
 * Combines the ROOM and WHOLE_PROPERTY checks. Room names missing from the
 * response (roomName: null) are filled from the property's own room list.
 */
export function buildAvailability(input: {
    propertyId: string;
    checkIn: string;
    checkOut: string;
    guests: number;
    roomEntries: AvailabilityEntry[];
    wholeEntries: AvailabilityEntry[] | null;
    roomNames?: Record<string, string>;
    notes?: string[];
}): AvailabilityResult {
    const rooms = input.roomEntries
        .filter((entry) => entry.scope === "ROOM" && entry.roomId)
        .map((entry) => ({
            roomId: entry.roomId as string,
            name: entry.roomName || input.roomNames?.[entry.roomId as string] || "Room",
            available: entry.available,
            remaining: entry.availableUnits,
            nightlyRate: entry.nightlyRate,
            currency: entry.currency,
        }));
    const whole = input.wholeEntries?.find((entry) => entry.scope === "WHOLE_PROPERTY" || !entry.roomId) ?? null;
    return {
        propertyId: input.propertyId,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        nights: nightsBetween(input.checkIn, input.checkOut),
        guests: input.guests,
        rooms,
        wholeProperty:
            input.wholeEntries === null
                ? null
                : whole
                    ? { available: whole.available, nightlyRate: whole.nightlyRate, currency: whole.currency }
                    : { available: false, nightlyRate: null, currency: "KES" },
        notes: input.notes ?? [],
    };
}

/**
 * Build query params using Spring Data's Pageable convention:
 * `page` is 0-based and the page size parameter is `size`. Page 1 sends no
 * page param, so backends without pagination are unaffected.
 */
export function springPageParams(page?: number, pageSize?: number): Record<string, number> {
    const params: Record<string, number> = {};
    if (page && page > 1) params.page = page - 1;
    if (pageSize) params.size = pageSize;
    return params;
}

const ROLE_ORDER: Role[] = ["SUPER_ADMIN", "ADMIN", "OWNER", "GUEST"];

/** Spring authorities ("ROLE_ADMIN", {authority: "ROLE_OWNER"}, "owner") → known roles. */
export function normalizeRoles(raw: unknown): Role[] {
    const values = Array.isArray(raw) ? raw : raw === undefined || raw === null ? [] : [raw];
    const roles = new Set<Role>();
    for (const value of values) {
        const text =
            typeof value === "string"
                ? value
                : isObject(value) && typeof value.authority === "string"
                    ? value.authority
                    : isObject(value) && typeof value.name === "string"
                        ? value.name
                        : "";
        const role = text.trim().toUpperCase().replace(/^ROLE_/, "");
        if ((ROLE_ORDER as string[]).includes(role)) roles.add(role as Role);
    }
    return ROLE_ORDER.filter((role) => roles.has(role));
}

/**
 * Current-user DTO → PublicUser. Field names follow the backend's
 * RegisterRequest (firstName, lastName, phoneNumber); `fullName`, `phone`,
 * `role` / `roles` / `authorities` are also accepted.
 */
export function normalizeUser(raw: unknown): PublicUser {
    const value = unwrapData(raw);
    const u = isObject(value) ? value : {};
    checkFields("GET /auth/me", u, ["email"]);
    const firstName = str(u.firstName).trim();
    const lastName = str(u.lastName).trim();
    const composed = [firstName, lastName].filter(Boolean).join(" ");
    const email = str(u.email ?? u.username);
    const fullName = composed || str(u.fullName ?? u.name).trim() || email;
    const roles = normalizeRoles(u.roles ?? u.authorities ?? u.role);
    const effectiveRoles: Role[] = roles.length ? roles : ["GUEST"];
    return {
        id: firstId(u.id, u.userId, u.uuid),
        firstName: firstName || fullName.split(" ")[0] || "",
        lastName: lastName || fullName.split(" ").slice(1).join(" "),
        fullName,
        email,
        phone: strOrNull(u.phoneNumber ?? u.phone),
        roles: effectiveRoles,
        role: effectiveRoles[0],
        emailVerified: u.emailVerified === true,
        createdAt: toIsoDateTime(u.createdAt) ?? "",
    };
}

export function hasAnyRole(user: Pick<PublicUser, "roles">, allowed: Role[]): boolean {
    return user.roles.some((role) => allowed.includes(role));
}

/* -------------------------------------------------------------------------- */
/* Date-bearing DTOs                                                           */
/* -------------------------------------------------------------------------- */
/*
 * Only date fields are rewritten (to "YYYY-MM-DD" for stay dates, ISO-8601 for
 * timestamps); every other field passes through unchanged. Unreadable dates
 * become "" / null so the UI shows "—" instead of throwing.
 */

/** Booking DTO (guest or owner view). Reads flat fields or nested guest/property/room objects. */
export function normalizeBooking(raw: unknown): Booking {
    const value = unwrapData(raw);
    const b = isObject(value) ? value : {};
    const property = isObject(b.property) ? b.property : {};
    const room = isObject(b.room) ? b.room : {};
    const guest = isObject(b.guest) ? b.guest : isObject(b.user) ? b.user : {};
    const guestFullName =
        str(b.guestName).trim() ||
        [str(guest.firstName), str(guest.lastName)].filter(Boolean).join(" ").trim() ||
        str(guest.fullName ?? guest.name).trim();
    const checkIn = toCalendarDate(b.checkIn ?? b.checkInDate ?? b.startDate) ?? "";
    const checkOut = toCalendarDate(b.checkOut ?? b.checkOutDate ?? b.endDate) ?? "";
    const nightsReported = numberish(b.nights ?? b.numberOfNights);
    const guestsTotal = numberish(b.guestsCount ?? b.numberOfGuests ?? b.guestCount ?? b.guests);
    const adults = numberish(b.adults ?? b.adultCount);
    const children = numberish(b.children ?? b.childCount);
    return {
        ...(b as unknown as Booking),
        id: firstId(b.id, b.bookingId, b.uuid),
        reference: str(b.reference ?? b.bookingReference ?? b.bookingCode ?? b.id ?? b.bookingId),
        propertyId: firstId(b.propertyId, property.id, property.propertyId),
        propertyName: str(b.propertyName ?? property.name, "Accommodation"),
        propertyLocation:
            str(b.propertyLocation).trim() ||
            [str(property.city), str(property.country)].filter(Boolean).join(", "),
        propertyImage: strOrNull(b.propertyImage),
        roomId: firstId(b.roomId, room.id, room.roomId) || null,
        roomName: strOrNull(b.roomName ?? room.name),
        // No room on the booking means the whole property was reserved.
        reservationType: (() => {
            const scope = str(b.bookingScope).toUpperCase();
            if (scope === "WHOLE_PROPERTY") return "WHOLE_PROPERTY";
            if (scope === "ROOM") return "ROOM_ONLY";
            return str(b.reservationType ?? b.bookingType, firstId(b.roomId, room.id, room.roomId) ? "ROOM_ONLY" : "WHOLE_PROPERTY").toUpperCase();
        })() as Booking["reservationType"],
        status: str(b.status, "PENDING_PAYMENT").toUpperCase() as Booking["status"],
        paymentStatus: (strOrNull(b.paymentStatus)?.toUpperCase() ?? null) as Booking["paymentStatus"],
        paymentReference: strOrNull(b.paymentReference),
        guestName: guestFullName,
        guestEmail: str(b.guestEmail ?? guest.email),
        guestPhone: str(b.guestPhone ?? b.guestPhoneNumber ?? guest.phoneNumber ?? guest.phone),
        specialRequests: strOrNull(b.specialRequests ?? b.notes),
        checkIn,
        checkOut,
        nights: nightsReported ?? nightsBetween(checkIn, checkOut),
        adults: adults ?? (children === null ? guestsTotal ?? 0 : Math.max(0, (guestsTotal ?? 0) - children)),
        children: children ?? 0,
        nightlyRate: numberish(b.nightlyRate ?? b.pricePerNight) ?? 0,
        totalAmount: numberish(b.totalAmount ?? b.totalPrice ?? b.amount) ?? 0,
        currency: str(b.currency, "KES"),
        createdAt: toIsoDateTime(b.createdAt) ?? "",
        cancelledAt: toIsoDateTime(b.cancelledAt),
    };
}

export function normalizePayment(raw: unknown): Payment {
    const value = unwrapData(raw);
    const p = isObject(value) ? value : {};
    return {
        ...(p as unknown as Payment),
        id: firstId(p.id, p.paymentId, p.uuid),
        reference: str(p.reference ?? p.providerReference ?? p.id ?? p.paymentId),
        bookingId: firstId(p.bookingId, isObject(p.booking) ? p.booking.id : undefined),
        bookingReference: str(p.bookingReference),
        provider: str(p.provider ?? p.gateway ?? p.paymentProvider, "UNKNOWN") as Payment["provider"],
        method: strOrNull(p.method ?? p.paymentMethod ?? p.channel),
        status: str(p.status, "PENDING").toUpperCase() as Payment["status"],
        phone: strOrNull(p.phone ?? p.phoneNumber),
        checkoutUrl: strOrNull(p.checkoutUrl ?? p.authorizationUrl),
        failureReason: strOrNull(p.failureReason),
        verifiedBy: strOrNull(p.verifiedBy),
        amount: numberish(p.amount) ?? 0, // BigDecimal may arrive as "1500.00"
        currency: str(p.currency, "KES"),
        createdAt: toIsoDateTime(p.createdAt) ?? "",
        updatedAt: toIsoDateTime(p.updatedAt) ?? "",
        verifiedAt: toIsoDateTime(p.verifiedAt),
    };
}

export function normalizeNotification(raw: unknown): Notification {
    const n = isObject(raw) ? raw : {};
    const readAt = toIsoDateTime(n.readAt);
    const flag = pick(n, ["read", "isRead", "seen"]);
    const status = typeof n.status === "string" ? n.status.toUpperCase() : "";
    return {
        id: str(n.id ?? n.notificationId),
        title: str(n.title ?? n.subject),
        message: str(n.message ?? n.body ?? n.content),
        type: str(n.type ?? n.category, "SYSTEM"),
        read: flag === true || readAt !== null || status === "READ",
        readAt,
        createdAt: toIsoDateTime(n.createdAt ?? n.sentAt) ?? "",
    };
}


/**
 * POST /bookings/{bookingId}/payments response → PaymentInitiation.
 * Accepts either a wrapper ({ payment, checkoutUrl, message }) or the
 * PaymentResponse itself; the provider checkout URL may be named
 * checkoutUrl, authorizationUrl or authorization_url.
 */
export function normalizeInitiation(raw: unknown): PaymentInitiation {
    const value = unwrapData(raw);
    const r = isObject(value) ? value : {};
    const payment = normalizePayment(isObject(r.payment) ? r.payment : r);
    const checkoutUrl =
        strOrNull(r.checkoutUrl ?? r.authorizationUrl ?? r.authorization_url ?? r.redirectUrl) ??
        payment.checkoutUrl;
    return {
        payment: { ...payment, checkoutUrl },
        requiresRedirect: Boolean(checkoutUrl),
        checkoutUrl,
        reused: r.reused === true,
        message:
            strOrNull(r.message) ??
            (checkoutUrl
                ? "Continue to the secure checkout to authorise this payment."
                : "Payment started. Approve the prompt on your phone, then wait here while we confirm it."),
    };
}

/* -------------------------------------------------------------------------- */
/* Admin                                                                       */
/* -------------------------------------------------------------------------- */

const lowerKeys = (o: Json) => new Map(Object.keys(o).map((k) => [k.toLowerCase(), k]));

/** First present value among candidate keys (case-insensitive). */
function pick(o: Json, candidates: string[]): unknown {
    const keys = lowerKeys(o);
    for (const candidate of candidates) {
        const key = keys.get(candidate.toLowerCase());
        if (key !== undefined && o[key] !== undefined && o[key] !== null) return o[key];
    }
    return undefined;
}

/** Numbers may arrive as JSON numbers or strings (BigDecimal/Long). */
function numberish(value: unknown): number | null {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
    return null;
}

function pickNumber(sources: Json[], candidates: string[]): number | null {
    for (const source of sources) {
        const value = numberish(pick(source, candidates));
        if (value !== null) return value;
    }
    return null;
}

const TOTAL_KEYS = new Set(["total", "count", "all", "sum"]);

/**
 * Status breakdown from any of:
 *   { DRAFT: 2, PUBLISHED: 5 }            { byStatus: {...} } / { statusCounts: [...] }
 *   [{ status: "DRAFT", count: 2 }]       [{ name|key|label, total|value|count }]
 */
export function toStatusCounts(raw: unknown): StatusCount[] {
    if (Array.isArray(raw)) {
        return raw
            .map((item) => {
                const o = isObject(item) ? item : {};
                const status = pick(o, ["status", "name", "key", "label", "state"]);
                const count = numberish(pick(o, ["count", "total", "value", "amount"]));
                return typeof status === "string" && count !== null ? { status: status.toUpperCase(), count } : null;
            })
            .filter((item): item is StatusCount => item !== null);
    }
    if (!isObject(raw)) return [];
    const nested = pick(raw, ["byStatus", "statusCounts", "statuses", "countsByStatus", "breakdown", "counts"]);
    if (nested !== undefined) return toStatusCounts(nested);
    return Object.entries(raw)
        .filter(([key, value]) => !TOTAL_KEYS.has(key.toLowerCase()) && !/^total/i.test(key) && numberish(value) !== null)
        .map(([key, value]) => ({ status: key.toUpperCase(), count: numberish(value) as number }));
}

/** Revenue from [{ currency, amount }], { KES: 1200 } or { currency, amount } / a bare number. */
export function toCurrencyAmounts(raw: unknown, fallbackCurrency = "KES"): CurrencyAmount[] {
    if (raw === undefined || raw === null) return [];
    const asNumber = numberish(raw);
    if (asNumber !== null) return [{ currency: fallbackCurrency, amount: asNumber }];
    if (Array.isArray(raw)) {
        return raw.flatMap((item) => {
            const o = isObject(item) ? item : {};
            const currency = pick(o, ["currency", "currencyCode", "code"]);
            const amount = numberish(pick(o, ["amount", "total", "revenue", "value", "sum", "totalAmount"]));
            return typeof currency === "string" && amount !== null ? [{ currency: currency.toUpperCase(), amount }] : [];
        });
    }
    if (!isObject(raw)) return [];
    const single = pick(raw, ["currency", "currencyCode"]);
    if (typeof single === "string") return toCurrencyAmounts([raw]);
    const nested = pick(raw, ["byCurrency", "revenueByCurrency", "totals", "amounts"]);
    if (nested !== undefined) return toCurrencyAmounts(nested, fallbackCurrency);
    return Object.entries(raw)
        .filter(([key, value]) => /^[A-Za-z]{3}$/.test(key) && numberish(value) !== null)
        .map(([key, value]) => ({ currency: key.toUpperCase(), amount: numberish(value) as number }));
}

function statusSection(root: Json, names: string[], statusMapNames: string[], totalNames: string[]) {
    const section = pick(root, names);
    const sectionObject = isObject(section) ? section : {};
    const byStatus = toStatusCounts(pick(root, statusMapNames) ?? section);
    const total =
        numberish(section) ??
        numberish(pick(sectionObject, ["total", "count", "all"])) ??
        pickNumber([root], totalNames) ??
        (byStatus.length ? byStatus.reduce((sum, item) => sum + item.count, 0) : null);
    return { total, byStatus };
}

/**
 * GET /api/v1/admin/stats → AdminDashboardStats. Accepts nested
 * ({ users: { total, active … }, properties: { byStatus … } }) or flat
 * ({ totalUsers, activeUsers, propertiesByStatus, revenueByCurrency … })
 * shapes. Figures the backend doesn't report stay null (shown as "—").
 */
export function normalizeAdminStats(raw: unknown): AdminDashboardStats {
    const value = unwrapData(raw);
    const root = isObject(value) ? value : {};
    const usersRaw = pick(root, ["users", "userStats", "userCounts"]);
    const users = isObject(usersRaw) ? usersRaw : {};
    const sources = [users, root];

    const stats: AdminDashboardStats = {
        users: {
            total: numberish(usersRaw) ?? pickNumber(sources, ["total", "totalUsers", "userCount", "usersTotal", "count"]),
            active: pickNumber(sources, ["active", "activeUsers", "activeUserCount", "enabled", "enabledUsers"]),
            verified: pickNumber(sources, ["verified", "verifiedUsers", "emailVerified", "verifiedUserCount"]),
            unverified: pickNumber(sources, ["unverified", "unverifiedUsers", "emailUnverified", "unverifiedUserCount"]),
            owners: pickNumber(sources, ["owners", "ownerCount", "totalOwners", "owner"]),
            admins: pickNumber(sources, ["admins", "administrators", "adminCount", "totalAdmins", "admin"]),
        },
        properties: statusSection(root, ["properties", "propertyStats"], ["propertiesByStatus", "propertyStatusCounts", "propertyStatuses"], ["totalProperties", "propertyCount"]),
        bookings: statusSection(root, ["bookings", "bookingStats"], ["bookingsByStatus", "bookingStatusCounts", "bookingStatuses"], ["totalBookings", "bookingCount"]),
        payments: statusSection(root, ["payments", "paymentStats"], ["paymentsByStatus", "paymentStatusCounts", "paymentStatuses"], ["totalPayments", "paymentCount"]),
        revenue: toCurrencyAmounts(
            pick(root, ["revenueByCurrency", "successfulRevenue", "successfulRevenueByCurrency", "revenue", "totalRevenue"]) ??
            (isObject(pick(root, ["payments"])) ? pick(pick(root, ["payments"]) as Json, ["revenue", "revenueByCurrency"]) : undefined),
        ),
    };

    if (stats.users.unverified === null && stats.users.total !== null && stats.users.verified !== null) {
        stats.users.unverified = Math.max(0, stats.users.total - stats.users.verified);
    }
    const missing = [
        stats.users.total === null && "users.total",
        !stats.properties.byStatus.length && "properties by status",
        !stats.bookings.byStatus.length && "bookings by status",
        !stats.payments.byStatus.length && "payments by status",
        !stats.revenue.length && "revenue by currency",
    ].filter(Boolean);
    if (missing.length) {
        reportContract("GET /admin/stats", `could not find ${missing.join(", ")} — received keys [${Object.keys(root).join(", ")}].`);
    }
    return stats;
}

/** Account status from active/enabled booleans or a status label. */
function accountActive(u: Json): { active: boolean | null; accountStatus: string | null } {
    const label = pick(u, ["status", "accountStatus", "userStatus"]);
    const flag = pick(u, ["active", "enabled", "isActive", "isEnabled"]);
    const accountStatus = typeof label === "string" ? label.toUpperCase() : null;
    if (typeof flag === "boolean") return { active: flag, accountStatus };
    if (accountStatus) return { active: accountStatus === "ACTIVE" || accountStatus === "ENABLED", accountStatus };
    return { active: null, accountStatus };
}

export function normalizeAdminUser(raw: unknown): AdminUser {
    const value = unwrapData(raw);
    const u = isObject(value) ? value : {};
    return {
        ...normalizeUser(u),
        ...accountActive(u),
        lastLoginAt: toIsoDateTime(pick(u, ["lastLoginAt", "lastLogin", "lastSignInAt"])),
    };
}

export function normalizeAdminProperty(raw: unknown): AdminProperty {
    const p = isObject(raw) ? raw : {};
    const owner = isObject(p.owner) ? p.owner : {};
    const ownerName =
        str(p.ownerName).trim() ||
        [str(owner.firstName), str(owner.lastName)].filter(Boolean).join(" ").trim() ||
        str(owner.fullName ?? owner.name).trim();
    const summary = normalizePropertySummary(p);
    return {
        ...summary,
        status: str(p.status, "DRAFT").toUpperCase() as AdminProperty["status"],
        description: str(p.description),
        ownerName,
        ownerEmail: str(p.ownerEmail ?? owner.email),
        updatedAt: toIsoDateTime(p.updatedAt) ?? "",
    };
}

export function normalizeContactEnquiry(raw: unknown): ContactEnquiry {
    const item = isObject(raw) ? raw : {};
    return {
        id: str(item.id),
        name: str(item.name),
        email: str(item.email),
        subject: str(item.subject),
        message: str(item.message),
        status: str(item.status, "NEW").toUpperCase() as ContactEnquiryStatus,
        createdAt: toIsoDateTime(item.createdAt) ?? "",
        updatedAt: toIsoDateTime(item.updatedAt) ?? "",
    };
}

export function normalizeAdminNotification(raw: unknown): AdminNotification {
    const n = isObject(raw) ? raw : {};
    const recipient = pick(n, ["recipient", "recipientEmail", "email", "to"]);
    return {
        id: str(n.id ?? n.notificationId),
        title: str(n.title ?? n.subject),
        message: str(n.message ?? n.body ?? n.content),
        audience: strOrNull(n.audience ?? n.recipientType),
        channel: strOrNull(n.channel ?? (Array.isArray(n.channels) ? (n.channels as unknown[]).join(" + ") : n.channels)),
        status: strOrNull(n.status ?? n.deliveryStatus),
        recipient: typeof recipient === "string" ? recipient : null,
        recipientCount: numberish(pick(n, ["recipientCount", "recipients", "deliveredCount", "totalRecipients"])),
        failureReason: strOrNull(n.failureReason ?? n.error ?? n.lastError),
        createdAt: toIsoDateTime(n.createdAt) ?? "",
        sentAt: toIsoDateTime(n.sentAt ?? n.deliveredAt),
    };
}

/* -------------------------------------------------------------------------- */
/* Assistant                                                                   */
/* -------------------------------------------------------------------------- */

function chatRole(value: unknown): ChatRole {
    const v = typeof value === "string" ? value.toUpperCase() : "";
    if (/^(ASSISTANT|AI|BOT|MODEL|SYSTEM_ASSISTANT)$/.test(v)) return "assistant";
    if (v === "SYSTEM") return "system";
    return "user";
}

export function normalizeChatMessage(raw: unknown, fallbackRole: ChatRole = "assistant"): ChatMessage {
    if (typeof raw === "string") return { id: "", role: fallbackRole, content: raw, createdAt: "" };
    const m = isObject(raw) ? raw : {};
    const roleValue = pick(m, ["role", "sender", "author", "senderType", "messageRole", "type"]);
    return {
        id: str(m.id ?? m.messageId),
        role: roleValue === undefined ? fallbackRole : chatRole(roleValue),
        content: str(pick(m, ["content", "message", "text", "body", "response", "answer"])),
        createdAt: toIsoDateTime(m.createdAt ?? m.sentAt ?? m.timestamp) ?? "",
    };
}

export function normalizeConversation(raw: unknown): Conversation {
    const value = unwrapData(raw);
    const c = isObject(value) ? value : {};
    const messagesRaw = pick(c, ["messages", "items", "history"]);
    const messages = Array.isArray(messagesRaw)
        ? messagesRaw.map((item) => normalizeChatMessage(item, "user")).filter((m) => m.content)
        : [];
    const last = pick(c, ["lastMessage", "lastMessagePreview", "preview", "latestMessage"]);
    return {
        id: str(c.id ?? c.conversationId),
        title: str(c.title, "").trim() || "Conversation",
        createdAt: toIsoDateTime(c.createdAt) ?? "",
        updatedAt: toIsoDateTime(c.updatedAt ?? c.lastMessageAt) ?? "",
        lastMessage:
            typeof last === "string" ? last : isObject(last) ? normalizeChatMessage(last).content || null : null,
        messageCount: numberish(pick(c, ["messageCount", "messagesCount"])) ?? (Array.isArray(messagesRaw) ? messages.length : null),
        messages,
    };
}

export type SendResult =
    | { kind: "reply"; userMessage: ChatMessage | null; reply: ChatMessage }
    | { kind: "conversation"; conversation: Conversation }
    /** Response shape not recognised — reload the conversation (authoritative). */
    | { kind: "reload" };

/**
 * POST /assistant/conversations/{id}/messages response. Accepts the updated
 * conversation, an exchange ({ userMessage, assistantMessage }), a reply
 * ({ reply | response | answer | assistant }), a single assistant message, or
 * a plain string. Anything else triggers a reload.
 */
export function normalizeSendResult(raw: unknown): SendResult {
    const value = unwrapData(raw);
    if (typeof value === "string" && value.trim()) {
        return { kind: "reply", userMessage: null, reply: normalizeChatMessage(value, "assistant") };
    }
    if (!isObject(value)) return { kind: "reload" };
    if (Array.isArray(pick(value, ["messages"]))) return { kind: "conversation", conversation: normalizeConversation(value) };
    const replyRaw = pick(value, ["assistantMessage", "reply", "response", "answer", "assistant", "aiMessage", "assistantResponse"]);
    if (replyRaw !== undefined) {
        const reply = normalizeChatMessage(replyRaw, "assistant");
        if (!reply.content) return { kind: "reload" };
        const userRaw = pick(value, ["userMessage", "message", "question"]);
        return {
            kind: "reply",
            userMessage: isObject(userRaw) ? normalizeChatMessage(userRaw, "user") : null,
            reply: { ...reply, role: "assistant" },
        };
    }
    const single = normalizeChatMessage(value, "assistant");
    if (single.content && single.role === "assistant") return { kind: "reply", userMessage: null, reply: single };
    return { kind: "reload" };
}

export function normalizeKnowledgeEntry(raw: unknown): KnowledgeEntry {
    const k = isObject(raw) ? raw : {};
    const createdBy = pick(k, ["createdBy", "author", "createdByEmail"]);
    return {
        id: str(k.id ?? k.entryId),
        title: str(pick(k, ["title", "question", "name", "topic"])),
        content: str(pick(k, ["content", "answer", "body", "text"])),
        category: strOrNull(pick(k, ["category", "tag", "section"])),
        createdAt: toIsoDateTime(k.createdAt) ?? "",
        createdBy:
            typeof createdBy === "string" ? createdBy : isObject(createdBy) ? strOrNull(createdBy.email ?? createdBy.name) : null,
    };
}

/**
 * GET /api/v1/owner/stats → OwnerDashboardStats. Accepts nested
 * ({ properties: { total, byStatus }, bookings: {...}, revenue: [...] }) or flat
 * ({ totalProperties, bookingsByStatus, revenueByCurrency, upcomingCheckIns … })
 * shapes. Figures the backend doesn't report stay null (shown as "—").
 */
export function normalizeOwnerStats(raw: unknown): OwnerDashboardStats {
    const value = unwrapData(raw);
    const root = isObject(value) ? value : {};
    const roomsRaw = pick(root, ["rooms", "roomStats"]);
    const rooms = isObject(roomsRaw) ? roomsRaw : {};
    const bookingsRaw = pick(root, ["bookings", "bookingStats"]);
    const bookingsObj = isObject(bookingsRaw) ? bookingsRaw : {};
    const occupancy = pickNumber([root], ["occupancyRate", "occupancy", "occupancyPercent"]);
    const stats: OwnerDashboardStats = {
        properties: statusSection(root, ["properties", "propertyStats"], ["propertiesByStatus", "propertyStatusCounts"], ["totalProperties", "propertyCount"]),
        rooms: {
            total: numberish(roomsRaw) ?? pickNumber([rooms], ["total", "count"]) ?? pickNumber([root], ["totalRooms", "roomCount"]),
            active: pickNumber([rooms], ["active", "activeRooms"]) ?? pickNumber([root], ["activeRooms"]),
        },
        bookings: statusSection(root, ["bookings", "bookingStats"], ["bookingsByStatus", "bookingStatusCounts"], ["totalBookings", "bookingCount"]),
        upcomingCheckIns: pickNumber([root, bookingsObj], ["upcomingCheckIns", "upcomingArrivals", "upcomingBookings", "upcoming"]),
        occupancyRate: occupancy === null ? null : occupancy <= 1 ? Math.round(occupancy * 1000) / 10 : occupancy,
        revenue: toCurrencyAmounts(
            pick(root, ["revenueByCurrency", "successfulRevenue", "successfulRevenueByCurrency", "revenue", "totalRevenue"]) ??
            (isObject(bookingsRaw) ? pick(bookingsObj, ["revenue", "revenueByCurrency"]) : undefined),
        ),
    };
    const missing = [
        stats.properties.total === null && "properties",
        stats.bookings.total === null && !stats.bookings.byStatus.length && "bookings",
        !stats.revenue.length && "revenue by currency",
    ].filter(Boolean);
    if (missing.length) {
        reportContract("GET /owner/stats", `could not find ${missing.join(", ")} — received keys [${Object.keys(root).join(", ")}].`);
    }
    return stats;
}
