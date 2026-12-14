import { apiFetch } from "@/lib/api/client";
import { idSegment } from "@/lib/api/ids";
import {
    normalizeConversation,
    normalizeKnowledgeEntry,
    normalizeNotification,
    normalizeSendResult,
    type SendResult,
    normalizeAdminNotification,
    normalizeContactEnquiry,
    normalizeAdminProperty,
    normalizeAdminUser,
    normalizeAmenity,
    buildAvailability,
    normalizeAvailabilityEntries,
    normalizeBooking,
    normalizeInitiation,
    normalizePayment,
    normalizePropertyDetail,
    normalizePropertySummary,
    normalizeRoom,
    normalizeImage,
    normalizeUser,
    toList,
    toPage,
} from "@/lib/api/normalize";
import type { BookingRequest, PropertyRequest, RegisterRequest, RoomRequest } from "@/lib/validation/schemas";
import type {
    BookingScope,
    Conversation,
    KnowledgeEntry,
    Notification,
    AdminNotification,
    ContactEnquiry,
    ContactEnquiryStatus,
    AdminProperty,
    AdminUser,
    AnnouncementAudience,
    AnnouncementChannel,
    PropertyStatus,
    Role,
    Amenity,
    AvailabilityResult,
    Booking,
    Paginated,
    Payment,
    PaymentInitiation,
    PropertyDetail,
    PropertySummary,
    Room,
    PropertyImage,
} from "@/types";

/**
 * Browser client for the Spring Boot API.
 *
 * Every path below is confirmed against the backend controllers (see
 * /api-inventory). Request *bodies* marked "body unverified" follow the
 * frontend form until the backend DTO is shared; Spring's validation errors
 * are shown under the matching field if a name differs.
 */
/** Path-safe id; refuses empty/"undefined" ids before any request (see lib/api/ids.ts). */
const enc = (value: unknown) => idSegment(value);

/** POST /bookings/{id}/payments. UI choices must be mapped to these values first. */
type CreatePaymentRequest = {
    provider: "PAYSTACK" | "MPESA";
    paymentMethod: "CARD" | "MOBILE_MONEY" | "MPESA";
    idempotencyKey: string;
    phoneNumber?: string;
};

