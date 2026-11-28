"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { catalogueService } from "@/lib/api/services";
import { ApiClientError } from "@/lib/api/client";
import { addDaysIso, formatCurrency, formatDate } from "@/lib/format";
import { useToday } from "@/hooks/use-today";
import type { AvailabilityResult } from "@/types";
import { Alert, Button, Field, Input, Select } from "@/components/ui/primitives";

/**
 * Live availability: GET /properties/{id}/availability?checkIn&checkOut&guests&bookingScope.
 * Rooms are always checked; the whole property only when it is offered.
 */
export function AvailabilityChecker({
                                        propertyId,
                                        initialCheckIn,
                                        initialCheckOut,
                                        initialGuests,
                                        maxGuests,
                                        offersWholeProperty = false,
                                        rooms = [],
                                    }: {
    propertyId: string;
    initialCheckIn?: string;
    initialCheckOut?: string;
    initialGuests?: number;
    /** Property capacity (maxGuests); limits the guest selector. */
    maxGuests?: number | null;
    offersWholeProperty?: boolean;
    /** Used to name rooms when the response has roomName: null. */
    rooms?: { id: string; name: string }[];
}) {
    const today = useToday();
    const guestLimit = Math.max(1, Math.min(maxGuests ?? 12, 30));
    const [checkInInput, setCheckIn] = useState(initialCheckIn ?? "");
    const [checkOutInput, setCheckOut] = useState(initialCheckOut ?? "");
    const [guests, setGuests] = useState(Math.min(initialGuests ?? 2, guestLimit));
    const checkIn = checkInInput || today || "";
    const checkOut = checkOutInput || (checkIn ? addDaysIso(2, checkIn) : "");
    const [result, setResult] = useState<AvailabilityResult | null>(null);
    // Start in the loading state when dates arrive via the URL, so the effect
    // below never has to set state synchronously.
    const [loading, setLoading] = useState(Boolean(initialCheckIn && initialCheckOut));
    const [error, setError] = useState<string | null>(null);
    const roomNames = useMemo(() => Object.fromEntries(rooms.map((room) => [room.id, room.name])), [rooms]);

    useEffect(() => {
        if (!initialCheckIn || !initialCheckOut) return;
        let cancelled = false;
        catalogueService
            .availability(propertyId, {
                checkIn: initialCheckIn,
                checkOut: initialCheckOut,
                guests: Math.min(initialGuests ?? 2, guestLimit),
                includeWholeProperty: offersWholeProperty,
                roomNames,
            })
            .then((value) => {
                if (!cancelled) setResult(value);
            })
            .catch(() => undefined)
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [propertyId, initialCheckIn, initialCheckOut, initialGuests, guestLimit, offersWholeProperty, roomNames]);

    const check = async (event: React.FormEvent) => {
        event.preventDefault();
        setError(null);
        if (!checkIn || !checkOut) {
            setError("Choose your arrival and departure dates.");
            return;
        }
        if (checkOut <= checkIn) {
            setError("Check-out must be after check-in.");
            return;
        }
        setLoading(true);
        try {
            setResult(
                await catalogueService.availability(propertyId, {
                    checkIn,
                    checkOut,
                    guests,
                    includeWholeProperty: offersWholeProperty,
                    roomNames,
                }),
            );
        } catch (caught) {
            setError(caught instanceof ApiClientError ? caught.message : "Availability could not be checked. Please try again.");
            setResult(null);
        } finally {
            setLoading(false);
        }
    };

    const bookingHref = `/booking/${encodeURIComponent(propertyId)}?checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`;
    const anyAvailable = Boolean(result && (result.rooms.some((room) => room.available) || result.wholeProperty?.available));

    return (
        <div className="rounded-2xl border border-sand bg-white p-5">
            <h2 className="text-lg">Check availability</h2>
            <form onSubmit={check} className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field label="Arrival" htmlFor="availability-check-in">
                    <Input id="availability-check-in" type="date" value={checkIn} min={today ?? undefined} onChange={(event) => setCheckIn(event.target.value)} required />
                </Field>
                <Field label="Departure" htmlFor="availability-check-out">
                    <Input id="availability-check-out" type="date" value={checkOut} min={checkIn || undefined} onChange={(event) => setCheckOut(event.target.value)} required />
                </Field>
                <Field label="Guests" htmlFor="availability-guests" className="sm:col-span-2">
                    <Select id="availability-guests" value={guests} onChange={(event) => setGuests(Number(event.target.value))}>
                        {Array.from({ length: guestLimit }, (_, index) => index + 1).map((count) => (
                            <option key={count} value={count}>
                                {count} guest{count === 1 ? "" : "s"}
                            </option>
                        ))}
                    </Select>
                </Field>
                <div className="sm:col-span-2">
                    <Button type="submit" disabled={loading} className="w-full">
                        {loading ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                Checking live calendar…
                            </>
                        ) : (
                            "Check these dates"
                        )}
                    </Button>
                </div>
            </form>

            {error ? (
                <div className="mt-4">
                    <Alert tone="danger" title="Could not check availability">{error}</Alert>
                </div>
            ) : null}

            {result ? (
                <div className="mt-4 space-y-3" aria-live="polite">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-antique">
                        {formatDate(result.checkIn)} · {result.nights} {result.nights === 1 ? "night" : "nights"} · {result.guests} guest{result.guests === 1 ? "" : "s"}
                    </p>
                    <ul className="space-y-2">
                        {result.rooms.map((room) => (
                            <li key={room.roomId} className="flex items-start justify-between gap-3 rounded-xl bg-ivory px-3 py-2.5">
                <span>
                  <span className="block text-sm font-medium text-forest">{room.name}</span>
                    {room.nightlyRate !== null ? (
                        <span className="text-xs text-charcoal/55">{formatCurrency(room.nightlyRate, room.currency)} / night</span>
                    ) : null}
                </span>
                                <AvailabilityBadge available={room.available} label={room.available ? `${room.remaining} available` : "Not available"} />
                            </li>
                        ))}
                        {result.wholeProperty ? (
                            <li className="flex items-start justify-between gap-3 rounded-xl bg-ivory px-3 py-2.5">
                <span>
                  <span className="block text-sm font-medium text-forest">Entire property</span>
                    {result.wholeProperty.nightlyRate !== null ? (
                        <span className="text-xs text-charcoal/55">{formatCurrency(result.wholeProperty.nightlyRate, result.wholeProperty.currency)} / night</span>
                    ) : null}
                </span>
                                <AvailabilityBadge available={result.wholeProperty.available} label={result.wholeProperty.available ? "Available" : "Not available"} />
                            </li>
                        ) : null}
                        {result.rooms.length === 0 && !result.wholeProperty ? (
                            <li className="rounded-xl bg-ivory px-3 py-2.5 text-sm text-charcoal/60">
                                Nothing is available for {result.guests} guest{result.guests === 1 ? "" : "s"} on these dates. Try other dates or fewer guests.
                            </li>
                        ) : null}
                    </ul>
                    {result.notes.map((note) => (
                        <p key={note} className="text-xs text-warning">{note}</p>
                    ))}
                    <p className="text-[0.7rem] leading-relaxed text-charcoal/50">
                        Availability reflects confirmed and pending reservations as of now and is re-validated when your reservation is submitted.
                    </p>
                    {anyAvailable ? (
                        <Link href={bookingHref}>
                            <Button className="w-full">Continue to reservation</Button>
                        </Link>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}

function AvailabilityBadge({ available, label }: { available: boolean; label: string }) {
    return (
        <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold ${available ? "text-success" : "text-danger"}`}>
      {available ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />}
            {label}
    </span>
    );
}
