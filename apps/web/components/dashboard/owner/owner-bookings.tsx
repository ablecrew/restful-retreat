import Link from "next/link";
import { CalendarDays, ChevronRight, Users } from "lucide-react";
import { Badge, Button, Field, Input, Select, buttonClasses, cx } from "@/components/ui/primitives";
import { formatCurrency, formatRange, humanizeStatus, statusTone } from "@/lib/format";
import { isUsableId } from "@/lib/api/ids";
import type { Booking, StatusCount } from "@/types";

/** Shown when /owner/stats doesn't report which statuses exist. */
export const DEFAULT_BOOKING_STATUSES = ["PENDING_PAYMENT", "CONFIRMED", "CANCELLED", "COMPLETED", "EXPIRED"];

export function bookingStatusOptions(fromStats: StatusCount[] = [], current?: string): string[] {
    const statuses = fromStats.length ? fromStats.map((item) => item.status) : DEFAULT_BOOKING_STATUSES;
    return Array.from(new Set([...statuses, ...(current ? [current] : [])]));
}

export function guestCount(booking: Booking): number {
    return booking.adults + booking.children;
}

/** One reservation in the owner's list — links to /owner/bookings/{id}. */
export function OwnerBookingRow({ booking }: { booking: Booking }) {
    const href = isUsableId(booking.id) ? `/owner/bookings/${encodeURIComponent(booking.id)}` : null;
    const body = (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusTone(booking.status)}>{humanizeStatus(booking.status)}</Badge>
                    {booking.paymentStatus ? <Badge tone={statusTone(booking.paymentStatus)}>Payment: {humanizeStatus(booking.paymentStatus)}</Badge> : null}
                    <span className="font-mono text-[0.68rem] text-charcoal/45">{booking.reference}</span>
                </div>
                <p className="mt-1.5 truncate text-sm font-semibold text-forest">
                    {booking.guestName || "Guest"} · {booking.propertyName}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-charcoal/60">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5 text-antique" aria-hidden="true" />
              {formatRange(booking.checkIn, booking.checkOut)}
              {booking.nights ? ` · ${booking.nights} night${booking.nights === 1 ? "" : "s"}` : ""}
          </span>
                    <span>{booking.roomName ?? "Entire property"}</span>
                    {guestCount(booking) ? (
                        <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-antique" aria-hidden="true" />
                            {guestCount(booking)} guest{guestCount(booking) === 1 ? "" : "s"}
            </span>
                    ) : null}
                </p>
            </div>
            <div className="flex items-center gap-2">
                <span className="font-serif text-lg text-forest">{formatCurrency(booking.totalAmount, booking.currency)}</span>
                {href ? <ChevronRight className="h-4 w-4 text-charcoal/40" aria-hidden="true" /> : null}
            </div>
        </div>
    );
    return (
        <li className="rounded-xl border border-sand bg-white transition hover:border-antique/50">
            {href ? (
                <Link href={href} className="block px-4 py-3">
                    {body}
                </Link>
            ) : (
                <div className="px-4 py-3">{body}</div>
            )}
        </li>
    );
}

/**
 * GET form → /owner/bookings?status&from&to. Works without JavaScript; the
 * server validates the dates before calling the backend.
 */
export function OwnerBookingFilters({
                                        status,
                                        from,
                                        to,
                                        statusOptions,
                                        counts,
                                        today,
                                    }: {
    status?: string;
    from?: string;
    to?: string;
    statusOptions: string[];
    counts: StatusCount[];
    today: string;
}) {
    const countFor = (value: string) => counts.find((item) => item.status === value)?.count;
    const quick = [
        { label: "All", href: "/owner/bookings", active: !status && !from && !to },
        { label: "Upcoming", href: `/owner/bookings?from=${today}`, active: from === today && !to && !status },
        ...["CONFIRMED", "PENDING_PAYMENT", "CANCELLED"]
            .filter((value) => statusOptions.includes(value))
            .map((value) => ({
                label: humanizeStatus(value),
                href: `/owner/bookings?status=${value}`,
                active: status === value && !from && !to,
            })),
    ];
    return (
        <div className="space-y-3">
            <nav aria-label="Quick filters" className="flex flex-wrap gap-2">
                {quick.map((item) => (
                    <Link
                        key={item.label}
                        href={item.href}
                        aria-current={item.active ? "page" : undefined}
                        className={cx(
                            "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                            item.active ? "border-forest bg-forest text-champagne" : "border-sand bg-white text-forest/70 hover:border-forest/40 hover:text-forest",
                        )}
                    >
                        {item.label}
                    </Link>
                ))}
            </nav>
            <form method="get" action="/owner/bookings" className="rounded-2xl border border-sand bg-white p-4" aria-label="Filter reservations">
                <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
                    <Field label="Status" htmlFor="filter-status">
                        <Select id="filter-status" name="status" defaultValue={status ?? ""}>
                            <option value="">All statuses</option>
                            {statusOptions.map((value) => (
                                <option key={value} value={value}>
                                    {humanizeStatus(value)}
                                    {countFor(value) !== undefined ? ` (${countFor(value)})` : ""}
                                </option>
                            ))}
                        </Select>
                    </Field>
                    <Field label="From" htmlFor="filter-from" hint="Stay dates">
                        <Input id="filter-from" name="from" type="date" defaultValue={from ?? ""} />
                    </Field>
                    <Field label="To" htmlFor="filter-to" hint="Stay dates">
                        <Input id="filter-to" name="to" type="date" defaultValue={to ?? ""} min={from || undefined} />
                    </Field>
                    <div className="flex gap-2 sm:pb-5">
                        <Button type="submit" size="sm">Apply</Button>
                        {status || from || to ? (
                            <Link href="/owner/bookings" className={buttonClasses("ghost", "sm")}>Clear</Link>
                        ) : null}
                    </div>
                </div>
            </form>
        </div>
    );
}