/* AuthController ------------------------------------------------------------ */
export const authService = {
    /** POST /api/v1/auth/register — RegisterRequest. */
    register: (body: RegisterRequest) => apiFetch<unknown>("/auth/register", { method: "POST", body }),
    /** POST /api/v1/auth/login — LoginRequest → AuthMeResponse + session. */
    login: (body: { email: string; password: string }) =>
        apiFetch<unknown>("/auth/login", { method: "POST", body }).then(normalizeUser),
    /** POST /api/v1/auth/logout → 204. */
    logout: () => apiFetch<null>("/auth/logout", { method: "POST" }),
    /** GET /api/v1/auth/me — AuthMeResponse. */
    me: () => apiFetch<unknown>("/auth/me").then(normalizeUser),
    /** POST /api/v1/auth/email/verify — VerifyEmailRequest { token } → 204. */
    verifyEmail: (token: string) => apiFetch<null>("/auth/email/verify", { method: "POST", body: { token } }),
    /**
     * POST /api/v1/auth/email/resend — { email } → 202 with a generic message.
     * The response never reveals whether the account exists.
     */
    resendVerification: (email: string) =>
        apiFetch<unknown>("/auth/email/resend", { method: "POST", body: { email: email.trim().toLowerCase() } }).then(genericMessage),
    /** POST /api/v1/auth/forgot-password — { email } → 202 with the same generic message either way. */
    forgotPassword: (email: string) =>
        apiFetch<unknown>("/auth/forgot-password", { method: "POST", body: { email: email.trim().toLowerCase() } }).then(genericMessage),
    /**
     * POST /api/v1/auth/reset-password — { token, newPassword } → 204.
     * Invalid / expired / used tokens → 400. Success revokes every session.
     */
    resetPassword: (body: { token: string; newPassword: string }) =>
        apiFetch<null>("/auth/reset-password", { method: "POST", body }),
    /**
     * PUT /api/v1/auth/me — { firstName, lastName, phoneNumber }. Email, roles and
     * verification status are preserved by the backend. An empty phone is sent as
     * null so it can be cleared.
     */
    updateProfile: (body: { firstName: string; lastName: string; phoneNumber: string | null }) =>
        apiFetch<unknown>("/auth/me", { method: "PUT", body }).then((raw) => (raw ? normalizeUser(raw) : null)),
    /**
     * POST /api/v1/auth/password — body unverified (DTO not shared yet). Sends
     * currentPassword, newPassword and confirmPassword; Spring ignores fields
     * the DTO doesn't declare. Success revokes every session.
     */
    changePassword: (body: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
        apiFetch<unknown>("/auth/password", { method: "POST", body }),
};

/* Contact Us ---------------------------------------------------------------- */
export type ContactEnquirySubmission = {
    id: string;
    status: string;
    submittedAt: string;
    message: string;
};

export const contactService = {
    /** POST /api/v1/contact — public Contact Us enquiry. */
    submit: (body: { name: string; email: string; subject: string; message: string }) =>
        apiFetch<ContactEnquirySubmission>("/contact", { method: "POST", body }),
};

/* NotificationController ---------------------------------------------------- */
export const notificationService = {
    /** GET /api/v1/notifications?page&size — newest first. `page` is 1-based here. */
    list: (page = 1, pageSize = 20): Promise<Paginated<Notification>> =>
        apiFetch<unknown>(`/notifications?page=${Math.max(0, page - 1)}&size=${pageSize}`).then((raw) =>
            toPage(raw, "GET /notifications", normalizeNotification, { page, pageSize }),
        ),
    /** POST /api/v1/notifications/{id}/read — idempotent. */
    markRead: (id: string) => apiFetch<unknown>(`/notifications/${enc(id)}/read`, { method: "POST" }),
};

/* AssistantConversationController ------------------------------------------- */
export const assistantService = {
    /** POST /api/v1/assistant/conversations — { title }. */
    create: (title: string): Promise<Conversation> =>
        apiFetch<unknown>("/assistant/conversations", { method: "POST", body: { title } }).then(normalizeConversation),
    /** GET /api/v1/assistant/conversations — the signed-in user's conversations. */
    list: (): Promise<Conversation[]> =>
        apiFetch<unknown>("/assistant/conversations").then((raw) =>
            toList(raw, "GET /assistant/conversations", normalizeConversation),
        ),
    /** GET /api/v1/assistant/conversations/{conversationId} — with messages. */
    get: (conversationId: string): Promise<Conversation> =>
        apiFetch<unknown>(`/assistant/conversations/${enc(conversationId)}`).then(normalizeConversation),
    /** POST /api/v1/assistant/conversations/{conversationId}/messages — { message } → AI response. */
    send: (conversationId: string, message: string): Promise<SendResult> =>
        apiFetch<unknown>(`/assistant/conversations/${enc(conversationId)}/messages`, {
            method: "POST",
            body: { message },
        }).then(normalizeSendResult),
    /** DELETE /api/v1/assistant/conversations/{conversationId} */
    remove: (conversationId: string) =>
        apiFetch<unknown>(`/assistant/conversations/${enc(conversationId)}`, { method: "DELETE" }),
};

/* PropertyController, AvailabilityController, AmenityController (public) --- */
export const catalogueService = {
    /** GET /api/v1/properties */
    properties: (query: Record<string, string | number | undefined> = {}) => {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(query)) {
            if (value !== undefined && value !== "") params.set(key, String(value));
        }
        const suffix = params.size ? `?${params.toString()}` : "";
        return apiFetch<unknown>(`/properties${suffix}`).then(
            (raw): Paginated<PropertySummary> => toPage(raw, "GET /properties", normalizePropertySummary),
        );
    },
    /** GET /api/v1/properties/{id} */
    property: (id: string): Promise<PropertyDetail> =>
        apiFetch<unknown>(`/properties/${enc(id)}`).then(normalizePropertyDetail),
    /**
     * GET /api/v1/properties/{propertyId}/availability?checkIn&checkOut&guests&bookingScope.
     * `guests` is required by the backend. Rooms (bookingScope=ROOM) are always
     * checked; the whole property (bookingScope=WHOLE_PROPERTY) only when the
     * property offers it. Both run in parallel; one failing scope is reported
     * as a note instead of hiding the other.
     */
    availability: async (
        id: string,
        options: { checkIn: string; checkOut: string; guests: number; includeWholeProperty?: boolean; roomNames?: Record<string, string> },
    ): Promise<AvailabilityResult> => {
        const guests = Math.max(1, Math.floor(options.guests || 1));
        const url = (scope: BookingScope) =>
            `/properties/${enc(id)}/availability?checkIn=${encodeURIComponent(options.checkIn)}&checkOut=${encodeURIComponent(options.checkOut)}&guests=${guests}&bookingScope=${scope}`;
        const [rooms, whole] = await Promise.allSettled([
            apiFetch<unknown>(url("ROOM")).then(normalizeAvailabilityEntries),
            options.includeWholeProperty ? apiFetch<unknown>(url("WHOLE_PROPERTY")).then(normalizeAvailabilityEntries) : Promise.resolve(null),
        ]);
        if (rooms.status === "rejected" && (whole.status === "rejected" || !options.includeWholeProperty)) {
            throw rooms.reason;
        }
        const notes: string[] = [];
        if (rooms.status === "rejected") notes.push("Room availability couldn't be checked right now.");
        if (whole.status === "rejected") notes.push("Whole-property availability couldn't be checked right now.");
        return buildAvailability({
            propertyId: id,
            checkIn: options.checkIn,
            checkOut: options.checkOut,
            guests,
            roomEntries: rooms.status === "fulfilled" ? rooms.value : [],
            wholeEntries: whole.status === "fulfilled" ? whole.value : null,
            roomNames: options.roomNames,
            notes,
        });
    },
    /** GET /api/v1/amenities */
    amenities: (): Promise<Amenity[]> =>
        apiFetch<unknown>("/amenities").then((raw) => toList(raw, "GET /amenities", normalizeAmenity)),
    /** GET /api/v1/amenities/{id} */
    amenity: (id: string): Promise<Amenity> => apiFetch<unknown>(`/amenities/${enc(id)}`).then(normalizeAmenity),
};

