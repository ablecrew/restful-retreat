"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Pencil, Plus } from "lucide-react";
import {
    Alert,
    Badge,
    Button,
    Field,
    Input,
    Select,
    Textarea,
    cx,
} from "@/components/ui/primitives";
import { ApiClientError } from "@/lib/api/client";
import { isUsableId } from "@/lib/api/ids";
import { adminService, ownerService, syncAmenities } from "@/lib/api/services";
import {
    PROPERTY_TYPE_OPTIONS,
    ROOM_TYPE_OPTIONS,
    propertyFormSchema,
    roomFormSchema,
    toPropertyRequest,
    toRoomRequest,
    type PropertyFormValues,
    type RoomFormValues,
} from "@/lib/validation/schemas";
import { mapFieldErrors } from "@/components/dashboard/account/field-errors";
import { ImageManager } from "@/components/dashboard/owner/image-manager";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, humanizeStatus } from "@/lib/format";
import type { Amenity, PropertyDetail, Room } from "@/types";

type Errors = Record<string, string>;

function errorsFrom(issues: { path: (string | number | symbol)[]; message: string }[]) {
    const errors: Errors = {};
    for (const issue of issues) {
        const key = String(issue.path[0] ?? "form");
        if (!errors[key]) errors[key] = issue.message;
    }
    return errors;
}

const PROPERTY_TYPE_LABELS: Record<(typeof PROPERTY_TYPE_OPTIONS)[number], string> = {
    APARTMENT: "Apartment",
    HOUSE: "House",
    VILLA: "Villa",
    COTTAGE: "Cottage",
    GUESTHOUSE: "Guesthouse",
    HOTEL: "Hotel",
    HOSTEL: "Hostel",
    OTHER: "Other",
};
const CURRENCIES = ["KES", "USD", "EUR", "GBP", "UGX", "TZS", "RWF"];
const PROPERTY_FIELDS = [
    "name", "description", "propertyType", "addressLine", "city", "county", "country", "postalCode",
    "latitude", "longitude", "currency", "checkInTime", "checkOutTime", "maxGuests", "wholePropertyPricePerNight",
] as const;

const emptyProperty: PropertyFormValues = {
    name: "",
    description: "",
    propertyType: "APARTMENT",
    addressLine: "",
    city: "",
    county: "",
    country: "Kenya",
    postalCode: "",
    latitude: "",
    longitude: "",
    currency: "KES",
    checkInTime: "",
    checkOutTime: "",
    maxGuests: "",
    wholePropertyPricePerNight: "",
    amenityIds: [],
};

function valuesFrom(property: PropertyDetail): PropertyFormValues {
    const type = (property.propertyType ?? "OTHER").toUpperCase();
    return {
        name: property.name,
        description: property.description,
        propertyType: (PROPERTY_TYPE_OPTIONS as readonly string[]).includes(type) ? (type as PropertyFormValues["propertyType"]) : "OTHER",
        addressLine: property.address ?? "",
        city: property.city,
        county: property.county ?? "",
        country: property.country || "Kenya",
        postalCode: property.postalCode ?? "",
        latitude: property.latitude?.toString() ?? "",
        longitude: property.longitude?.toString() ?? "",
        currency: property.currency || "KES",
        checkInTime: property.checkInTime ?? "",
        checkOutTime: property.checkOutTime ?? "",
        maxGuests: property.maxGuests?.toString() ?? "",
        wholePropertyPricePerNight: property.wholePropertyPrice?.toString() ?? "",
        amenityIds: property.amenities.map((amenity) => amenity.id),
    };
}

/**
 * Create: POST /api/v1/owner/properties — CreatePropertyRequest.
 * Edit:   PUT  /api/v1/owner/properties/{propertyId} — same fields.
 * Field names match the DTO, so Spring's validation errors land on the right input.
 * Amenities are assigned afterwards through their own endpoints.
 */
