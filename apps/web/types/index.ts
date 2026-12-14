export type Role = "GUEST" | "OWNER" | "ADMIN" | "SUPER_ADMIN";
/** Backend property statuses (admin status endpoint). Unpublishing = PUBLISHED → DRAFT. */
export type PropertyStatus = "DRAFT" | "PUBLISHED" | "SUSPENDED" | "ARCHIVED";
export type ReservationType = "ROOM_ONLY" | "WHOLE_PROPERTY" | "BOTH";
export type BookingStatus =
    | "PENDING_PAYMENT"
    | "CONFIRMED"
    | "CANCELLED"
    | "EXPIRED";
export type PaymentStatus =
    | "INITIATED"
    | "PENDING"
    | "SUCCESS"
    | "FAILED"
    | "CANCELLED";
/** What POST /bookings/{id}/payments accepts as `provider`. */
export type PaymentProviderName = "PAYSTACK" | "MPESA";

/** What that endpoint accepts as `paymentMethod`. */
export type PaymentMethod = "CARD" | "MOBILE_MONEY" | "MPESA";

/** Radio values in the checkout UI. Never send these as `provider`. */
export type PaymentChoice = "PAYSTACK_CARD" | "PAYSTACK_MOMO" | "MPESA";

/** Provider reported on a payment. Same values as the create request. */
export type PaymentProvider = PaymentProviderName;

export interface CreatePaymentRequest {
    provider: PaymentProviderName;
    paymentMethod: PaymentMethod;
    idempotencyKey: string;
    phoneNumber?: string;
}

export interface PublicUser {
    id: string;
    firstName: string;
    lastName: string;
    /** Derived: firstName + lastName (or the backend's own full-name field). */
    fullName: string;
    email: string;
    /** Backend field: phoneNumber. */
    phone: string | null;
    /** Every role the backend grants (Spring authorities without the ROLE_ prefix). */
    roles: Role[];
    /** Highest-privilege role, used for navigation only (SUPER_ADMIN > ADMIN > OWNER > GUEST). */
    role: Role;
    emailVerified: boolean;
    createdAt: string;
}

export interface Amenity {
    id: string;
    name: string;
    slug: string;
    category: string;
    description: string | null;
}

export interface PropertyImage {
    id: string;
    propertyId?: string;
    roomId?: string | null;
    url: string;
    alt: string | null;
    sortOrder: number;
    primary: boolean;
    createdAt?: string;
}

export interface Room {
    id: string;
    propertyId: string;
    name: string;
    description: string | null;
    /** Backend roomType: STANDARD | DELUXE | SUITE | DORMITORY | PRIVATE | ENTIRE_UNIT | OTHER. */
    roomType: string | null;
    capacity: number;
    pricePerNight: number;
    currency: string;
    imageUrl: string | null;
    images: PropertyImage[];
    /** Identical units of this room (backend: quantity). */
    totalUnits: number;
    amenities: Amenity[];
    available?: boolean;
    /** Backend room status (changed via PATCH …/rooms/{roomId}/status), if provided. */
    status?: string | null;
}

/**
 * Property as used by the UI. Backend fields follow CreatePropertyRequest /
 * OwnerPropertyResponse (propertyType, city, county, country, maxGuests,
 * wholePropertyPricePerNight, checkInTime, checkOutTime…); `location`,
 * `wholePropertyPrice` and `reservationType` are derived for display.
 */
export interface PropertySummary {
    id: string;
    name: string;
    tagline: string | null;
    propertyType: string | null;
    city: string;
    county: string | null;
    country: string;
    /** Display string: "City, County, Country" (or the backend's own location). */
    location: string;
    status: PropertyStatus;
    /** Derived: a whole-property price means the residence can be booked entirely. */
    reservationType: ReservationType;
    /** Backend: wholePropertyPricePerNight. */
    wholePropertyPrice: number | null;
    /** Backend: maxGuests. */
    wholePropertyCapacity: number | null;
    maxGuests: number | null;
    currency: string;
    /** null when the backend doesn't report it. */
    bedrooms: number | null;
    bathrooms: number | null;
    heroImage: string | null;
    fromPrice: number | null;
    /** "HH:mm", from LocalTime. */
    checkInTime: string | null;
    checkOutTime: string | null;
    createdAt: string;
}

export interface PropertyDetail extends PropertySummary {
    description: string;
    /** Backend: addressLine. */
    address: string | null;
    postalCode: string | null;
    latitude: number | null;
    longitude: number | null;
    ownerId: string;
    images: PropertyImage[];
    rooms: Room[];
    amenities: Amenity[];
}

export type BookingScope = "ROOM" | "WHOLE_PROPERTY";

/** One entry of GET /api/v1/properties/{id}/availability (the response is a list). */
export interface AvailabilityEntry {
    scope: BookingScope;
    roomId: string | null;
    roomName: string | null;
    available: boolean;
    availableUnits: number;
    /** Rate for these dates from the backend (authoritative over listed prices). */
    nightlyRate: number | null;
    currency: string;
}

/** Combined ROOM + WHOLE_PROPERTY availability for one date range and guest count. */
export interface AvailabilityResult {
    propertyId: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    guests: number;
    rooms: { roomId: string; name: string; available: boolean; remaining: number; nightlyRate: number | null; currency: string }[];
    /** null when the property isn't offered as a whole (or that check failed). */
    wholeProperty: { available: boolean; nightlyRate: number | null; currency: string } | null;
    /** Non-fatal problems, e.g. one of the two scope checks failed. */
    notes: string[];
}

