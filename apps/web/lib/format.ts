import type { BookingStatus, PaymentStatus, PropertyStatus } from "@/types";

/**
 * Whole amounts show no decimals ("Ksh 4,500"); amounts with cents keep
 * both digits ("Ksh 4,500.50") so prices are never silently rounded.
 */
export function formatCurrency(amount: number, currency = "KES"): string {
    const hasCents = Math.round(amount * 100) % 100 !== 0;
    try {
        return new Intl.NumberFormat("en-KE", {
            style: "currency",
            currency,
            minimumFractionDigits: hasCents ? 2 : 0,
            maximumFractionDigits: hasCents ? 2 : 0,
        }).format(amount);
    } catch {
        // Unknown currency code from the backend: show the code rather than crash.
        return `${currency} ${amount.toLocaleString("en-KE", { minimumFractionDigits: hasCents ? 2 : 0, maximumFractionDigits: 2 })}`;
    }
}

/* -------------------------------------------------------------------------- */
/* Dates                                                                       */
/* -------------------------------------------------------------------------- */
/*
 * Spring Boot / Jackson can serialise dates in several shapes. All of them are
 * accepted here, and nothing in this module ever throws: an unreadable value
 * renders as a fallback ("—") instead of crashing the page with
 * `RangeError: Invalid time value`.
 *
 *   "2026-11-05"                                LocalDate (calendar date)
 *   "2026-11-05T10:08:35.855123456Z"            Instant (any fraction precision)
 *   "2026-11-05T13:08:35+03:00"                 OffsetDateTime
 *   "2026-11-05T13:08:35+03:00[Africa/Nairobi]" ZonedDateTime
 *   "2026-11-05T10:08:35.123456" / "… 10:08:35" LocalDateTime (no zone)
 *   [2026, 11, 5] / [2026, 11, 5, 10, 8, 35, 855000000]   WRITE_DATES_AS_TIMESTAMPS
 *   1793873315 / 1793873315855                  epoch seconds / milliseconds
 */

export const BUSINESS_TIME_ZONE = "Africa/Nairobi";
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (value: number, length = 2) => String(value).padStart(length, "0");

function validCalendarDate(year: number, month: number, day: number): boolean {
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    const probe = new Date(Date.UTC(year, month - 1, day));
    return probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

/** Strict "YYYY-MM-DD" check that also rejects impossible dates (2026-02-30). */
export function isIsoDate(value: unknown): value is string {
    if (typeof value !== "string") return false;
    const match = DATE_ONLY.exec(value);
    return Boolean(match && validCalendarDate(Number(match[1]), Number(match[2]), Number(match[3])));
}

/** A calendar date (no time) from any supported shape, as "YYYY-MM-DD", or null. */
function calendarPart(value: unknown): string | null {
    if (typeof value === "string" && isIsoDate(value.trim())) return value.trim();
    if (Array.isArray(value) && value.length === 3 && value.every((n) => Number.isInteger(n))) {
        const [y, m, d] = value as number[];
        return validCalendarDate(y, m, d) ? `${pad(y, 4)}-${pad(m)}-${pad(d)}` : null;
    }
    return null;
}

/** Any supported date value → Date, or null when it cannot be read. */
export function parseDateValue(value: unknown): Date | null {
    if (value === null || value === undefined || value === "") return null;

    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

    if (typeof value === "number") {
        if (!Number.isFinite(value)) return null;
        // Below 1e11 the value is in seconds (that is the year 5138 in milliseconds).
        const date = new Date(Math.abs(value) < 1e11 ? value * 1000 : value);
        return Number.isNaN(date.getTime()) ? null : date;
    }

    const calendar = calendarPart(value);
    if (calendar) return new Date(`${calendar}T12:00:00Z`);

    if (Array.isArray(value)) {
        if (value.length < 5 || !value.every((n) => Number.isInteger(n))) return null;
        const [y, m, d, h = 0, mi = 0, sec = 0, nanos = 0] = value as number[];
        if (!validCalendarDate(y, m, d)) return null;
        return parseDateValue(
            `${pad(y, 4)}-${pad(m)}-${pad(d)}T${pad(h)}:${pad(mi)}:${pad(sec)}.${pad(Math.floor(nanos / 1e6), 3)}`,
        );
    }

    if (typeof value !== "string") return null;
    let text = value.trim();
    if (/^-?\d+(\.\d+)?$/.test(text)) return parseDateValue(Number(text));
    // JavaScript silently rolls impossible dates over (2026-02-30 → 2 March): reject them.
    const leading = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
    if (leading && !validCalendarDate(Number(leading[1]), Number(leading[2]), Number(leading[3]))) return null;
    text = text
        .replace(/\[[^\]]+\]$/, "") // ZonedDateTime region suffix
        .replace(/^(\d{4}-\d{2}-\d{2})[ T]/, "$1T") // "date time" → ISO
        .replace(/(\.\d{3})\d+/, "$1"); // nanoseconds → milliseconds
    const date = new Date(text);
    return Number.isNaN(date.getTime()) ? null : date;
}

/** Any supported value → "YYYY-MM-DD" (business time zone for instants), or null. */
export function toCalendarDate(value: unknown): string | null {
    const calendar = calendarPart(value);
    if (calendar) return calendar;
    const date = parseDateValue(value);
    if (!date) return null;
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: BUSINESS_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(date);
}

/** Any supported value → ISO-8601 instant string, or null. */
export function toIsoDateTime(value: unknown): string | null {
    return parseDateValue(value)?.toISOString() ?? null;
}

/**
 * "5 Nov 2026". Calendar dates are shown exactly as given (no time-zone
 * shift); instants are shown as the date in Nairobi.
 */