/* BookingController --------------------------------------------------------- */
export const bookingService = {
    /** POST /api/v1/bookings — CreateBookingRequest (the guest is the signed-in account). */
    create: (body: BookingRequest): Promise<Booking> =>
        apiFetch<unknown>("/bookings", { method: "POST", body }).then(normalizeBooking),
    /** GET /api/v1/bookings */
    list: (): Promise<Booking[]> =>
        apiFetch<unknown>("/bookings").then((raw) => toList(raw, "GET /bookings", normalizeBooking)),
    /** GET /api/v1/bookings/{bookingId} */
    get: (id: string): Promise<Booking> => apiFetch<unknown>(`/bookings/${enc(id)}`).then(normalizeBooking),
    /** POST /api/v1/bookings/{bookingId}/cancel */
    cancel: (id: string): Promise<Booking | null> =>
        apiFetch<unknown>(`/bookings/${enc(id)}/cancel`, { method: "POST" }).then((raw) =>
            raw ? normalizeBooking(raw) : null,
        ),
};

/* PaymentController (provider webhooks/callbacks are server-to-server only) - */
export const paymentService = {
    /**
     * POST /api/v1/bookings/{bookingId}/payments.
     * Body: { provider: PAYSTACK|MPESA, paymentMethod: CARD|MOBILE_MONEY|MPESA,
     * idempotencyKey, phoneNumber? }. The header is extra; validation reads the body.
     * A 409 means a payment already exists — the panel should resume it.
     */
    initiate: (
        bookingId: string,
        input: CreatePaymentRequest,
        idempotencyKey: string,
    ): Promise<PaymentInitiation> =>
        apiFetch<unknown>(`/bookings/${enc(bookingId)}/payments`, {
            method: "POST",
            headers: { "Idempotency-Key": idempotencyKey },
            body: {
                provider: input.provider,
                paymentMethod: input.paymentMethod,
                idempotencyKey: input.idempotencyKey,
                ...(input.phoneNumber ? { phoneNumber: input.phoneNumber } : {}),
            },
        }).then(normalizeInitiation),
    /** GET /api/v1/bookings/{bookingId}/payments — used to resume after a 409. */
    listForBooking: (bookingId: string): Promise<Payment[]> =>
        apiFetch<unknown>(`/bookings/${enc(bookingId)}/payments`).then((raw) =>
            toList(raw, "GET /bookings/{bookingId}/payments", normalizePayment),
        ),
    /** GET /api/v1/payments/{paymentId} */
    get: (paymentId: string): Promise<Payment> =>
        apiFetch<unknown>(`/payments/${enc(paymentId)}`).then(normalizePayment),
    /** POST /api/v1/payments/{paymentId}/reconcile — re-check the provider. */
    reconcile: (paymentId: string): Promise<Payment | null> =>
        apiFetch<unknown>(`/payments/${enc(paymentId)}/reconcile`, { method: "POST" }).then((raw) =>
            raw ? normalizePayment(raw) : null,
        ),
};