export interface Booking {
    id: string;
    reference: string;
    userId: string;
    propertyId: string;
    propertyName: string;
    propertyLocation: string;
    propertyImage: string | null;
    roomId: string | null;
    roomName: string | null;
    reservationType: ReservationType;
    checkIn: string;
    checkOut: string;
    nights: number;
    adults: number;
    children: number;
    guestName: string;
    guestEmail: string;
    guestPhone: string;
    specialRequests: string | null;
    nightlyRate: number;
    totalAmount: number;
    currency: string;
    status: BookingStatus;
    createdAt: string;
    cancelledAt: string | null;
    paymentStatus: PaymentStatus | null;
    paymentReference: string | null;
    guestUserId: string;
}

export interface OwnerBooking extends Booking {
    guestEmail: string;
    guestPhone: string;
}

export interface Payment {
    id: string;
    reference: string;
    bookingId: string;
    bookingReference: string;
    provider: PaymentProvider;
    /** Payment method within the provider (card, mobile money, M-Pesa STK…), when reported. */
    method: string | null;
    status: PaymentStatus;
    amount: number;
    currency: string;
    phone: string | null;
    checkoutUrl: string | null;
    failureReason: string | null;
    verifiedBy: string | null;
    verifiedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface PaymentInitiation {
    payment: Payment;
    requiresRedirect: boolean;
    checkoutUrl: string | null;
    reused: boolean;
    message: string;
}

export interface Notification {
    id: string;
    title: string;
    message: string;
    type: string;
    /** True once read (from `read`/`isRead` or a `readAt` timestamp). */
    read: boolean;
    readAt: string | null;
    createdAt: string;
}

export interface Paginated<T> {
    items: T[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
}

export interface ApiErrorBody {
    status: number;
    code: string;
    message: string;
    fieldErrors?: Record<string, string>;
}


export interface PropertyQuery {
    q?: string;
    guests?: number;
    minPrice?: number;
    maxPrice?: number;
    sort?: "newest" | "price_asc" | "price_desc";
    page?: number;
    pageSize?: number;
}

/* -------------------------------------------------------------------------- */
/* Admin (AdminDashboardController, AdminUserController, AdminPropertyController,
   AdminPaymentController, AdminNotificationController)                        */
/* -------------------------------------------------------------------------- */

export interface StatusCount {
    status: string;
    count: number;
}

export interface CurrencyAmount {
    currency: string;
    amount: number;
}

/** GET /api/v1/admin/stats. `null` = the backend did not report that figure. */
export interface AdminDashboardStats {
    users: {
        total: number | null;
        active: number | null;
        verified: number | null;
        unverified: number | null;
        owners: number | null;
        admins: number | null;
    };
    properties: { total: number | null; byStatus: StatusCount[] };
    bookings: { total: number | null; byStatus: StatusCount[] };
    payments: { total: number | null; byStatus: StatusCount[] };
    /** Successful revenue grouped by currency. */
    revenue: CurrencyAmount[];
}

/** GET /api/v1/owner/stats. `null` = the backend did not report that figure. */
export interface OwnerDashboardStats {
    properties: { total: number | null; byStatus: StatusCount[] };
    rooms: { total: number | null; active: number | null };
    bookings: { total: number | null; byStatus: StatusCount[] };
    upcomingCheckIns: number | null;
    /** 0–100 when reported. */
    occupancyRate: number | null;
    /** Successful revenue grouped by currency. */
    revenue: CurrencyAmount[];
}

export type OwnerBookingQuery = {
    status?: string;
    /** YYYY-MM-DD */
    from?: string;
    /** YYYY-MM-DD */
    to?: string;
    page?: number;
    pageSize?: number;
};

/** Item of GET /api/v1/admin/users and GET /api/v1/admin/users/{userId}. */
export interface AdminUser extends PublicUser {
    /** null when the backend doesn't report account status. */
    active: boolean | null;
    /** Raw backend status label, when provided (e.g. ACTIVE, DISABLED). */
    accountStatus: string | null;
    lastLoginAt: string | null;
}

/** Item of GET /api/v1/admin/properties. */
export interface AdminProperty extends PropertySummary {
    description: string;
    ownerName: string;
    ownerEmail: string;
    updatedAt: string;
}

export type AnnouncementAudience = "GUEST" | "OWNER" | "ALL";
export type AnnouncementChannel = "IN_APP" | "EMAIL" | "BOTH";

/** Item of GET /api/v1/admin/notifications (delivery history). */
export type ContactEnquiryStatus = "NEW" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export interface ContactEnquiry {
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    status: ContactEnquiryStatus;
    createdAt: string;
    updatedAt: string;
}

export interface AdminNotification {
    id: string;
    title: string;
    message: string;
    audience: string | null;
    channel: string | null;
    status: string | null;
    recipient: string | null;
    recipientCount: number | null;
    failureReason: string | null;
    createdAt: string;
    sentAt: string | null;
}

/* -------------------------------------------------------------------------- */
/* Assistant (chatbot)                                                         */
/* -------------------------------------------------------------------------- */

export type ChatRole = "user" | "assistant" | "system";

export interface ChatMessage {
    id: string;
    role: ChatRole;
    content: string;
    createdAt: string;
}

export interface Conversation {
    id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
    /** Preview of the latest message, when the list endpoint provides one. */
    lastMessage: string | null;
    messageCount: number | null;
    /** Present on GET /assistant/conversations/{id}. */
    messages: ChatMessage[];
}

/** Item of GET /api/v1/admin/assistant/knowledge. */
export interface KnowledgeEntry {
    id: string;
    title: string;
    content: string;
    category: string | null;
    createdAt: string;
    createdBy: string | null;
}