export function PropertyForm({
                                 amenities,
                                 property,
                             }: {
    amenities: Amenity[];
    property?: PropertyDetail;
}) {
    const router = useRouter();
    const { showToast } = useToast();
    const [values, setValues] = useState<PropertyFormValues>(property ? valuesFrom(property) : emptyProperty);
    const [errors, setErrors] = useState<Errors>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [extra, setExtra] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);

    const set = <K extends keyof PropertyFormValues>(key: K, value: PropertyFormValues[K]) =>
        setValues((current) => ({ ...current, [key]: value }));

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (saving) return;
        const parsed = propertyFormSchema.safeParse(values);
        if (!parsed.success) {
            setErrors(errorsFrom(parsed.error.issues));
            setFormError("Please correct the highlighted fields.");
            return;
        }
        setErrors({});
        setFormError(null);
        setExtra([]);
        setSaving(true);
        const body = toPropertyRequest(parsed.data);
        const amenityIds = parsed.data.amenityIds;
        try {
            if (property) {
                await ownerService.updateProperty(property.id, body);
                const { failed } = await syncAmenities(
                    property.amenities.map((amenity) => amenity.id),
                    amenityIds,
                    (amenityId) => ownerService.assignPropertyAmenity(property.id, amenityId),
                    (amenityId) => ownerService.removePropertyAmenity(property.id, amenityId),
                );
                showToast(
                    failed
                        ? { tone: "error", title: "Property saved", description: `${failed} amenity change(s) could not be applied. Try again from Edit.` }
                        : { tone: "success", title: "Property updated" },
                );
                router.push(isUsableId(property.id) ? `/owner/properties/${property.id}` : "/owner/properties");
            } else {
                const created = await ownerService.createProperty(body);
                const { failed } = isUsableId(created.id)
                    ? await syncAmenities(
                        [],
                        amenityIds,
                        (amenityId) => ownerService.assignPropertyAmenity(created.id, amenityId),
                        (amenityId) => ownerService.removePropertyAmenity(created.id, amenityId),
                    )
                    : { failed: amenityIds.length };
                showToast(
                    failed
                        ? { tone: "error", title: "Property created as draft", description: `${failed} amenity assignment(s) failed. Add them from Edit.` }
                        : { tone: "success", title: "Property created as draft", description: "Add rooms next, then publish." },
                );
                router.push(isUsableId(created.id) ? `/owner/properties/${created.id}/rooms` : "/owner/properties");
            }
            router.refresh();
        } catch (error) {
            if (error instanceof ApiClientError) {
                const { mapped, unmatched } = mapFieldErrors(error.fieldErrors, {}, PROPERTY_FIELDS);
                setErrors(mapped);
                setExtra(unmatched);
                setFormError(error.message);
            } else {
                setFormError("The property could not be saved.");
            }
        } finally {
            setSaving(false);
        }
    };

    const toggleAmenity = (id: string) =>
        set(
            "amenityIds",
            (values.amenityIds ?? []).includes(id)
                ? (values.amenityIds ?? []).filter((item) => item !== id)
                : [...(values.amenityIds ?? []), id],
        );

    const text = (key: (typeof PROPERTY_FIELDS)[number]) => ({
        value: String(values[key] ?? ""),
        invalid: Boolean(errors[key]),
        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, event.target.value as never),
    });
    const legend = "text-sm font-semibold text-forest";

    return (
        <form onSubmit={submit} className="max-w-3xl space-y-6" noValidate>
            {formError ? (
                <Alert tone="danger" title="Could not save">
                    {formError}
                    {extra.length ? <ul className="mt-1 list-disc pl-4">{extra.map((line) => <li key={line}>{line}</li>)}</ul> : null}
                </Alert>
            ) : null}

            <fieldset className="space-y-4">
                <legend className={legend}>Basics</legend>
                <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
                    <Field label="Property name" htmlFor="property-name" error={errors.name} required>
                        <Input id="property-name" maxLength={200} {...text("name")} required />
                    </Field>
                    <Field label="Property type" htmlFor="property-type" error={errors.propertyType} required>
                        <Select
                            id="property-type"
                            value={values.propertyType}
                            onChange={(event) => set("propertyType", event.target.value as PropertyFormValues["propertyType"])}
                            invalid={Boolean(errors.propertyType)}
                        >
                            {PROPERTY_TYPE_OPTIONS.map((type) => <option key={type} value={type}>{PROPERTY_TYPE_LABELS[type]}</option>)}
                        </Select>
                    </Field>
                </div>
                <Field label="Description (optional)" htmlFor="property-description" error={errors.description}
                       hint="Guests see this on the apartment page.">
                    <Textarea id="property-description" maxLength={10000} className="min-h-36" {...text("description")} />
                </Field>
            </fieldset>

            <fieldset className="space-y-4">
                <legend className={legend}>Location</legend>
                <Field label="Address (optional)" htmlFor="property-address" error={errors.addressLine}>
                    <Input id="property-address" maxLength={255} placeholder="Approx. 300 m off Katito–Kendu Bay Road" {...text("addressLine")} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="City or town" htmlFor="property-city" error={errors.city} required>
                        <Input id="property-city" maxLength={100} placeholder="Kusa" {...text("city")} required />
                    </Field>
                    <Field label="County (optional)" htmlFor="property-county" error={errors.county}>
                        <Input id="property-county" maxLength={100} {...text("county")} />
                    </Field>
                    <Field label="Country" htmlFor="property-country" error={errors.country} required>
                        <Input id="property-country" maxLength={100} {...text("country")} required />
                    </Field>
                    <Field label="Postal code (optional)" htmlFor="property-postal" error={errors.postalCode}>
                        <Input id="property-postal" maxLength={20} {...text("postalCode")} />
                    </Field>
                </div>
                <details className="rounded-xl border border-sand bg-white px-4 py-3" open={Boolean(values.latitude || values.longitude || errors.latitude || errors.longitude)}>
                    <summary className="cursor-pointer text-xs font-semibold text-antique">Map coordinates (optional)</summary>
                    <p className="mt-2 text-xs text-charcoal/55">Only add coordinates you have confirmed on site. They are used for a “View on map” link.</p>
                    <div className="mt-3 grid gap-4 sm:grid-cols-2">
                        <Field label="Latitude" htmlFor="property-lat" error={errors.latitude} hint="-90 to 90">
                            <Input id="property-lat" inputMode="decimal" placeholder="-0.3500" {...text("latitude")} />
                        </Field>
                        <Field label="Longitude" htmlFor="property-lng" error={errors.longitude} hint="-180 to 180">
                            <Input id="property-lng" inputMode="decimal" placeholder="34.9000" {...text("longitude")} />
                        </Field>
                    </div>
                </details>
            </fieldset>

            <fieldset className="space-y-4">
                <legend className={legend}>Stay details</legend>
                <div className="grid gap-4 sm:grid-cols-3">
                    <Field label="Sleeps up to" htmlFor="property-guests" error={errors.maxGuests} hint="Maximum guests for the property" required>
                        <Input id="property-guests" type="number" min={1} step={1} inputMode="numeric" {...text("maxGuests")} required />
                    </Field>
                    <Field label="Check-in from (optional)" htmlFor="property-checkin" error={errors.checkInTime}>
                        <Input id="property-checkin" type="time" {...text("checkInTime")} />
                    </Field>
                    <Field label="Check-out by (optional)" htmlFor="property-checkout" error={errors.checkOutTime}>
                        <Input id="property-checkout" type="time" {...text("checkOutTime")} />
                    </Field>
                </div>
            </fieldset>

            <fieldset className="space-y-4">
                <legend className={legend}>Pricing</legend>
                <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
                    <Field label="Currency" htmlFor="property-currency" error={errors.currency} required>
                        <Select id="property-currency" value={values.currency} onChange={(event) => set("currency", event.target.value)} invalid={Boolean(errors.currency)}>
                            {(CURRENCIES.includes(values.currency) ? CURRENCIES : [values.currency, ...CURRENCIES]).map((code) => (
                                <option key={code} value={code}>{code}</option>
                            ))}
                        </Select>
                    </Field>
                    <Field
                        label="Whole-property price per night (optional)"
                        htmlFor="property-whole-price"
                        error={errors.wholePropertyPricePerNight}
                        hint="Set this to let guests book the entire property. Leave empty to rent room by room."
                    >
                        <Input id="property-whole-price" inputMode="decimal" placeholder="12000" {...text("wholePropertyPricePerNight")} />
                    </Field>
                </div>
            </fieldset>

            <fieldset>
                <legend className={legend}>Property amenities</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                    {amenities.map((amenity) => {
                        const active = (values.amenityIds ?? []).includes(amenity.id);
                        return (
                            <button
                                key={amenity.id}
                                type="button"
                                onClick={() => toggleAmenity(amenity.id)}
                                aria-pressed={active}
                                className={cx(
                                    "rounded-full border px-3 py-1.5 text-xs font-medium transition",
                                    active ? "border-antique bg-champagne text-antique" : "border-sand bg-white text-charcoal/60 hover:border-antique/50",
                                )}
                            >
                                {amenity.name}
                            </button>
                        );
                    })}
                    {amenities.length === 0 ? (
                        <p className="text-xs text-charcoal/50">No amenities in the catalogue yet. An administrator can add them.</p>
                    ) : null}
                </div>
            </fieldset>

            <p className="text-xs text-charcoal/50">Photo uploads aren&apos;t supported by the booking service yet.</p>

            <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={saving}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                    {saving ? "Saving…" : property ? "Save changes" : "Create draft property"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => router.back()} disabled={saving}>
                    Cancel
                </Button>
            </div>
        </form>
    );
}