/* OwnerPropertyController, OwnerRoomController, Owner*AmenityController ----- */
const ownerProperty = (propertyId: string) => `/owner/properties/${enc(propertyId)}`;
const ownerRoom = (propertyId: string, roomId: string) => `${ownerProperty(propertyId)}/rooms/${enc(roomId)}`;

export const ownerService = {
    /** GET /api/v1/owner/properties */
    properties: () =>
        apiFetch<unknown>("/owner/properties").then((raw) =>
            toList(raw, "GET /owner/properties", normalizePropertySummary),
        ),
    /** GET /api/v1/owner/properties/{id} */
    property: (id: string) => apiFetch<unknown>(ownerProperty(id)).then(normalizePropertyDetail),
    /** POST /api/v1/owner/properties — CreatePropertyRequest. */
    createProperty: (body: PropertyRequest) =>
        apiFetch<unknown>("/owner/properties", { method: "POST", body }).then(normalizePropertyDetail),
    /** PUT /api/v1/owner/properties/{propertyId} — same fields as CreatePropertyRequest (update DTO unverified). */
    updateProperty: (id: string, body: PropertyRequest) =>
        apiFetch<unknown>(ownerProperty(id), { method: "PUT", body }).then(normalizePropertyDetail),
    /** POST multipart image upload to the owner's property gallery. */
    uploadPropertyImage: (propertyId: string, file: File): Promise<PropertyImage> => {
        const body = new FormData(); body.append("file", file); body.append("altText", file.name.replace(/\.[^.]+$/, ""));
        return apiFetch<unknown>(`${ownerProperty(propertyId)}/images`, { method: "POST", body }).then(normalizeImage);
    },
    deletePropertyImage: (propertyId: string, imageId: string) =>
        apiFetch<null>(`${ownerProperty(propertyId)}/images/${enc(imageId)}`, { method: "DELETE" }),
    updatePropertyImage: (propertyId: string, imageId: string, body: { sortOrder?: number; primary?: boolean; altText?: string }) =>
        apiFetch<unknown>(`${ownerProperty(propertyId)}/images/${enc(imageId)}`, { method: "PATCH", body }).then(normalizeImage),
    uploadRoomImage: (propertyId: string, roomId: string, file: File): Promise<PropertyImage> => {
        const body = new FormData(); body.append("file", file); body.append("altText", file.name.replace(/\.[^.]+$/, ""));
        return apiFetch<unknown>(`${ownerRoom(propertyId, roomId)}/images`, { method: "POST", body }).then(normalizeImage);
    },
    deleteRoomImage: (propertyId: string, roomId: string, imageId: string) =>
        apiFetch<null>(`${ownerRoom(propertyId, roomId)}/images/${enc(imageId)}`, { method: "DELETE" }),
    updateRoomImage: (propertyId: string, roomId: string, imageId: string, body: { sortOrder?: number; primary?: boolean; altText?: string }) =>
        apiFetch<unknown>(`${ownerRoom(propertyId, roomId)}/images/${enc(imageId)}`, { method: "PATCH", body }).then(normalizeImage),

    /** POST /api/v1/owner/properties/{propertyId}/publish */
    publish: (id: string) => apiFetch<unknown>(`${ownerProperty(id)}/publish`, { method: "POST" }),
    /** GET /api/v1/owner/properties/{propertyId}/amenities */
    propertyAmenities: (propertyId: string) =>
        apiFetch<unknown>(`${ownerProperty(propertyId)}/amenities`).then((raw) =>
            toList(raw, "GET /owner/properties/{id}/amenities", normalizeAmenity),
        ),
    /** PUT /api/v1/owner/properties/{propertyId}/amenities/{amenityId} */
    assignPropertyAmenity: (propertyId: string, amenityId: string) =>
        apiFetch<unknown>(`${ownerProperty(propertyId)}/amenities/${enc(amenityId)}`, { method: "PUT" }),
    /** DELETE /api/v1/owner/properties/{propertyId}/amenities/{amenityId} */
    removePropertyAmenity: (propertyId: string, amenityId: string) =>
        apiFetch<unknown>(`${ownerProperty(propertyId)}/amenities/${enc(amenityId)}`, { method: "DELETE" }),

    /** GET /api/v1/owner/properties/{propertyId}/rooms */
    rooms: (propertyId: string): Promise<Room[]> =>
        apiFetch<unknown>(`${ownerProperty(propertyId)}/rooms`).then((raw) =>
            toList(raw, "GET /owner/properties/{id}/rooms", normalizeRoom),
        ),
    /** POST /api/v1/owner/properties/{propertyId}/rooms — CreateRoomRequest. */
    createRoom: (propertyId: string, body: RoomRequest): Promise<Room> =>
        apiFetch<unknown>(`${ownerProperty(propertyId)}/rooms`, { method: "POST", body }).then(normalizeRoom),
    /** PUT /api/v1/owner/properties/{propertyId}/rooms/{roomId} — same fields as CreateRoomRequest (update DTO unverified). */
    updateRoom: (propertyId: string, roomId: string, body: RoomRequest): Promise<Room> =>
        apiFetch<unknown>(ownerRoom(propertyId, roomId), { method: "PUT", body }).then(normalizeRoom),
    /** PATCH /api/v1/owner/properties/{propertyId}/rooms/{roomId}/status — body unverified ({ status }). */
    setRoomStatus: (propertyId: string, roomId: string, status: string) =>
        apiFetch<unknown>(`${ownerRoom(propertyId, roomId)}/status`, { method: "PATCH", body: { status } }),

    /** PUT /api/v1/owner/properties/{propertyId}/rooms/{roomId}/amenities/{amenityId} (path prefix assumed) */
    assignRoomAmenity: (propertyId: string, roomId: string, amenityId: string) =>
        apiFetch<unknown>(`${ownerRoom(propertyId, roomId)}/amenities/${enc(amenityId)}`, { method: "PUT" }),
    /** DELETE …/rooms/{roomId}/amenities/{amenityId} (path prefix assumed) */
    removeRoomAmenity: (propertyId: string, roomId: string, amenityId: string) =>
        apiFetch<unknown>(`${ownerRoom(propertyId, roomId)}/amenities/${enc(amenityId)}`, { method: "DELETE" }),
};

