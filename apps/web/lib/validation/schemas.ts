import { z } from "zod";

export const emailSchema = z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email address")
    .max(254);

/**
 * Mirrors the backend RegisterRequest: @Size(min = 12, max = 72).
 * BCrypt only uses the first 72 *bytes*, so multi-byte characters are counted
 * by their UTF-8 length to avoid silently truncated passwords.
 */
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX_BYTES = 72;
export const utf8Length = (value: string) => new TextEncoder().encode(value).length;

export const passwordSchema = z
    .string()
    .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`)
    .refine((value) => utf8Length(value) <= PASSWORD_MAX_BYTES, {
        message: `Use ${PASSWORD_MAX_BYTES} characters or fewer (some symbols count as more than one)`,
    });

/** Optional phone number — backend: @Size(max = 30), nullable. */
export const phoneNumberSchema = z
    .string()
    .trim()
    .max(30, "Use 30 characters or fewer")
    .refine((value) => value === "" || /^\+?[0-9 ()-]{7,30}$/.test(value), {
        message: "Use digits, spaces or dashes, optionally starting with +",
    });

export const phoneSchema = z
    .string()
    .trim()
    .min(9, "Enter a valid phone number")
    .max(20, "Phone number is too long")
    .regex(/^\+?[0-9 ]{9,20}$/, "Use digits only, optionally starting with +");

/** Client form → RegisterRequest(email, password, firstName, lastName, phoneNumber). */
export const registerSchema = z
    .object({
        firstName: z.string().trim().min(1, "First name is required").max(100, "Use 100 characters or fewer"),
        lastName: z.string().trim().min(1, "Last name is required").max(100, "Use 100 characters or fewer"),
        email: emailSchema.max(255, "Use 255 characters or fewer"),
        phoneNumber: phoneNumberSchema,
        password: passwordSchema,
        confirmPassword: z.string().min(1, "Confirm your password"),
        acceptTerms: z
            .boolean()
            .refine((value) => value, "You must accept the Terms and Privacy Policy"),
    })
    .refine((data) => data.password === data.confirmPassword, {
        path: ["confirmPassword"],
        message: "Passwords do not match",
    });

export type RegisterRequest = {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phoneNumber?: string;
};

/** Only the DTO fields are sent; confirmPassword and acceptTerms stay client-side. */
export function toRegisterRequest(input: z.infer<typeof registerSchema>): RegisterRequest {
    const phoneNumber = input.phoneNumber.trim();
    return {
        email: input.email.trim().toLowerCase(),
        password: input.password,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        ...(phoneNumber ? { phoneNumber } : {}),
    };
}

export const loginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

/** /reset-password form → ResetPasswordRequest { token, newPassword } (12–72 chars, as the backend). */
export const resetPasswordSchema = z
    .object({
        token: z.string().trim().min(1, "This reset link is missing its token. Request a new link."),
        newPassword: passwordSchema,
        confirmPassword: z.string().min(1, "Confirm your new password"),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        path: ["confirmPassword"],
        message: "Passwords do not match",
    });

/** POST /auth/email/resend and /auth/forgot-password — { email }. */
export const emailOnlySchema = z.object({ email: emailSchema });

export const updateProfileSchema = z.object({
    firstName: z.string().trim().min(1, "First name is required").max(100),
    lastName: z.string().trim().min(1, "Last name is required").max(100),
    phoneNumber: phoneNumberSchema,
});

export const changePasswordSchema = z
    .object({
        currentPassword: z.string().min(1, "Current password is required"),
        newPassword: passwordSchema,
        confirmPassword: z.string().min(1, "Confirm your new password"),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        path: ["confirmPassword"],
        message: "Passwords do not match",
    })
    .refine((data) => data.newPassword !== data.currentPassword, {
        path: ["newPassword"],
        message: "Choose a password different from your current one",
    });

/* ----------------------------------------------------------------------------
 * Owner property form → CreatePropertyRequest (also sent to PUT for edits).
 * Inputs are strings; toPropertyRequest() converts them to the DTO's types.
 * -------------------------------------------------------------------------- */
const maxText = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer`);
const decimalIn = (min: number, max: number, message: string) =>
    z.string().trim().refine((v) => v === "" || (/^-?\d+(\.\d+)?$/.test(v) && Number(v) >= min && Number(v) <= max), message);
const timeOfDay = z.string().refine((v) => v === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), "Use a time like 14:00");

export const PROPERTY_TYPE_OPTIONS = ["APARTMENT", "HOUSE", "VILLA", "COTTAGE", "GUESTHOUSE", "HOTEL", "HOSTEL", "OTHER"] as const;

