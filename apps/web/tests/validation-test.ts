import { describe, expect, it } from "vitest";
import {
    bookingFormSchema,
    loginSchema,
    paymentInitiateSchema,
    propertyFormSchema,
    registerSchema,
    roomFormSchema,
} from "@/lib/validation/schemas";
import { addDaysIso, formatCurrency, formatRange, todayIso } from "@/lib/format";
import { legalDocuments, legalSlugs } from "@/lib/legal";

const validRegistration = {
    firstName: "Amina",
    lastName: "Otieno",
    email: "amina@example.com",
    phoneNumber: "0712345678",
    password: "Retreat123456",
    confirmPassword: "Retreat123456",
    acceptTerms: true,
};

describe("registration validation", () => {
    it("accepts a complete registration", () => {
        expect(registerSchema.safeParse(validRegistration).success).toBe(true);
    });
    it("rejects mismatched passwords", () => {
        const result = registerSchema.safeParse({ ...validRegistration, confirmPassword: "OtherPassword123" });
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((issue) => issue.path.includes("confirmPassword"))).toBe(true);
        }
    });
    it("requires terms acceptance", () => {
        expect(registerSchema.safeParse({ ...validRegistration, acceptTerms: false }).success).toBe(false);
    });
    it("rejects an invalid email", () => {
        expect(registerSchema.safeParse({ ...validRegistration, email: "not-an-email" }).success).toBe(false);
    });
});

describe("login validation", () => {
    it("requires a password", () => {
        expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
    });
    it("rejects an invalid email", () => {
        expect(loginSchema.safeParse({ email: "not-an-email", password: "password" }).success).toBe(false);
    });
});

const baseBooking = {
    propertyId: "3f1d3c8e-1c1a-4a1b-9a1f-2a1b3c4d5e6f",
    roomId: "3f1d3c8e-1c1a-4a1b-9a1f-2a1b3c4d5e70",
    bookingScope: "ROOM" as const,
    checkIn: todayIso(),
    checkOut: addDaysIso(2),
    guestsCount: 2,
    specialRequests: "",
    acceptTerms: true,
};

describe("booking validation", () => {
    it("accepts a room reservation", () => {
        expect(bookingFormSchema.safeParse(baseBooking).success).toBe(true);
    });
    it("rejects a checkout before or on check-in", () => {
        expect(bookingFormSchema.safeParse({ ...baseBooking, checkOut: baseBooking.checkIn }).success).toBe(false);
    });
    it("requires a room for room reservations", () => {
        expect(bookingFormSchema.safeParse({ ...baseBooking, roomId: null }).success).toBe(false);
    });
    it("permits whole-property reservations without a room", () => {
        const result = bookingFormSchema.safeParse({
            ...baseBooking,
            roomId: null,
            bookingScope: "WHOLE_PROPERTY",
        });
        expect(result.success).toBe(true);
    });
    it("rejects zero guests", () => {
        expect(bookingFormSchema.safeParse({ ...baseBooking, guestsCount: 0 }).success).toBe(false);
    });
});

describe("payment validation", () => {
    it("requires a phone number for mobile money", () => {
        expect(
            paymentInitiateSchema.safeParse({
                bookingId: "3f1d3c8e-1c1a-4a1b-9a1f-2a1b3c4d5e6f",
                provider: "MPESA",
                acceptPaymentTerms: true,
            }).success,
        ).toBe(false);
    });
    it("accepts card payments without a phone", () => {
        expect(
            paymentInitiateSchema.safeParse({
                bookingId: "3f1d3c8e-1c1a-4a1b-9a1f-2a1b3c4d5e6f",
                provider: "PAYSTACK_CARD",
                acceptPaymentTerms: true,
            }).success,
        ).toBe(true);
    });
    it("requires payment terms acknowledgement", () => {
        expect(
            paymentInitiateSchema.safeParse({
                bookingId: "3f1d3c8e-1c1a-4a1b-9a1f-2a1b3c4d5e6f",
                provider: "PAYSTACK_CARD",
                acceptPaymentTerms: false,
            }).success,
        ).toBe(false);
    });
});

describe("owner property and room validation", () => {
    const property = {
        name: "Garden Residence",
        description: "A calm, light-filled home with three bedrooms and a veranda for unhurried stays.",
        propertyType: "HOUSE" as const,
        addressLine: "",
        city: "Katito",
        county: "Homa Bay",
        country: "Kenya",
        postalCode: "",
        latitude: "",
        longitude: "",
        currency: "KES",
        checkInTime: "12:00",
        checkOutTime: "11:00",
        maxGuests: "6",
        wholePropertyPricePerNight: "12000",
        amenityIds: [],
    };

    it("accepts a complete property form", () => {
        expect(propertyFormSchema.safeParse(property).success).toBe(true);
    });
    it("requires a property name", () => {
        expect(propertyFormSchema.safeParse({ ...property, name: "" }).success).toBe(false);
    });
    it("rejects an invalid property type", () => {
        expect(propertyFormSchema.safeParse({ ...property, propertyType: "CASTLE" }).success).toBe(false);
    });

    const room = {
        name: "Garden Studio",
        description: "A comfortable furnished studio.",
        roomType: "ENTIRE_UNIT" as const,
        capacity: "2",
        quantity: "1",
        pricePerNight: "3500",
        currency: "KES",
        amenityIds: [],
    };

    it("accepts a complete room form", () => {
        expect(roomFormSchema.safeParse(room).success).toBe(true);
    });
    it("requires a positive nightly room price", () => {
        expect(roomFormSchema.safeParse({ ...room, pricePerNight: "0" }).success).toBe(false);
    });
});

describe("formatting", () => {
    it("formats KES amounts", () => {
        expect(formatCurrency(4500)).toContain("4,500");
    });
    it("formats a date range", () => {
        expect(formatRange("2026-02-01", "2026-02-03")).toContain("Feb");
    });
    it("adds days reliably", () => {
        expect(addDaysIso(1, new Date("2026-01-31T10:00:00Z"))).toBe("2026-02-01");
    });
});

describe("legal documents", () => {
    it("exposes the four required documents", () => {
        expect(legalSlugs.sort()).toEqual([
            "cancellation-policy",
            "cookie-policy",
            "privacy-policy",
            "terms-and-conditions",
        ]);
    });
    it("has unique section anchors and owner-review markers on unapproved policy", () => {
        for (const slug of legalSlugs) {
            const doc = legalDocuments[slug];
            expect(doc.sections.length).toBeGreaterThan(9);
            const ids = doc.sections.map((section) => section.id);
            expect(new Set(ids).size).toBe(ids.length);
        }
        expect(
            legalDocuments["cancellation-policy"].sections.some((section) =>
                (section.ownerReview ?? "").includes("OWNER REVIEW REQUIRED"),
            ),
        ).toBe(true);
        expect(
            legalDocuments["privacy-policy"].sections.some((section) =>
                (section.ownerReview ?? "").includes("OWNER REVIEW REQUIRED"),
            ),
        ).toBe(true);
    });
});