/* Admin controllers (ADMIN role) + AmenityController writes --------------- */
export type AnnouncementRequest = {
    title: string;
    message: string;
    audience: AnnouncementAudience;
    channel: AnnouncementChannel;
};

export const adminService = {
    /**
     * PATCH /api/v1/admin/users/{userId}/roles — UpdateUserRolesRequest
     * { addRoles: Set<Role>, removeRoles: Set<Role> }. Both are @NotNull, so
     * they are always sent (empty arrays when nothing changes on that side).
     * The backend decides what is allowed.
     */
    updateUserRoles: (userId: string, change: RoleChange): Promise<AdminUser | null> =>
        apiFetch<unknown>(`/admin/users/${enc(userId)}/roles`, {
            method: "PATCH",
            body: { addRoles: change.addRoles, removeRoles: change.removeRoles },
        }).then((raw) => (raw ? normalizeAdminUser(raw) : null)),
    /**
     * PATCH /api/v1/admin/users/{userId}/status — body unverified. Sends both
     * `active` and `status`; Spring Boot ignores whichever the DTO doesn't declare.
     */
    setUserStatus: (userId: string, active: boolean): Promise<AdminUser | null> =>
        apiFetch<unknown>(`/admin/users/${enc(userId)}/status`, {
            method: "PATCH",
            body: userStatusBody(active),
        }).then((raw) => (raw ? normalizeAdminUser(raw) : null)),
    /**
     * POST /api/v1/admin/properties/{id}/status — { status }.
     * DRAFT (unpublish) · PUBLISHED · SUSPENDED · ARCHIVED.
     */
    setPropertyStatus: (id: string, status: PropertyStatus): Promise<AdminProperty | null> =>
        apiFetch<unknown>(`/admin/properties/${enc(id)}/status`, { method: "POST", body: { status } }).then((raw) =>
            raw ? normalizeAdminProperty(raw) : null,
        ),
    /** GET /api/v1/admin/assistant/knowledge?page&size (browser refresh after edits). */
    knowledge: (page = 1, pageSize = 20): Promise<Paginated<KnowledgeEntry>> =>
        apiFetch<unknown>(`/admin/assistant/knowledge?page=${Math.max(0, page - 1)}&size=${pageSize}`).then((raw) =>
            toPage(raw, "GET /admin/assistant/knowledge", normalizeKnowledgeEntry, { page, pageSize }),
        ),
    /** POST /api/v1/admin/assistant/knowledge — body unverified ({ title, content, category? }). */
    addKnowledge: (body: { title: string; content: string; category?: string }): Promise<KnowledgeEntry | null> =>
        apiFetch<unknown>("/admin/assistant/knowledge", { method: "POST", body }).then((raw) =>
            raw ? normalizeKnowledgeEntry(raw) : null,
        ),
    /** DELETE /api/v1/admin/assistant/knowledge/{id} */
    deleteKnowledge: (id: string) =>
        apiFetch<unknown>(`/admin/assistant/knowledge/${enc(id)}`, { method: "DELETE" }),
    /** POST /api/v1/admin/notifications — announcement { title, message, audience, channel }. */
    sendAnnouncement: (body: AnnouncementRequest): Promise<AdminNotification | null> =>
        apiFetch<unknown>("/admin/notifications", { method: "POST", body }).then((raw) =>
            raw ? normalizeAdminNotification(raw) : null,
        ),
    /** GET /api/v1/admin/contact-enquiries?page&size — ADMIN only. */
    contactEnquiries: (page = 1, pageSize = 20): Promise<Paginated<ContactEnquiry>> =>
        apiFetch<unknown>(`/admin/contact-enquiries?page=${Math.max(0, page - 1)}&size=${pageSize}`).then((raw) =>
            toPage(raw, "GET /admin/contact-enquiries", normalizeContactEnquiry, { page, pageSize }),
        ),
    /** GET /api/v1/admin/contact-enquiries/{id} — ADMIN only. */
    contactEnquiry: (id: string): Promise<ContactEnquiry> =>
        apiFetch<unknown>(`/admin/contact-enquiries/${enc(id)}`).then(normalizeContactEnquiry),
    /** PATCH /api/v1/admin/contact-enquiries/{id}/status — { status }. */
    updateContactEnquiryStatus: (id: string, status: ContactEnquiryStatus): Promise<ContactEnquiry> =>
        apiFetch<unknown>(`/admin/contact-enquiries/${enc(id)}/status`, { method: "PATCH", body: { status } }).then(normalizeContactEnquiry),
    /** POST /api/v1/amenities — body unverified ({ name, category, description }). */
    createAmenity: (body: unknown): Promise<Amenity> =>
        apiFetch<unknown>("/amenities", { method: "POST", body }).then(normalizeAmenity),
    /** PUT /api/v1/amenities/{id} */
    updateAmenity: (id: string, body: unknown): Promise<Amenity> =>
        apiFetch<unknown>(`/amenities/${enc(id)}`, { method: "PUT", body }).then(normalizeAmenity),
    /** DELETE /api/v1/amenities/{id} */
    deleteAmenity: (id: string) => apiFetch<unknown>(`/amenities/${enc(id)}`, { method: "DELETE" }),
};

