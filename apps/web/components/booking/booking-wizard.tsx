"use client";

import Image from "@/components/ui/app-image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
    ArrowLeft,
    ArrowRight,
    BedDouble,
    Check,
    CheckCircle2,
    Loader2,
    Home,
    Users,
} from "lucide-react";
import { Alert, Badge, Button, Field, Input, Select, Textarea, cx } from "@/components/ui/primitives";
import { ApiClientError } from "@/lib/api/client";
import { isUsableId } from "@/lib/api/ids";
import { bookingService, catalogueService } from "@/lib/api/services";
import { addDaysIso, formatCurrency, formatDate, humanizeStatus, nightsBetween, todayIso } from "@/lib/format";
import type { AvailabilityResult, PropertyDetail, PublicUser } from "@/types";
import { bookingFormSchema, toBookingRequest } from "@/lib/validation/schemas";

/** CreateBookingRequest field → wording used in the wizard. */
const BOOKING_FIELD_LABELS: Record<string, string> = {
    propertyId: "Property",
    roomId: "Room",
    bookingScope: "Room or entire property",
    checkIn: "Check-in",
    checkOut: "Check-out",
    guestsCount: "Guests",
    specialRequests: "Special requests",
};

const steps = [
    "Accommodation",
    "Dates & guests",
    "Your details",
    "Review",
    "Reservation",
] as const;

type Selection = {
    reservationType: "ROOM_ONLY" | "WHOLE_PROPERTY";
    roomId: string | null;
};