const ROOM_TYPE_LABELS: Record<(typeof ROOM_TYPE_OPTIONS)[number], string> = {
    STANDARD: "Standard",
    DELUXE: "Deluxe",
    SUITE: "Suite",
    PRIVATE: "Private room",
    DORMITORY: "Dormitory",
    ENTIRE_UNIT: "Entire unit",
    OTHER: "Other",
};
const ROOM_FIELDS = ["name", "description", "roomType", "capacity", "quantity", "pricePerNight", "currency"] as const;

const emptyRoom = (currency: string): RoomFormValues => ({
    name: "",
    description: "",
    roomType: "STANDARD",
    capacity: "2",
    quantity: "1",
    pricePerNight: "",
    currency,
    amenityIds: [],
});

/**
 * Create: POST /api/v1/owner/properties/{propertyId}/rooms — CreateRoomRequest.
 * Edit:   PUT  …/rooms/{roomId} — same fields. Amenities are assigned afterwards.
 */
export function RoomManager({
                                propertyId,
                                rooms,
                                amenities,
                                defaultCurrency = "KES",
                            }: {
    propertyId: string;
    rooms: Room[];
    amenities: Amenity[];
    /** The property's currency, used as the default for new rooms. */
    defaultCurrency?: string;
}) {
    const router = useRouter();
    const { showToast } = useToast();
    const [values, setValues] = useState<RoomFormValues>(() => emptyRoom(defaultCurrency));
    const [editing, setEditing] = useState<Room | null>(null);
    const [errors, setErrors] = useState<Errors>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [extra, setExtra] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);

    const set = <K extends keyof RoomFormValues>(key: K, value: RoomFormValues[K]) =>
        setValues((current) => ({ ...current, [key]: value }));

    const reset = () => {
        setValues(emptyRoom(defaultCurrency));
        setEditing(null);
        setErrors({});
        setFormError(null);
        setExtra([]);
    };

    const startEdit = (room: Room) => {
        const type = (room.roomType ?? "OTHER").toUpperCase();
        setEditing(room);
        setErrors({});
        setFormError(null);
        setValues({
            name: room.name,
            description: room.description ?? "",
            roomType: (ROOM_TYPE_OPTIONS as readonly string[]).includes(type) ? (type as RoomFormValues["roomType"]) : "OTHER",
            capacity: String(room.capacity),
            quantity: String(room.totalUnits),
            pricePerNight: String(room.pricePerNight),
            currency: room.currency || defaultCurrency,
            amenityIds: room.amenities.map((amenity) => amenity.id),
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (busy) return;
        const parsed = roomFormSchema.safeParse(values);
        if (!parsed.success) {
            setErrors(errorsFrom(parsed.error.issues));
            return;
        }
        setErrors({});
        setFormError(null);
        setExtra([]);
        setBusy(true);
        try {
            const amenityIds = parsed.data.amenityIds;
            const body = toRoomRequest(parsed.data);
            const room = editing
                ? await ownerService.updateRoom(propertyId, editing.id, body)
                : await ownerService.createRoom(propertyId, body);
            const roomId = editing?.id ?? room.id;
            const { failed } = isUsableId(roomId)
                ? await syncAmenities(
                    editing ? editing.amenities.map((amenity) => amenity.id) : [],
                    amenityIds,
                    (amenityId) => ownerService.assignRoomAmenity(propertyId, roomId, amenityId),
                    (amenityId) => ownerService.removeRoomAmenity(propertyId, roomId, amenityId),
                )
                : { failed: amenityIds.length };
            showToast(
                failed
                    ? { tone: "error", title: editing ? "Room updated" : "Room added", description: `${failed} amenity change(s) could not be applied.` }
                    : { tone: "success", title: editing ? "Room updated" : "Room added", description: body.name },
            );
            reset();
            router.refresh();
        } catch (error) {
            if (error instanceof ApiClientError) {
                const { mapped, unmatched } = mapFieldErrors(error.fieldErrors, { totalUnits: "quantity" }, ROOM_FIELDS);
                setErrors(mapped);
                setExtra(unmatched);
                setFormError(error.message);
            } else {
                setFormError("The room could not be saved.");
            }
        } finally {
            setBusy(false);
        }
    };

    const text = (key: (typeof ROOM_FIELDS)[number]) => ({
        value: String(values[key] ?? ""),
        invalid: Boolean(errors[key]),
        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, event.target.value as never),
    });

    return (
        <div className="space-y-6">
            <form onSubmit={submit} className="rounded-2xl border border-sand bg-white p-5" noValidate>
                <h2 className="text-lg">{editing ? `Edit ${editing.name}` : "Add a room"}</h2>
                {formError ? (
                    <div className="mt-3">
                        <Alert tone="danger" title="Could not save room">
                            {formError}
                            {extra.length ? <ul className="mt-1 list-disc pl-4">{extra.map((line) => <li key={line}>{line}</li>)}</ul> : null}
                        </Alert>
                    </div>
                ) : null}
                <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_13rem]">
                    <Field label="Room name" htmlFor="room-name" error={errors.name} required>
                        <Input id="room-name" maxLength={150} placeholder="Garden Suite" {...text("name")} required />
                    </Field>
                    <Field label="Room type" htmlFor="room-type" error={errors.roomType} required>
                        <Select
                            id="room-type"
                            value={values.roomType}
                            onChange={(event) => set("roomType", event.target.value as RoomFormValues["roomType"])}
                            invalid={Boolean(errors.roomType)}
                        >
                            {ROOM_TYPE_OPTIONS.map((type) => <option key={type} value={type}>{ROOM_TYPE_LABELS[type]}</option>)}
                        </Select>
                    </Field>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Field label="Sleeps" htmlFor="room-capacity" error={errors.capacity} hint="Guests per room" required>
                        <Input id="room-capacity" type="number" min={1} max={1000} step={1} inputMode="numeric" {...text("capacity")} required />
                    </Field>
                    <Field label="Number of rooms" htmlFor="room-quantity" error={errors.quantity} hint="Identical rooms of this kind" required>
                        <Input id="room-quantity" type="number" min={1} max={10000} step={1} inputMode="numeric" {...text("quantity")} required />
                    </Field>
                    <Field label="Price per night" htmlFor="room-price" error={errors.pricePerNight} required>
                        <Input id="room-price" inputMode="decimal" placeholder="4500" {...text("pricePerNight")} required />
                    </Field>
                    <Field label="Currency" htmlFor="room-currency" error={errors.currency} required>
                        <Select id="room-currency" value={values.currency} onChange={(event) => set("currency", event.target.value)} invalid={Boolean(errors.currency)}>
                            {(CURRENCIES.includes(values.currency) ? CURRENCIES : [values.currency, ...CURRENCIES]).map((code) => (
                                <option key={code} value={code}>{code}</option>
                            ))}
                        </Select>
                    </Field>
                </div>
                <div className="mt-4">
                    <Field label="Description (optional)" htmlFor="room-description" error={errors.description}>
                        <Textarea id="room-description" maxLength={2000} {...text("description")} />
                    </Field>
                </div>
                <fieldset className="mt-4">
                    <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-forest/75">
                        Room amenities
                    </legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                        {amenities.map((amenity) => {
                            const active = (values.amenityIds ?? []).includes(amenity.id);
                            return (
                                <button
                                    key={amenity.id}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() =>
                                        setValues((current) => ({
                                            ...current,
                                            amenityIds: (current.amenityIds ?? []).includes(amenity.id)
                                                ? (current.amenityIds ?? []).filter((id) => id !== amenity.id)
                                                : [...(current.amenityIds ?? []), amenity.id],
                                        }))
                                    }
                                    className={cx(
                                        "rounded-full border px-3 py-1.5 text-xs font-medium",
                                        active
                                            ? "border-antique bg-champagne text-antique"
                                            : "border-sand bg-white text-charcoal/60",
                                    )}
                                >
                                    {amenity.name}
                                </button>
                            );
                        })}
                    </div>
                </fieldset>
                <div className="mt-4 flex flex-wrap gap-2">
                    <Button type="submit" disabled={busy}>
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                        {editing ? "Save room" : "Add room"}
                    </Button>
                    {editing ? (
                        <Button type="button" variant="ghost" onClick={reset}>
                            Cancel edit
                        </Button>
                    ) : null}
                </div>
            </form>

            <div>
                <h2 className="text-lg">Published rooms</h2>
                {rooms.length ? (
                    <ul className="mt-3 space-y-2">
                        {rooms.map((room) => (
                            <li key={room.id} className="rounded-xl border border-sand bg-white px-4 py-3">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <p className="flex items-center gap-2 text-sm font-semibold text-forest">
                                            {room.name}
                                            {room.status ? <Badge tone={isActiveStatus(room.status) ? "success" : "neutral"}>{room.status}</Badge> : null}
                                        </p>
                                        <p className="text-xs text-charcoal/55">
                                            {room.roomType ? `${humanizeStatus(room.roomType)} · ` : ""}Sleeps {room.capacity} · {room.totalUnits} room{room.totalUnits === 1 ? "" : "s"} ·{" "}
                                            {formatCurrency(room.pricePerNight, room.currency)} / night
                                        </p>
                                    </div>
                                    <div className="flex gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => startEdit(room)}
                                            className="rounded-full border border-sand p-2 text-forest/70 hover:text-forest"
                                            aria-label={`Edit ${room.name}`}
                                        >
                                            <Pencil className="h-3.5 w-3.5" />
                                        </button>
                                        <RoomStatusButton propertyId={propertyId} room={room} />
                                    </div>
                                </div>
                                <div className="mt-3">
                                    <ImageManager propertyId={propertyId} roomId={room.id} initialImages={room.images} title={`${room.name} photographs`} />
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="mt-3 rounded-xl border border-dashed border-sand bg-white px-4 py-6 text-sm text-charcoal/55">
                        No rooms yet. A property needs at least one room with a nightly price before it can be published.
                    </p>
                )}
            </div>
        </div>
    );
}

const ACTIVE_STATUSES = new Set(["ACTIVE", "AVAILABLE", "ENABLED", "OPEN"]);
function isActiveStatus(status: string | null | undefined): boolean {
    return status ? ACTIVE_STATUSES.has(status.toUpperCase()) : true;
}

/**
 * PATCH /api/v1/owner/properties/{propertyId}/rooms/{roomId}/status.
 * Rooms can't be deleted through the API; they are deactivated instead.
 * Body { status: "ACTIVE" | "INACTIVE" } is unverified — the backend's
 * validation message is shown if it expects other values.
 */
function RoomStatusButton({ propertyId, room }: { propertyId: string; room: Room }) {
    const router = useRouter();
    const { showToast } = useToast();
    const [busy, setBusy] = useState(false);
    const active = isActiveStatus(room.status);
    const next = active ? "INACTIVE" : "ACTIVE";
    return (
        <button
            type="button"
            disabled={busy}
            onClick={async () => {
                if (active && !window.confirm(`Deactivate ${room.name}? Guests won't be able to book it until you reactivate it.`)) return;
                setBusy(true);
                try {
                    await ownerService.setRoomStatus(propertyId, room.id, next);
                    showToast({ tone: "success", title: active ? "Room deactivated" : "Room reactivated" });
                    router.refresh();
                } catch (error) {
                    showToast({
                        tone: "error",
                        title: "Status not changed",
                        description: error instanceof ApiClientError ? error.message : "Try again.",
                    });
                } finally {
                    setBusy(false);
                }
            }}
            className={cx(
                "rounded-full border border-sand px-3 py-1.5 text-xs font-semibold disabled:opacity-50",
                active ? "text-danger hover:bg-danger-soft" : "text-success hover:bg-success-soft",
            )}
        >
            {busy ? "Saving…" : active ? "Deactivate" : "Reactivate"}
        </button>
    );
}

/**
 * Publish:   POST /api/v1/owner/properties/{propertyId}/publish (owner)
 * Unpublish: POST /api/v1/admin/properties/{id}/status { status: "DRAFT" } —
 *            the backend has no owner unpublish endpoint, so this is offered
 *            only to users who also hold the ADMIN role (`canModerate`).
 * Suspended/archived listings are controlled by administrators.
 */
export function PublishToggle({
                                  propertyId,
                                  status,
                                  canModerate = false,
                              }: {
    propertyId: string;
    status: PropertyDetail["status"];
    canModerate?: boolean;
}) {
    const router = useRouter();
    const { showToast } = useToast();
    const [busy, setBusy] = useState(false);
    const [confirming, setConfirming] = useState(false);

    const run = async (action: "publish" | "unpublish") => {
        setBusy(true);
        try {
            if (action === "publish") await ownerService.publish(propertyId);
            else await adminService.setPropertyStatus(propertyId, "DRAFT");
            showToast({
                tone: "success",
                title: action === "publish" ? "Listing published" : "Listing unpublished",
                description:
                    action === "publish"
                        ? "Guests can now find and book this stay."
                        : "It is back to draft and hidden from guests. Existing reservations are unaffected.",
            });
            setConfirming(false);
            router.refresh();
        } catch (error) {
            showToast({
                tone: "error",
                title: action === "publish" ? "Not published" : "Not unpublished",
                description: error instanceof ApiClientError ? error.message : "Try again.",
            });
        } finally {
            setBusy(false);
        }
    };

    if (status === "SUSPENDED" || status === "ARCHIVED") {
        return (
            <span
                className="inline-flex items-center rounded-full bg-danger-soft px-3 py-1.5 text-xs font-semibold text-danger"
                title="Managed by an administrator"
            >
        {status === "SUSPENDED" ? "Suspended by admin" : "Archived"}
      </span>
        );
    }

    if (status !== "PUBLISHED") {
        return (
            <Button size="sm" disabled={busy} onClick={() => run("publish")}>
                {busy ? "Publishing…" : "Publish listing"}
            </Button>
        );
    }

    if (confirming) {
        return (
            <div role="alertdialog" aria-label="Confirm unpublish" className="flex flex-wrap items-center gap-2 rounded-xl border border-warning-border bg-warning-soft px-3 py-2">
                <span className="text-xs text-warning">Move this listing back to draft? Existing reservations stay.</span>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => run("unpublish")}>
                    {busy ? "Unpublishing…" : "Unpublish"}
                </Button>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
                    Keep live
                </Button>
            </div>
        );
    }

    return (
        <span className="inline-flex items-center gap-2">
      <span className="inline-flex items-center rounded-full bg-success-soft px-3 py-1.5 text-xs font-semibold text-success">Live</span>
            {canModerate ? (
                <Button size="sm" variant="outline" onClick={() => setConfirming(true)}>
                    Unpublish
                </Button>
            ) : (
                <span className="text-[0.68rem] text-charcoal/50">To unpublish, contact an administrator.</span>
            )}
    </span>
    );
}