export function formatDate(value: unknown, fallback = "—"): string {
    const calendar = calendarPart(value);
    const date = calendar ? new Date(`${calendar}T12:00:00Z`) : parseDateValue(value);
    if (!date) return fallback;
    return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: calendar ? "UTC" : BUSINESS_TIME_ZONE,
    }).format(date);
}

/** "5 Nov 2026, 13:08" in Nairobi time. */
export function formatDateTime(value: unknown, fallback = "—"): string {
    const date = parseDateValue(value);
    if (!date) return fallback;
    return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: BUSINESS_TIME_ZONE,
    }).format(date);
}

export function formatRange(checkIn: unknown, checkOut: unknown): string {
    const start = formatDate(checkIn, "");
    const end = formatDate(checkOut, "");
    if (start && end) return `${start} – ${end}`;
    if (start) return `From ${start}`;
    if (end) return `Until ${end}`;
    return "Dates to be confirmed";
}

/** "YYYY-MM-DD" for a Date (UTC), or "" if the Date is invalid. */
export function toIsoDate(date: Date): string {
    return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

export function todayIso(): string {
    return toIsoDate(new Date());
}

/**
 * Adds days to today, or to `from` (a Date or "YYYY-MM-DD"). Returns "" when
 * `from` is not a valid date, so a malformed URL value can never throw.
 */
export function addDaysIso(days: number, from: Date | string = new Date()): string {
    const base =
        typeof from === "string"
            ? isIsoDate(from)
                ? new Date(`${from}T12:00:00Z`)
                : null
            : Number.isNaN(from.getTime())
                ? null
                : new Date(from);
    if (!base) return "";
    base.setUTCDate(base.getUTCDate() + days);
    return toIsoDate(base);
}

/** Nights between two "YYYY-MM-DD" dates; 0 when either is invalid. */
export function nightsBetween(checkIn: unknown, checkOut: unknown): number {
    if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) return 0;
    const start = Date.parse(`${checkIn}T00:00:00Z`);
    const end = Date.parse(`${checkOut}T00:00:00Z`);
    return Math.max(0, Math.round((end - start) / 86_400_000));
}

/** URL query value → "YYYY-MM-DD" or undefined (never trusts raw input). */
export function sanitizeIsoDate(value: unknown): string | undefined {
    const raw = Array.isArray(value) ? value[0] : value;
    return isIsoDate(raw) ? raw : undefined;
}

const bookingMeta: Record<BookingStatus, { label: string; tone: string }> = {
    PENDING_PAYMENT: { label: "Awaiting payment", tone: "warning" },
    CONFIRMED: { label: "Confirmed", tone: "success" },
    CANCELLED: { label: "Cancelled", tone: "danger" },
    EXPIRED: { label: "Expired", tone: "neutral" },
};

const paymentMeta: Record<PaymentStatus, { label: string; tone: string }> = {
    INITIATED: { label: "Initiated", tone: "neutral" },
    PENDING: { label: "Pending verification", tone: "warning" },
    SUCCESS: { label: "Paid", tone: "success" },
    FAILED: { label: "Failed", tone: "danger" },
    CANCELLED: { label: "Cancelled", tone: "neutral" },
};

const propertyMeta: Record<PropertyStatus, { label: string; tone: string }> = {
    DRAFT: { label: "Draft", tone: "neutral" },
    PUBLISHED: { label: "Published", tone: "success" },
    SUSPENDED: { label: "Suspended", tone: "danger" },
    ARCHIVED: { label: "Archived", tone: "warning" },
};

export const bookingStatusMeta = (status: BookingStatus) =>
    bookingMeta[status] ?? { label: status, tone: "neutral" };
export const paymentStatusMeta = (status: PaymentStatus | null) =>
    status ? paymentMeta[status] ?? { label: status, tone: "neutral" } : { label: "No payment", tone: "neutral" };
export const propertyStatusMeta = (status: PropertyStatus) =>
    propertyMeta[status] ?? { label: status, tone: "neutral" };

export const isUpcoming = (checkIn: string, status: BookingStatus) =>
    status === "CONFIRMED" && isIsoDate(checkIn) && checkIn >= todayIso();

export function humanReservationType(value: string): string {
    return value === "WHOLE_PROPERTY" ? "Entire residence" : "Private room";
}

/** "PENDING_PAYMENT" → "Pending payment" for statuses not in a fixed map. */
export function humanizeStatus(value: string | null | undefined): string {
    if (!value) return "—";
    const text = value.replace(/^ROLE_/, "").replace(/[_-]+/g, " ").toLowerCase().trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Badge tone for any status label (payments, bookings, notifications, users). */
export function statusTone(value: string | null | undefined): string {
    const v = (value ?? "").toUpperCase();
    if (/(SUCCESS|PAID|CONFIRMED|PUBLISHED|ACTIVE|DELIVERED|SENT|VERIFIED|COMPLETED)/.test(v)) return "success";
    if (/(FAIL|ERROR|CANCEL|SUSPEND|DISABLED|INACTIVE|REJECT|BOUNCED|EXPIRED)/.test(v)) return "danger";
    if (/(PENDING|INITIATED|PROCESSING|QUEUED|RETRY|ARCHIVED)/.test(v)) return "warning";
    return "neutral";
}

/** "GUESTHOUSE" → "Guesthouse"; null → null. */
export function propertyTypeLabel(value: string | null | undefined): string | null {
    return value ? humanizeStatus(value) : null;
}

/** Maps link only when the owner supplied coordinates (never invented). */
export function mapsUrl(latitude: number | null, longitude: number | null): string | null {
    if (latitude === null || longitude === null) return null;
    return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}