export function BookingWizard({
                                  property,
                                  user,
                                  initial,
                              }: {
    property: PropertyDetail;
    user: PublicUser | null;
    initial?: { checkIn?: string; checkOut?: string; roomId?: string; guests?: number };
}) {
    const router = useRouter();
    const wholeAvailable =
        property.reservationType !== "ROOM_ONLY" &&
        Boolean(property.wholePropertyPrice);

    const defaultRoom = property.rooms.find((room) => room.id === initial?.roomId);
    const [step, setStep] = useState(1);
    const [selection, setSelection] = useState<Selection>(() =>
        wholeAvailable && !defaultRoom
            ? { reservationType: "WHOLE_PROPERTY", roomId: null }
            : { reservationType: "ROOM_ONLY", roomId: defaultRoom?.id ?? property.rooms[0]?.id ?? null },
    );
    const [checkIn, setCheckIn] = useState(initial?.checkIn ?? todayIso());
    const [checkOut, setCheckOut] = useState(initial?.checkOut ?? addDaysIso(2));
    const [adults, setAdults] = useState(Math.min(Math.max(initial?.guests ?? (user ? 2 : 1), 1), 6));
    const [children, setChildren] = useState(0);
    const [specialRequests, setSpecialRequests] = useState("");
    const [acceptTerms, setAcceptTerms] = useState(false);
    const [acceptBookingPolicy, setAcceptBookingPolicy] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [availability, setAvailability] = useState<AvailabilityResult | null>(null);
    const [checking, setChecking] = useState(false);
    const [availabilityError, setAvailabilityError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [created, setCreated] = useState<{ id: string; reference: string; totalAmount: number; currency: string } | null>(null);

    const room = property.rooms.find((item) => item.id === selection.roomId) ?? null;
    const listedRate =
        selection.reservationType === "WHOLE_PROPERTY"
            ? property.wholePropertyPrice ?? 0
            : room?.pricePerNight ?? 0;
    /** Rate the backend quoted for these dates/guests (authoritative when present). */
    const liveRate =
        selection.reservationType === "WHOLE_PROPERTY"
            ? availability?.wholeProperty?.nightlyRate ?? null
            : availability?.rooms.find((item) => item.roomId === selection.roomId)?.nightlyRate ?? null;
    const nightlyRate = liveRate ?? listedRate;
    const nights = useMemo(() => nightsBetween(checkIn, checkOut), [checkIn, checkOut]);
    const capacity =
        selection.reservationType === "WHOLE_PROPERTY"
            ? property.wholePropertyCapacity ?? 0
            : room?.capacity ?? 0;
    const guestTotal = adults + children;
    const clientTotal = nightlyRate * nights;

    const availabilityForRoom = (roomId: string | null) => {
        if (!availability) return null;
        if (roomId === null) {
            if (!availability.wholeProperty) return null;
            return availability.wholeProperty.available
                ? { available: true, label: "Available" }
                : { available: false, label: "Not available for these dates" };
        }
        const entry = availability.rooms.find((item) => item.roomId === roomId);
        if (!entry) return null;
        return {
            available: entry.available,
            label: entry.available ? `${entry.remaining} available` : "Not available",
        };
    };

    const runAvailability = async () => {
        if (checkOut <= checkIn) {
            setAvailabilityError("Check-out must be after check-in.");
            setAvailability(null);
            return false;
        }
        setChecking(true);
        setAvailabilityError(null);
        try {
            const result = await catalogueService.availability(property.id, {
                checkIn,
                checkOut,
                guests: guestTotal,
                includeWholeProperty: wholeAvailable,
                roomNames: Object.fromEntries(property.rooms.map((item) => [item.id, item.name])),
            });
            setAvailability(result);
            // Block "Continue" when the backend says the selected option isn't available.
            const selected =
                selection.reservationType === "WHOLE_PROPERTY"
                    ? result.wholeProperty
                    : result.rooms.find((item) => item.roomId === selection.roomId);
            return !selected || selected.available;
        } catch (error) {
            setAvailability(null);
            setAvailabilityError(
                error instanceof ApiClientError
                    ? error.message
                    : "Availability could not be checked. Please try again.",
            );
            return false;
        } finally {
            setChecking(false);
        }
    };

    const canContinue = () => {
        if (step === 1) return Boolean(selection.roomId) || selection.reservationType === "WHOLE_PROPERTY";
        if (step === 2) return nights > 0 && capacity > 0 && guestTotal <= capacity && adults >= 1;
        if (step === 3) {
            return acceptTerms;
        }
        return true;
    };

    const next = async () => {
        setSubmitError(null);
        if (step === 2) {
            const ok = await runAvailability();
            if (!ok) return;
        }
        setStep((current) => Math.min(current + 1, 5));
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const back = () => {
        setSubmitError(null);
        setStep((current) => Math.max(1, current - 1));
    };

    const submit = async () => {
        if (submitting || created) return;
        const form = {
            propertyId: property.id,
            roomId: selection.reservationType === "WHOLE_PROPERTY" ? null : selection.roomId,
            bookingScope: selection.reservationType === "WHOLE_PROPERTY" ? ("WHOLE_PROPERTY" as const) : ("ROOM" as const),
            checkIn,
            checkOut,
            guestsCount: guestTotal,
            specialRequests,
            acceptTerms,
        };
        const parsed = bookingFormSchema.safeParse(form);
        if (!parsed.success) {
            const fieldErrors: Record<string, string> = {};
            for (const issue of parsed.error.issues) {
                fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
            }
            setErrors(fieldErrors);
            setSubmitError(Object.values(fieldErrors).join(" "));
            return;
        }
        setErrors({});
        setSubmitting(true);
        try {
            const booking = await bookingService.create(toBookingRequest(parsed.data));
            setCreated({
                id: booking.id,
                reference: booking.reference,
                totalAmount: booking.totalAmount,
                currency: booking.currency,
            });
            setStep(5);
            window.scrollTo({ top: 0, behavior: "smooth" });
        } catch (error) {
            if (error instanceof ApiClientError) {
                // Fields live on earlier steps, so list every backend field error in the alert.
                const details = Object.entries(error.fieldErrors).map(([field, message]) => `${BOOKING_FIELD_LABELS[field] ?? field}: ${message}`);
                setErrors(error.fieldErrors);
                setSubmitError([error.message, ...details].join("\n"));
                if (error.code === "NO_AVAILABILITY") {
                    setAvailability(null);
                }
            } else {
                setSubmitError("The reservation could not be created. Please try again.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
            <div>
                <ol className="flex flex-wrap items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em]">
                    {steps.map((label, index) => {
                        const number = index + 1;
                        const state = number === step ? "current" : number < step ? "done" : "todo";
                        return (
                            <li key={label} className="flex items-center gap-2">
                <span
                    className={cx(
                        "flex h-6 w-6 items-center justify-center rounded-full border text-[0.65rem]",
                        state === "current" && "border-forest bg-forest text-white",
                        state === "done" && "border-honey bg-honey text-forest",
                        state === "todo" && "border-sand bg-white text-charcoal/40",
                    )}
                    aria-hidden="true"
                >
                  {state === "done" ? <Check className="h-3 w-3" /> : number}
                </span>
                                <span className={state === "current" ? "text-forest" : "text-charcoal/45"}>
                  {label}
                </span>
                                {number < steps.length ? (
                                    <span className="mx-1 h-px w-4 bg-sand" aria-hidden="true" />
                                ) : null}
                            </li>
                        );
                    })}
                </ol>
                <p className="sr-only" aria-live="polite">
                    Step {step} of {steps.length}: {steps[step - 1]}
                </p>

                <div className="mt-6 space-y-6">
                    {submitError ? (
                        <Alert tone="danger" title="We could not continue">
                            <span className="whitespace-pre-line">{submitError}</span>
                        </Alert>
                    ) : null}

                    {step === 1 ? (
                        <section aria-labelledby="step-accommodation">
                            <h2 id="step-accommodation" className="text-2xl">
                                Choose your accommodation
                            </h2>
                            <p className="mt-1.5 text-sm text-charcoal/60">
                                Rates and capacities come from our published room records.
                            </p>
                            <div className="mt-5 space-y-3">
                                {wholeAvailable ? (
                                    <button
                                        type="button"
                                        onClick={() => setSelection({ reservationType: "WHOLE_PROPERTY", roomId: null })}
                                        aria-pressed={selection.reservationType === "WHOLE_PROPERTY"}
                                        className={cx(
                                            "flex w-full items-start justify-between gap-4 rounded-2xl border p-4 text-left transition",
                                            selection.reservationType === "WHOLE_PROPERTY"
                                                ? "border-antique bg-champagne/25"
                                                : "border-sand bg-white hover:border-antique/50",
                                        )}
                                    >
                    <span className="flex gap-3">
                      <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-forest text-champagne">
                        <Home className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-forest">
                          Entire residence
                        </span>
                        <span className="mt-0.5 block text-xs text-charcoal/60">
                          Whole-property reservation · sleeps up to{" "}
                            {property.wholePropertyCapacity ?? "—"}
                        </span>
                      </span>
                    </span>
                                        <span className="text-right">
                      <span className="block font-serif text-lg text-forest">
                        {formatCurrency(property.wholePropertyPrice ?? 0, property.currency)}
                      </span>
                      <span className="text-[0.65rem] text-charcoal/50">per night</span>
                    </span>
                                    </button>
                                ) : null}

                                {property.rooms.map((option) => {
                                    const live = availabilityForRoom(option.id);
                                    const selected =
                                        selection.reservationType === "ROOM_ONLY" && selection.roomId === option.id;
                                    return (
                                        <button
                                            key={option.id}
                                            type="button"
                                            onClick={() => setSelection({ reservationType: "ROOM_ONLY", roomId: option.id })}
                                            aria-pressed={selected}
                                            className={cx(
                                                "flex w-full gap-4 rounded-2xl border p-4 text-left transition",
                                                selected
                                                    ? "border-antique bg-champagne/25"
                                                    : "border-sand bg-white hover:border-antique/50",
                                            )}
                                        >
                      <span className="relative hidden h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-sand sm:block">
                        {option.imageUrl ? (
                            <Image
                                src={option.imageUrl}
                                alt=""
                                fill
                                sizes="96px"
                                className="object-cover"
                            />
                        ) : (
                            <span className="flex h-full items-center justify-center text-[0.55rem] uppercase tracking-[0.1em] text-antique">
                            No photo
                          </span>
                        )}
                      </span>
                                            <span className="flex-1">
                        <span className="flex flex-wrap items-start justify-between gap-2">
                          <span className="text-sm font-semibold text-forest">{option.name}</span>
                          <span className="font-serif text-lg text-forest">
                            {formatCurrency(option.pricePerNight, option.currency)}
                              <span className="ml-1 font-sans text-[0.62rem] text-charcoal/50">
                              / night
                            </span>
                          </span>
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.7rem] text-charcoal/55">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3 text-antique" aria-hidden="true" />
                              {option.roomType ? `${humanizeStatus(option.roomType)} · ` : ""}Sleeps {option.capacity}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <BedDouble className="h-3 w-3 text-antique" aria-hidden="true" />
                              {option.totalUnits} room{option.totalUnits === 1 ? "" : "s"}
                          </span>
                            {live ? (
                                <span
                                    className={
                                        live.available ? "text-success" : "text-danger"
                                    }
                                >
                              {live.label}
                            </span>
                            ) : null}
                        </span>
                                                {option.description ? (
                                                    <span className="mt-1.5 line-clamp-2 block text-xs leading-relaxed text-charcoal/55">
                            {option.description}
                          </span>
                                                ) : null}
                      </span>
                                        </button>
                                    );
                                })}
                                {property.rooms.length === 0 && !wholeAvailable ? (
                                    <Alert tone="warning" title="No bookable options published">
                                        This stay has no published rooms yet, so a reservation cannot be
                                        created. Please contact us and we will help directly.
                                    </Alert>
                                ) : null}
                            </div>
                            {errors.roomId ? (
                                <p role="alert" className="mt-2 text-xs text-danger">
                                    {errors.roomId}
                                </p>
                            ) : null}
                        </section>
                    ) : null}

                    {step === 2 ? (
                        <section aria-labelledby="step-dates">
                            <h2 id="step-dates" className="text-2xl">
                                Dates and guests
                            </h2>
                            <p className="mt-1.5 text-sm text-charcoal/60">
                                Availability is confirmed against live reservations, not just this
                                page.
                            </p>
                            <div className="mt-5 grid gap-4 sm:grid-cols-2">
                                <Field label="Check-in" htmlFor="booking-check-in" error={errors.checkIn} required>
                                    <Input
                                        id="booking-check-in"
                                        type="date"
                                        value={checkIn}
                                        min={todayIso()}
                                        onChange={(event) => {
                                            setCheckIn(event.target.value);
                                            setAvailability(null);
                                        }}
                                        required
                                    />
                                </Field>
                                <Field label="Check-out" htmlFor="booking-check-out" error={errors.checkOut} required>
                                    <Input
                                        id="booking-check-out"
                                        type="date"
                                        value={checkOut}
                                        min={checkIn}
                                        onChange={(event) => {
                                            setCheckOut(event.target.value);
                                            setAvailability(null);
                                        }}
                                        required
                                    />
                                </Field>
                                <Field label="Adults" htmlFor="booking-adults" required>
                                    <Select
                                        id="booking-adults"
                                        value={adults}
                                        onChange={(event) => setAdults(Number(event.target.value))}
                                    >
                                        {[1, 2, 3, 4, 5, 6].map((count) => (
                                            <option key={count} value={count}>
                                                {count} adult{count === 1 ? "" : "s"}
                                            </option>
                                        ))}
                                    </Select>
                                </Field>
                                <Field label="Children" htmlFor="booking-children" hint="Children count toward room capacity.">
                                    <Select
                                        id="booking-children"
                                        value={children}
                                        onChange={(event) => setChildren(Number(event.target.value))}
                                    >
                                        {[0, 1, 2, 3, 4].map((count) => (
                                            <option key={count} value={count}>
                                                {count} child{count === 1 ? "" : "ren"}
                                            </option>
                                        ))}
                                    </Select>
                                </Field>
                            </div>
                            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                                <Badge tone="accent">
                                    {nights} night{nights === 1 ? "" : "s"}
                                </Badge>
                                <Badge>{guestTotal} guests</Badge>
                                <Badge tone={guestTotal > capacity ? "danger" : "neutral"}>
                                    Sleeps {capacity || "—"}
                                </Badge>
                            </div>
                            {guestTotal > capacity ? (
                                <p role="alert" className="mt-2 text-xs font-medium text-danger">
                                    This selection sleeps {capacity}. Reduce the guest count or choose
                                    the entire residence.
                                </p>
                            ) : null}
                            {availabilityError ? (
                                <div className="mt-4">
                                    <Alert tone="danger" title="Availability check failed">
                                        {availabilityError}
                                    </Alert>
                                </div>
                            ) : null}
                            {availability ? (
                                <div className="mt-4 rounded-xl border border-sand bg-white p-4">
                                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-antique">
                                        Live availability · {formatDate(checkIn)} to {formatDate(checkOut)}
                                    </p>
                                    <ul className="mt-2 space-y-1.5 text-sm">
                                        {availability.rooms.map((entry) => (
                                            <li key={entry.roomId} className="flex justify-between gap-3">
                        <span className="text-forest">
                          {entry.name}
                            {entry.nightlyRate !== null ? <span className="ml-1 text-xs text-charcoal/50">· {formatCurrency(entry.nightlyRate, entry.currency)}/night</span> : null}
                        </span>
                                                <span className={entry.available ? "text-success" : "text-danger"}>
                          {entry.available ? `${entry.remaining} available` : "Not available"}
                        </span>
                                            </li>
                                        ))}
                                        {availability.wholeProperty ? (
                                            <li className="flex justify-between gap-3">
                        <span className="text-forest">
                          Entire property
                            {availability.wholeProperty.nightlyRate !== null ? (
                                <span className="ml-1 text-xs text-charcoal/50">· {formatCurrency(availability.wholeProperty.nightlyRate, availability.wholeProperty.currency)}/night</span>
                            ) : null}
                        </span>
                                                <span className={availability.wholeProperty.available ? "text-success" : "text-danger"}>
                          {availability.wholeProperty.available ? "Available" : "Not available"}
                        </span>
                                            </li>
                                        ) : null}
                                    </ul>
                                    {availability.notes.map((note) => <p key={note} className="mt-2 text-xs text-warning">{note}</p>)}
                                    {(() => {
                                        const selected = availabilityForRoom(selection.reservationType === "WHOLE_PROPERTY" ? null : selection.roomId);
                                        return selected && !selected.available ? (
                                            <p role="alert" className="mt-2 text-xs font-medium text-danger">
                                                Your selected {selection.reservationType === "WHOLE_PROPERTY" ? "property" : "room"} isn&apos;t available for {guestTotal} guest{guestTotal === 1 ? "" : "s"} on these dates. Choose other dates or go back and pick another option.
                                            </p>
                                        ) : null;
                                    })()}
                                </div>
                            ) : null}
                            <div className="mt-4">
                                <Button variant="outline" size="sm" onClick={runAvailability} disabled={checking}>
                                    {checking ? "Checking…" : "Check availability for these dates"}
                                </Button>
                            </div>
                            <p className="mt-3 text-[0.7rem] leading-relaxed text-charcoal/50">
                                Continue will check availability again before showing guest details.
                                If the room is no longer free, you will be asked to choose again.
                            </p>
                        </section>
                    ) : null}

                    {step === 3 ? (
                        <section aria-labelledby="step-guest">
                            <h2 id="step-guest" className="text-2xl">
                                Your details
                            </h2>
                            <p className="mt-1.5 text-sm text-charcoal/60">
                                The reservation is made under your account. We&apos;ll use these details to confirm your stay.
                            </p>
                            <div className="mt-5 grid gap-4 sm:grid-cols-2">
                                <div className="rounded-xl border border-sand bg-white p-4 sm:col-span-2">
                                    <dl className="grid gap-3 text-sm sm:grid-cols-3">
                                        <div>
                                            <dt className="text-xs uppercase tracking-[0.12em] text-charcoal/50">Name</dt>
                                            <dd className="mt-0.5 font-medium text-forest">{user?.fullName || "—"}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs uppercase tracking-[0.12em] text-charcoal/50">Email</dt>
                                            <dd className="mt-0.5 break-all font-medium text-forest">{user?.email || "—"}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs uppercase tracking-[0.12em] text-charcoal/50">Phone</dt>
                                            <dd className="mt-0.5 font-medium text-forest">{user?.phone || "Not added"}</dd>
                                        </div>
                                    </dl>
                                    <Link href="/account/profile" className="mt-3 inline-block text-xs font-semibold text-antique underline underline-offset-4">
                                        Update your profile
                                    </Link>
                                </div>
                                <Field
                                    label="Special requests"
                                    htmlFor="guest-requests"
                                    hint="We will try to accommodate requests, but cannot guarantee them."
                                    className="sm:col-span-2"
                                >
                                    <Textarea
                                        id="guest-requests"
                                        value={specialRequests}
                                        onChange={(event) => setSpecialRequests(event.target.value)}
                                        maxLength={1000}
                                        placeholder="Late arrival, dietary notes, accessibility needs…"
                                    />
                                </Field>
                            </div>
                            <label className="mt-4 flex items-start gap-2.5 text-xs leading-relaxed text-charcoal/70">
                                <input
                                    type="checkbox"
                                    checked={acceptTerms}
                                    onChange={(event) => setAcceptTerms(event.target.checked)}
                                    className="mt-0.5 h-4 w-4 rounded border-sand text-antique"
                                />
                                <span>
                  I confirm the stay details and accept the{" "}
                                    <Link href="/legal/terms-and-conditions" className="font-semibold text-antique underline">
                    Terms &amp; Conditions
                  </Link>{" "}
                                    and{" "}
                                    <Link href="/legal/cancellation-policy" className="font-semibold text-antique underline">
                    Cancellation Policy
                  </Link>
                  .{" "}
                                    <span className="text-charcoal/45">
                    (Policy content is awaiting owner and legal approval.)
                  </span>
                </span>
                            </label>
                            {errors.acceptTerms ? (
                                <p role="alert" className="mt-1 text-xs text-danger">
                                    {errors.acceptTerms}
                                </p>
                            ) : null}
                        </section>
                    ) : null}

                    {step === 4 ? (
                        <section aria-labelledby="step-review">
                            <h2 id="step-review" className="text-2xl">
                                Review your reservation
                            </h2>
                            <p className="mt-1.5 text-sm text-charcoal/60">
                                Nothing is charged at this step. Your reservation is created next,
                                then payment is taken securely.
                            </p>
                            <div className="mt-5 rounded-2xl border border-sand bg-white p-5">
                                <dl className="divide-y divide-sand/70 text-sm">
                                    {[
                                        ["Stay", property.name],
                                        ["Room", selection.reservationType === "WHOLE_PROPERTY" ? "Entire residence" : room?.name ?? "—"],
                                        ["Arrival", formatDate(checkIn)],
                                        ["Departure", formatDate(checkOut)],
                                        ["Nights", `${nights}`],
                                        ["Guests", `${adults} adult${adults === 1 ? "" : "s"}${children ? `, ${children} child${children === 1 ? "" : "ren"}` : ""}`],
                                        ["Booked by", [user?.fullName, user?.email].filter(Boolean).join(" · ") || "Your account"],
                                        ["Nightly rate", formatCurrency(nightlyRate, property.currency)],
                                    ].map(([label, value]) => (
                                        <div key={label} className="flex justify-between gap-4 py-2.5">
                                            <dt className="text-charcoal/55">{label}</dt>
                                            <dd className="max-w-[60%] text-right font-medium text-forest">{value}</dd>
                                        </div>
                                    ))}
                                    <div className="flex justify-between gap-4 py-3">
                                        <dt className="font-semibold text-forest">Total due</dt>
                                        <dd className="font-serif text-xl text-forest">
                                            {formatCurrency(clientTotal, property.currency)}
                                        </dd>
                                    </div>
                                </dl>
                                <p className="mt-2 text-[0.7rem] leading-relaxed text-charcoal/50">
                                    The reservation service recalculates this total from stored nightly
                                    rates when the booking is created. No additional fees are added by
                                    the backend, and none are displayed here.
                                </p>
                            </div>
                            <div className="mt-4">
                                <label className="flex items-start gap-2.5 text-xs leading-relaxed text-charcoal/70">
                                    <input
                                        type="checkbox"
                                        checked={acceptBookingPolicy}
                                        onChange={(event) => setAcceptBookingPolicy(event.target.checked)}
                                        className="mt-0.5 h-4 w-4 rounded border-sand text-antique"
                                    />
                                    <span>
                    I understand my reservation is created as{" "}
                                        <strong>awaiting payment</strong> and is only confirmed after the
                    payment provider&apos;s result is verified by our server.
                  </span>
                                </label>
                            </div>
                        </section>
                    ) : null}

                    {step === 5 ? (
                        <section aria-labelledby="step-created">
                            <div className="rounded-2xl border border-success-border bg-success-soft p-6">
                                <CheckCircle2 className="h-8 w-8 text-success" aria-hidden="true" />
                                <h2 id="step-created" className="mt-3 text-2xl text-success">
                                    Reservation created — awaiting payment
                                </h2>
                                <p className="mt-2 text-sm leading-relaxed text-success/85">
                                    Your stay is held under reference{" "}
                                    <strong className="font-mono">{created?.reference}</strong>. This is
                                    not yet a confirmed booking: complete payment and we will verify it
                                    with the provider.
                                </p>
                                <dl className="mt-4 grid gap-2 text-sm text-success">
                                    <div className="flex justify-between border-b border-success-border/60 pb-2">
                                        <dt>Amount due</dt>
                                        <dd className="font-semibold">
                                            {created ? formatCurrency(created.totalAmount, created.currency) : ""}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between">
                                        <dt>Status</dt>
                                        <dd className="font-semibold">Pending payment</dd>
                                    </div>
                                </dl>
                                <div className="mt-5 flex flex-wrap gap-3">
                                    <Button
                                        size="lg"
                                        onClick={() => created && router.push(isUsableId(created.id) ? `/payments/checkout/${created.id}` : "/account/bookings")}
                                    >
                                        Continue to secure payment
                                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                    </Button>
                                    <Button
                                        size="lg"
                                        variant="outline"
                                        onClick={() => router.push("/account/bookings")}
                                    >
                                        Pay later from my bookings
                                    </Button>
                                </div>
                            </div>
                        </section>
                    ) : null}
                </div>

                {step < 5 ? (
                    <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-sand pt-5">
                        <Button variant="ghost" onClick={back} disabled={step === 1 || submitting}>
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            Back
                        </Button>
                        {step < 4 ? (
                            <Button onClick={next} disabled={!canContinue() || checking} size="lg">
                                {checking ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                        Checking availability…
                                    </>
                                ) : (
                                    <>
                                        Continue
                                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                    </>
                                )}
                            </Button>
                        ) : (
                            <Button
                                onClick={submit}
                                disabled={submitting || !acceptBookingPolicy}
                                size="lg"
                            >
                                {submitting ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                        Creating reservation…
                                    </>
                                ) : (
                                    "Create reservation"
                                )}
                            </Button>
                        )}
                    </div>
                ) : null}
            </div>

            <aside className="lg:sticky lg:top-24 lg:self-start">
                <div className="overflow-hidden rounded-2xl border border-sand bg-white">
                    <div className="relative aspect-[16/10]">
                        {property.heroImage ? (
                            <Image
                                src={property.heroImage}
                                alt={property.name}
                                fill
                                sizes="(min-width: 1024px) 380px, 100vw"
                                className="object-cover"
                            />
                        ) : (
                            <div className="h-full w-full bg-sand" />
                        )}
                    </div>
                    <div className="p-5">
                        <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-antique">
                            Your stay
                        </p>
                        <h2 className="mt-1 text-xl">{property.name}</h2>
                        <p className="text-xs text-charcoal/55">{property.location}</p>
                        <dl className="mt-4 space-y-2 border-t border-sand pt-4 text-sm">
                            <div className="flex justify-between gap-3">
                                <dt className="text-charcoal/55">Selection</dt>
                                <dd className="text-right font-medium text-forest">
                                    {selection.reservationType === "WHOLE_PROPERTY"
                                        ? "Entire residence"
                                        : room?.name ?? "—"}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-3">
                                <dt className="text-charcoal/55">Dates</dt>
                                <dd className="text-right font-medium text-forest">
                                    {formatDate(checkIn)} → {formatDate(checkOut)}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-3">
                                <dt className="text-charcoal/55">Nights</dt>
                                <dd className="font-medium text-forest">{nights}</dd>
                            </div>
                            <div className="flex justify-between gap-3">
                                <dt className="text-charcoal/55">Guests</dt>
                                <dd className="font-medium text-forest">{guestTotal}</dd>
                            </div>
                            <div className="flex justify-between gap-3 border-t border-sand pt-2">
                                <dt className="text-charcoal/55">Estimated total</dt>
                                <dd className="font-serif text-lg text-forest">
                                    {formatCurrency(clientTotal, property.currency)}
                                </dd>
                            </div>
                        </dl>
                        <p className="mt-3 text-[0.68rem] leading-relaxed text-charcoal/45">
                            Displayed in {property.currency}. Confirmed amount is returned by the
                            reservation service. Cancellation and refund terms await owner and legal
                            approval.
                        </p>
                    </div>
                </div>
            </aside>
        </div>
    );
}