/**
 * The backend assigns amenities one at a time. Applies the difference between
 * the current and desired sets and reports any that failed.
 */
export async function syncAmenities(
    current: string[],
    desired: string[],
    assign: (amenityId: string) => Promise<unknown>,
    remove: (amenityId: string) => Promise<unknown>,
): Promise<{ failed: number }> {
    const add = desired.filter((id) => !current.includes(id));
    const drop = current.filter((id) => !desired.includes(id));
    const results = await Promise.allSettled([...add.map(assign), ...drop.map(remove)]);
    return { failed: results.filter((result) => result.status === "rejected").length };
}

export function userStatusBody(active: boolean) {
    return { active, status: active ? "ACTIVE" : "INACTIVE" };
}

export type RoleChange = { addRoles: Role[]; removeRoles: Role[] };

/** Difference between the current and desired role sets, in a stable order. */
export function roleChange(current: readonly Role[], desired: readonly Role[]): RoleChange {
    const order: Role[] = ["GUEST", "OWNER", "ADMIN", "SUPER_ADMIN"];
    return {
        addRoles: order.filter((role) => desired.includes(role) && !current.includes(role)),
        removeRoles: order.filter((role) => current.includes(role) && !desired.includes(role)),
    };
}

/** The backend's generic 202 message, if it sent one. */
function genericMessage(raw: unknown): string | null {
    if (typeof raw === "string" && raw.trim()) return raw.trim();
    if (raw && typeof raw === "object") {
        const message = (raw as Record<string, unknown>).message;
        if (typeof message === "string" && message.trim()) return message.trim();
    }
    return null;
}