export const propertyFormSchema = z.object({
    name: z.string().trim().min(1, "Property name is required").max(200, "Use 200 characters or fewer"),
    description: maxText(10000),
    propertyType: z.enum(PROPERTY_TYPE_OPTIONS, { message: "Choose a property type" }),
    addressLine: maxText(255),
    city: z.string().trim().min(1, "City or town is required").max(100, "Use 100 characters or fewer"),
    county: maxText(100),
    country: z.string().trim().min(1, "Country is required").max(100, "Use 100 characters or fewer"),
    postalCode: maxText(20),
    latitude: decimalIn(-90, 90, "Latitude must be between -90 and 90"),
    longitude: decimalIn(-180, 180, "Longitude must be between -180 and 180"),
    currency: z.string().trim().regex(/^[A-Za-z]{3}$/, "Use a 3-letter currency code, e.g. KES"),
    checkInTime: timeOfDay,
    checkOutTime: timeOfDay,
    maxGuests: z.string().trim().refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 10000, "Enter how many guests it sleeps (at least 1)"),
    wholePropertyPricePerNight: z
        .string()
        .trim()
        .refine((v) => v === "" || /^\d{1,10}(\.\d{1,2})?$/.test(v), "Use a price like 12000 or 12000.50 (up to 2 decimals)"),
    amenityIds: z.array(z.string()).default([]),
});

export type PropertyFormValues = z.input<typeof propertyFormSchema>;

/** Exactly the fields of the backend CreatePropertyRequest. */
export type PropertyRequest = {
    name: string;
    description: string | null;
    propertyType: (typeof PROPERTY_TYPE_OPTIONS)[number];
    addressLine: string | null;
    city: string;
    county: string | null;
    country: string;
    postalCode: string | null;
    latitude: number | null;
    longitude: number | null;
    currency: string;
    /** LocalTime "HH:mm:ss" */
    checkInTime: string | null;
    checkOutTime: string | null;
    maxGuests: number;
    wholePropertyPricePerNight: number | null;
};

export function toPropertyRequest(values: z.output<typeof propertyFormSchema>): PropertyRequest {
    const text = (v: string) => (v.trim() ? v.trim() : null);
    const decimal = (v: string) => (v.trim() === "" ? null : Number(v));
    const time = (v: string) => (v ? `${v}:00` : null);
    return {
        name: values.name.trim(),
        description: text(values.description),
        propertyType: values.propertyType,
        addressLine: text(values.addressLine),
        city: values.city.trim(),
        county: text(values.county),
        country: values.country.trim(),
        postalCode: text(values.postalCode),
        latitude: decimal(values.latitude),
        longitude: decimal(values.longitude),
        currency: values.currency.trim().toUpperCase(),
        checkInTime: time(values.checkInTime),
        checkOutTime: time(values.checkOutTime),
        maxGuests: Number(values.maxGuests),
        wholePropertyPricePerNight: decimal(values.wholePropertyPricePerNight),
    };
}

/* ----------------------------------------------------------------------------
 * Owner room form → CreateRoomRequest (also sent to PUT for edits).
 * -------------------------------------------------------------------------- */
export const ROOM_TYPE_OPTIONS = ["STANDARD", "DELUXE", "SUITE", "PRIVATE", "DORMITORY", "ENTIRE_UNIT", "OTHER"] as const;

const wholeNumber = (min: number, max: number, message: string) =>
    z.string().trim().refine((v) => /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max, message);

export const roomFormSchema = z.object({
    name: z.string().trim().min(1, "Room name is required").max(150, "Use 150 characters or fewer"),
    description: z.string().trim().max(2000, "Use 2,000 characters or fewer"),
    roomType: z.enum(ROOM_TYPE_OPTIONS, { message: "Choose a room type" }),
    capacity: wholeNumber(1, 1000, "Guests per room must be between 1 and 1,000"),
    quantity: wholeNumber(1, 10000, "Number of rooms must be between 1 and 10,000"),
    pricePerNight: z
        .string()
        .trim()
        .refine((v) => /^\d{1,10}(\.\d{1,2})?$/.test(v), "Enter a nightly price like 4500 or 4500.50"),
    currency: z.string().trim().regex(/^[A-Za-z]{3}$/, "Use a 3-letter currency code, e.g. KES"),
    amenityIds: z.array(z.string()).default([]),
});

export type RoomFormValues = z.input<typeof roomFormSchema>;

/** Exactly the fields of the backend CreateRoomRequest. */
export type RoomRequest = {
    name: string;
    description: string | null;
    roomType: (typeof ROOM_TYPE_OPTIONS)[number];
    capacity: number;
    quantity: number;
    pricePerNight: number;
    currency: string;
};

