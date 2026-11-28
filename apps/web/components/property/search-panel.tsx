"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarDays, Search, Users } from "lucide-react";
import { addDaysIso } from "@/lib/format";
import { useToday } from "@/hooks/use-today";
import { Button, Field, Input, Select } from "@/components/ui/primitives";

export function SearchPanel({
                                defaults,
                                variant = "hero",
                            }: {
    defaults?: { checkIn?: string; checkOut?: string; guests?: string };
    variant?: "hero" | "inline";
}) {
    const router = useRouter();
    const today = useToday();
    const [checkInInput, setCheckIn] = useState(defaults?.checkIn ?? "");
    const [checkOutInput, setCheckOut] = useState(defaults?.checkOut ?? "");
    const checkIn = checkInInput || today || "";
    const checkOut =
        checkOutInput || (checkIn ? addDaysIso(2, checkIn) : "");
    const [guests, setGuests] = useState(defaults?.guests ?? "2");
    const [error, setError] = useState<string | null>(null);

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (!checkIn || !checkOut) {
            setError("Choose your arrival and departure dates.");
            return;
        }
        if (checkOut <= checkIn) {
            setError("Check-out must be after check-in.");
            return;
        }
        setError(null);
        const params = new URLSearchParams({ checkIn, checkOut, guests });
        router.push(`/apartments?${params.toString()}`);
    };

    return (
        <form
            onSubmit={submit}
            className={
                variant === "hero"
                    ? "rounded-2xl border border-sand bg-white/97 p-4 shadow-card backdrop-blur sm:p-5"
                    : "rounded-2xl border border-sand bg-white p-4 sm:p-5"
            }
            aria-label="Search available stays"
        >
            <div className="grid gap-3 md:grid-cols-[1fr_1fr_0.8fr_auto] md:items-end">
                <Field label="Check in" htmlFor="search-check-in">
                    <div className="relative">
                        <CalendarDays
                            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-antique"
                            aria-hidden="true"
                        />
                        <Input
                            id="search-check-in"
                            type="date"
                            value={checkIn}
                            min={today ?? undefined}
                            onChange={(event) => setCheckIn(event.target.value)}
                            className="pl-9"
                            required
                        />
                    </div>
                </Field>
                <Field label="Check out" htmlFor="search-check-out">
                    <div className="relative">
                        <CalendarDays
                            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-antique"
                            aria-hidden="true"
                        />
                        <Input
                            id="search-check-out"
                            type="date"
                            value={checkOut}
                            min={checkIn || undefined}
                            onChange={(event) => setCheckOut(event.target.value)}
                            className="pl-9"
                            required
                        />
                    </div>
                </Field>
                <Field label="Guests" htmlFor="search-guests">
                    <div className="relative">
                        <Users
                            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-antique"
                            aria-hidden="true"
                        />
                        <Select
                            id="search-guests"
                            value={guests}
                            onChange={(event) => setGuests(event.target.value)}
                            className="pl-9"
                        >
                            {[1, 2, 3, 4, 5, 6, 8].map((count) => (
                                <option key={count} value={count}>
                                    {count} {count === 1 ? "guest" : "guests"}
                                </option>
                            ))}
                        </Select>
                    </div>
                </Field>
                <Button type="submit" size="lg" className="md:mb-0">
                    <Search className="h-4 w-4" aria-hidden="true" />
                    Search stays
                </Button>
            </div>
            {error ? (
                <p role="alert" className="mt-2 text-xs font-medium text-danger">
                    {error}
                </p>
            ) : (
                <p className="mt-3 text-[0.7rem] leading-relaxed text-charcoal/50">
                    Your dates are checked against live reservations at booking. Final
                    availability is always confirmed by the reservation service.
                </p>
            )}
        </form>
    );
}