export function toRoomRequest(values: z.output<typeof roomFormSchema>): RoomRequest {
    return {
        name: values.name.trim(),
        description: values.description.trim() || null,
        roomType: values.roomType,
        capacity: Number(values.capacity),
        quantity: Number(values.quantity),
        pricePerNight: Number(values.pricePerNight),
        currency: values.currency.trim().toUpperCase(),
    };
}

export const amenityInputSchema = z.object({
    name: z.string().trim().min(2, "Amenity name is required").max(80),
    category: z.string().trim().min(2, "Category is required").max(60),
    description: z.string().trim().max(400).optional().or(z.literal("")),
});

/* ----------------------------------------------------------------------------
 * Booking → CreateBookingRequest
 *   { propertyId, roomId (ROOM only), bookingScope, checkIn, checkOut, guestsCount, specialRequests? }
 * The guest is the signed-in account, so no name/email/phone is sent.
 * `acceptTerms` is a client-side confirmation only.
 * -------------------------------------------------------------------------- */
const isoDate = (message: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, message);

export const bookingFormSchema = z
    .object({
        propertyId: z.string().trim().min(1, "Select a property"),
        roomId: z.string().trim().nullable().optional(),
        bookingScope: z.enum(["ROOM", "WHOLE_PROPERTY"], { message: "Choose a room or the entire property" }),
        checkIn: isoDate("Choose a check-in date"),
        checkOut: isoDate("Choose a check-out date"),
        guestsCount: z.coerce.number().int("Guests must be a whole number").min(1, "At least one guest is required").max(1000),
        specialRequests: z.string().trim().max(1000, "Use 1,000 characters or fewer").optional().or(z.literal("")),
        acceptTerms: z.boolean().refine((value) => value, "Accept the booking terms to continue"),
    })
    .refine((data) => data.checkOut > data.checkIn, { path: ["checkOut"], message: "Check-out must be after check-in" })
    .refine((data) => data.bookingScope === "WHOLE_PROPERTY" || Boolean(data.roomId), {
        path: ["roomId"],
        message: "Select a room for this reservation",
    });

/** Exactly the fields of the backend CreateBookingRequest. */
export type BookingRequest = {
    propertyId: string;
    roomId: string | null;
    bookingScope: "ROOM" | "WHOLE_PROPERTY";
    checkIn: string;
    checkOut: string;
    guestsCount: number;
    specialRequests: string | null;
};

export function toBookingRequest(values: z.output<typeof bookingFormSchema>): BookingRequest {
    return {
        propertyId: values.propertyId,
        roomId: values.bookingScope === "ROOM" ? values.roomId ?? null : null,
        bookingScope: values.bookingScope,
        checkIn: values.checkIn,
        checkOut: values.checkOut,
        guestsCount: values.guestsCount,
        specialRequests: values.specialRequests?.trim() ? values.specialRequests.trim() : null,
    };
}

export const dateRangeSchema = z
    .object({
        checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    })
    .refine((data) => data.checkOut > data.checkIn, {
        path: ["checkOut"],
        message: "Check-out must be after check-in",
    });

export const paymentInitiateSchema = z
    .object({
        bookingId: z.string().uuid(),
        provider: z.enum(["PAYSTACK_CARD", "PAYSTACK_MOMO", "MPESA"]),
        phone: z.string().trim().optional(),
        acceptPaymentTerms: z.boolean().refine((value) => value, "Confirm the payment summary to continue"),
    })
    .refine(
        (data) =>
            data.provider === "PAYSTACK_CARD" ||
            (data.phone ? /^\+?[0-9 ]{9,20}$/.test(data.phone) : false),
        { path: ["phone"], message: "A valid mobile-money phone number is required" },
    );

/** PATCH /admin/users/{userId}/roles — at least one role must remain. */
export const userRolesSchema = z
    .array(z.enum(["GUEST", "OWNER", "ADMIN", "SUPER_ADMIN"]))
    .min(1, "A user needs at least one role.");

/** POST /admin/assistant/knowledge — approved knowledge-base entry (body unverified). */
export const knowledgeEntrySchema = z.object({
    title: z.string().trim().min(3, "Title is required").max(200, "Use 200 characters or fewer"),
    content: z.string().trim().min(10, "Write at least a sentence").max(10000, "Use 10,000 characters or fewer"),
    category: z.string().trim().max(60, "Use 60 characters or fewer").optional().or(z.literal("")),
});

/** POST /admin/notifications — announcement. */
export const announcementSchema = z.object({
    title: z.string().trim().min(3, "Title is required").max(150, "Use 150 characters or fewer"),
    message: z.string().trim().min(3, "Message is required").max(2000, "Use 2,000 characters or fewer"),
    audience: z.enum(["GUEST", "OWNER", "ALL"], { message: "Choose who receives it" }),
    channel: z.enum(["IN_APP", "EMAIL", "BOTH"], { message: "Choose how it is sent" }),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
