import type { Metadata } from "next";
import { Alert, Badge, ButtonLink } from "@/components/ui/primitives";

export const metadata: Metadata = {
    title: "API integration inventory",
    description: "Spring Boot endpoints consumed by the Restful Retreat frontend.",
};

type Contract = "Mapped" | "Live verified" | "Not in available snapshot" | "Body unverified" | "Path prefix assumed" | "Server-to-server" | "Added in patch";
type Row = { method: string; path: string; auth: string; screen: string; contract: Contract };
type Group = { controller: string; rows: Row[] };

/** Source: @RequestMapping/@*Mapping annotations in apps/api (src/main/java/com/restfulretreat/api). */
const groups: Group[] = [
    {
        controller: "AuthController",
        rows: [
            { method: "POST", path: "/api/v1/auth/register", auth: "Public + CSRF", screen: "/register", contract: "Mapped" },
            { method: "POST", path: "/api/v1/auth/login", auth: "Public + CSRF", screen: "/login", contract: "Mapped" },
            { method: "POST", path: "/api/v1/auth/logout", auth: "Session + CSRF", screen: "Sign-out buttons", contract: "Mapped" },
            { method: "GET", path: "/api/v1/auth/csrf", auth: "Public", screen: "Before every POST/PUT/PATCH/DELETE", contract: "Mapped" },
            { method: "POST", path: "/api/v1/auth/email/verify", auth: "Public + CSRF", screen: "/verify-email?token=…", contract: "Mapped" },
            { method: "POST", path: "/api/v1/auth/email/resend", auth: "Public + CSRF", screen: "/verify-email resend form ({ email }) → 202 generic", contract: "Not in available snapshot" },
            { method: "POST", path: "/api/v1/auth/forgot-password", auth: "Public + CSRF", screen: "/forgot-password ({ email }) → 202 generic", contract: "Not in available snapshot" },
            { method: "POST", path: "/api/v1/auth/reset-password", auth: "Public + CSRF", screen: "/reset-password?token=… ({ token, newPassword }) → 204", contract: "Not in available snapshot" },
            { method: "GET", path: "/api/v1/auth/me", auth: "Session", screen: "Header, guards, /account/profile", contract: "Mapped" },
            { method: "PUT", path: "/api/v1/auth/me", auth: "Session + CSRF", screen: "/account/profile ({ firstName, lastName, phoneNumber })", contract: "Mapped" },
            { method: "POST", path: "/api/v1/auth/password", auth: "Session + CSRF", screen: "/account/security — revokes all sessions ({ currentPassword, newPassword, confirmPassword })", contract: "Body unverified" },
        ],
    },
    {
        controller: "PropertyController · AvailabilityController",
        rows: [
            { method: "GET", path: "/api/v1/properties", auth: "Public", screen: "/, /apartments, /admin", contract: "Mapped" },
            { method: "GET", path: "/api/v1/properties/{id}", auth: "Public", screen: "/apartments/[id], /booking/[id] — includes property gallery", contract: "Mapped" },
            { method: "GET", path: "/api/v1/properties/{propertyId}/rooms", auth: "Public", screen: "Published property details — active rooms and room galleries", contract: "Added in patch" },
            { method: "GET", path: "/api/v1/properties/{propertyId}/availability?checkIn&checkOut&guests&bookingScope", auth: "Public", screen: "Availability checker, booking step 2 — ROOM and WHOLE_PROPERTY checked in parallel", contract: "Mapped" },
        ],
    },
    {
        controller: "AmenityController",
        rows: [
            { method: "GET", path: "/api/v1/amenities", auth: "Public", screen: "/amenities, owner forms, /admin", contract: "Mapped" },
            { method: "GET", path: "/api/v1/amenities/{id}", auth: "Public", screen: "catalogueService.amenity", contract: "Mapped" },
            { method: "POST", path: "/api/v1/amenities", auth: "ADMIN + CSRF", screen: "/admin/amenities", contract: "Body unverified" },
            { method: "PUT", path: "/api/v1/amenities/{id}", auth: "ADMIN + CSRF", screen: "adminService.updateAmenity", contract: "Body unverified" },
            { method: "DELETE", path: "/api/v1/amenities/{id}", auth: "ADMIN + CSRF", screen: "/admin/amenities", contract: "Mapped" },
        ],
    },
    {
        controller: "BookingController",
        rows: [
            { method: "POST", path: "/api/v1/bookings", auth: "Session + CSRF", screen: "Booking wizard — CreateBookingRequest { propertyId, roomId?, bookingScope, checkIn, checkOut, guestsCount, specialRequests? }", contract: "Mapped" },
            { method: "GET", path: "/api/v1/bookings", auth: "Session", screen: "/account, /account/bookings", contract: "Mapped" },
            { method: "GET", path: "/api/v1/bookings/{bookingId}", auth: "Session", screen: "/account/bookings/[id], checkout, results", contract: "Mapped" },
            { method: "POST", path: "/api/v1/bookings/{bookingId}/cancel", auth: "Session + CSRF", screen: "Cancel reservation", contract: "Mapped" },
        ],
    },
    {
        controller: "PaymentController",
        rows: [
            { method: "POST", path: "/api/v1/bookings/{bookingId}/payments", auth: "Session + CSRF", screen: "/payments/checkout/[id] (+ Idempotency-Key header)", contract: "Body unverified" },
            { method: "GET", path: "/api/v1/bookings/{bookingId}/payments", auth: "Session", screen: "Checkout, booking detail, /account/payments", contract: "Mapped" },
            { method: "GET", path: "/api/v1/payments/{paymentId}", auth: "Session", screen: "Polling, /booking/success|pending|failed", contract: "Mapped" },
            { method: "POST", path: "/api/v1/payments/{paymentId}/reconcile", auth: "Session + CSRF", screen: "/payments/return, “Check now”", contract: "Mapped" },
            { method: "POST", path: "/api/v1/payments/paystack/webhook", auth: "Provider signature", screen: "Not called by the frontend", contract: "Server-to-server" },
            { method: "POST", path: "/api/v1/payments/mpesa/callback", auth: "Provider", screen: "Not called by the frontend", contract: "Server-to-server" },
        ],
    },
    {
        controller: "OwnerPropertyController · OwnerPropertyAmenityController",
        rows: [
            { method: "POST", path: "/api/v1/owner/properties", auth: "OWNER + CSRF", screen: "/owner/properties/new — CreatePropertyRequest", contract: "Mapped" },
            { method: "GET", path: "/api/v1/owner/properties", auth: "OWNER", screen: "/owner, /owner/properties", contract: "Mapped" },
            { method: "GET", path: "/api/v1/owner/properties/{id}", auth: "OWNER (ownership)", screen: "/owner/properties/[id], edit, rooms", contract: "Mapped" },
            { method: "PUT", path: "/api/v1/owner/properties/{propertyId}", auth: "OWNER + CSRF", screen: "Edit property (sends CreatePropertyRequest fields; update DTO unverified)", contract: "Body unverified" },
            { method: "POST", path: "/api/v1/owner/properties/{propertyId}/publish", auth: "OWNER + CSRF", screen: "Publish listing", contract: "Mapped" },
            { method: "POST · GET", path: "/api/v1/owner/properties/{propertyId}/images", auth: "OWNER + CSRF for upload; OWNER for list", screen: "Property photo manager — multipart file upload", contract: "Added in patch" },
            { method: "PATCH · DELETE", path: "/api/v1/owner/properties/{propertyId}/images/{imageId}", auth: "OWNER + CSRF", screen: "Set cover, reorder, remove property photographs", contract: "Added in patch" },
            { method: "GET", path: "/api/v1/owner/properties/{propertyId}/amenities", auth: "OWNER", screen: "Edit property", contract: "Mapped" },
            { method: "PUT", path: "/api/v1/owner/properties/{propertyId}/amenities/{amenityId}", auth: "OWNER + CSRF", screen: "Amenity picker", contract: "Mapped" },
            { method: "DELETE", path: "/api/v1/owner/properties/{propertyId}/amenities/{amenityId}", auth: "OWNER + CSRF", screen: "Amenity picker", contract: "Mapped" },
            { method: "GET", path: "/api/v1/owner/bookings?status&from&to", auth: "OWNER", screen: "/owner/bookings (filters, pagination), /owner overview", contract: "Live verified" },
            { method: "GET", path: "/api/v1/owner/bookings/{bookingId}", auth: "OWNER (ownership)", screen: "/owner/bookings/[id]", contract: "Mapped" },
            { method: "GET", path: "/api/v1/owner/stats", auth: "OWNER", screen: "/owner overview, status counts on /owner/bookings", contract: "Mapped" },
        ],
    },
    {
        controller: "OwnerRoomController · OwnerRoomAmenityController",
        rows: [
            { method: "POST", path: "/api/v1/owner/properties/{propertyId}/rooms", auth: "OWNER + CSRF", screen: "Room manager — CreateRoomRequest", contract: "Mapped" },
            { method: "GET", path: "/api/v1/owner/properties/{propertyId}/rooms", auth: "OWNER", screen: "Room manager, property detail", contract: "Mapped" },
            { method: "GET", path: "/api/v1/owner/properties/{propertyId}/rooms/{roomId}", auth: "OWNER", screen: "Not used yet", contract: "Mapped" },
            { method: "POST · GET", path: "/api/v1/owner/properties/{propertyId}/rooms/{roomId}/images", auth: "OWNER + CSRF for upload; OWNER for list", screen: "Room-specific photo manager", contract: "Added in patch" },
            { method: "PATCH · DELETE", path: "/api/v1/owner/properties/{propertyId}/rooms/{roomId}/images/{imageId}", auth: "OWNER + CSRF", screen: "Set primary, reorder, remove room photographs", contract: "Added in patch" },
            { method: "PUT", path: "/api/v1/owner/properties/{propertyId}/rooms/{roomId}", auth: "OWNER + CSRF", screen: "Edit room (sends CreateRoomRequest fields; update DTO unverified)", contract: "Body unverified" },
            { method: "PATCH", path: "/api/v1/owner/properties/{propertyId}/rooms/{roomId}/status", auth: "OWNER + CSRF", screen: "Deactivate / reactivate room ({ status })", contract: "Body unverified" },
            { method: "PUT · DELETE", path: "…/rooms/{roomId}/amenities/{amenityId}", auth: "OWNER + CSRF", screen: "Room amenity picker (multi-line @RequestMapping)", contract: "Path prefix assumed" },
        ],
    },
    {
        controller: "AdminDashboardController · AdminUserController",
        rows: [
            { method: "GET", path: "/api/v1/admin/stats", auth: "ADMIN", screen: "/admin (users, statuses, revenue by currency)", contract: "Mapped" },
            { method: "GET", path: "/api/v1/admin/users?page&size&search", auth: "ADMIN", screen: "/admin/users (search + pagination)", contract: "Mapped" },
            { method: "GET", path: "/api/v1/admin/users/{userId}", auth: "ADMIN", screen: "/admin/users/[userId]", contract: "Mapped" },
            { method: "PATCH", path: "/api/v1/admin/users/{userId}/roles", auth: "SUPER_ADMIN + CSRF", screen: "Role editor — UpdateUserRolesRequest { addRoles, removeRoles }", contract: "Mapped" },
            { method: "PATCH", path: "/api/v1/admin/users/{userId}/status", auth: "ADMIN + CSRF", screen: "Activate / deactivate ({ active, status })", contract: "Body unverified" },
        ],
    },
    {
        controller: "AdminPropertyController · AdminPaymentController · AdminNotificationController",
        rows: [
            { method: "GET", path: "/api/v1/admin/properties?page&size", auth: "ADMIN", screen: "/admin/properties", contract: "Mapped" },
            { method: "POST", path: "/api/v1/admin/properties/{id}/status", auth: "ADMIN + CSRF", screen: "Publish · Unpublish (→ DRAFT) · Suspend · Archive", contract: "Mapped" },
            { method: "GET", path: "/api/v1/admin/payments?page&size", auth: "ADMIN", screen: "/admin/payments (read-only)", contract: "Mapped" },
            { method: "GET", path: "/api/v1/admin/notifications?page&size", auth: "ADMIN", screen: "/admin/notifications — delivery history", contract: "Mapped" },
            { method: "POST", path: "/api/v1/admin/notifications", auth: "ADMIN + CSRF", screen: "Announcement form ({ title, message, audience, channel })", contract: "Mapped" },
        ],
    },
    {
        controller: "NotificationController",
        rows: [
            { method: "GET", path: "/api/v1/notifications?page&size", auth: "Session", screen: "/account, /account/notifications (newest first)", contract: "Live verified" },
            { method: "POST", path: "/api/v1/notifications/{id}/read", auth: "Session + CSRF", screen: "Mark read (idempotent)", contract: "Mapped" },
        ],
    },
    {
        controller: "Assistant (conversations) · Admin knowledge base",
        rows: [
            { method: "POST", path: "/api/v1/assistant/conversations", auth: "Session + CSRF", screen: "Created on the first message ({ title })", contract: "Mapped" },
            { method: "GET", path: "/api/v1/assistant/conversations", auth: "Session", screen: "Chat history (widget, /assistant)", contract: "Mapped" },
            { method: "GET", path: "/api/v1/assistant/conversations/{conversationId}", auth: "Session", screen: "Open a conversation", contract: "Mapped" },
            { method: "POST", path: "/api/v1/assistant/conversations/{conversationId}/messages", auth: "Session + CSRF", screen: "Send ({ message }) → AI reply (90s proxy timeout)", contract: "Mapped" },
            { method: "DELETE", path: "/api/v1/assistant/conversations/{conversationId}", auth: "Session + CSRF", screen: "Delete conversation", contract: "Mapped" },
            { method: "GET", path: "/api/v1/admin/assistant/knowledge?page&size", auth: "ADMIN", screen: "/admin/assistant", contract: "Mapped" },
            { method: "POST", path: "/api/v1/admin/assistant/knowledge", auth: "ADMIN + CSRF", screen: "Add entry ({ title, content, category? })", contract: "Body unverified" },
            { method: "DELETE", path: "/api/v1/admin/assistant/knowledge/{id}", auth: "ADMIN + CSRF", screen: "Delete entry", contract: "Mapped" },
        ],
    },
];

const notProvided = [
    ["Delete a room (rooms are deactivated via the status endpoint)", "Owner room screens"],
    ["Owner unpublish (unpublishing is the admin status endpoint → DRAFT)", "Owners see “contact an administrator”"],
    ["Owner payouts and server-submitted contact messages", "Not offered by the current backend/UI workflow"],
];

const tone = (contract: Contract) =>
    contract === "Live verified" ? "success" : contract === "Server-to-server" ? "neutral" : "warning";

export default function ApiInventoryPage() {
    const total = groups.reduce((sum, group) => sum + group.rows.length, 0);
    return (
        <div className="min-w-0 space-y-2">
            <div className="max-w-3xl min-w-0">
                <p className="eyebrow">Engineering reference</p>
                <h1 className="mt-3 break-words text-2xl sm:text-4xl">API integration inventory</h1>
                <p className="mt-4 text-sm leading-relaxed text-charcoal/65">
                    {total} endpoint entries mapped from the available Spring Boot source and integration patches.
                    Only the API connects to Supabase; the website calls these paths through its same-origin proxy.
                    “Mapped” confirms a controller mapping, not a successful live request. “Live verified” is reserved
                    for successful responses evidenced in the project test history.
                </p>
            </div>
            <div className="mt-6">
                <Alert tone="warning" title="Live verification is separate from controller mapping">
                    “Live verified” is limited to successful responses evidenced in the conversation history:
                    GET /api/v1/owner/bookings and GET /api/v1/notifications. “Mapped” means a route exists in the
                    available backend source snapshot. “Not in available snapshot” means the frontend references
                    a route that was not found in the supplied backend snapshot; it is not proof the live server
                    lacks it. Bodies marked “Body unverified” and paths marked “Path prefix assumed” still need review.
                </Alert>
            </div>

            {groups.map((group) => (
                <section key={group.controller} className="mt-8">
                    <h2 className="text-xl">{group.controller}</h2>
                    <div className="mt-3 max-w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-2xl border border-sand bg-white [scrollbar-width:thin]">
                        <table className="w-full min-w-[52rem] text-left text-sm">
                            <thead className="bg-ivory text-[0.62rem] uppercase tracking-[0.14em] text-charcoal/50">
                            <tr>
                                <th scope="col" className="px-3 py-3">Method</th>
                                <th scope="col" className="px-3 py-3">Path</th>
                                <th scope="col" className="px-3 py-3">Auth</th>
                                <th scope="col" className="px-3 py-3">Used by</th>
                                <th scope="col" className="px-3 py-3">Evidence status</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-sand/70">
                            {group.rows.map((row) => (
                                <tr key={`${row.method} ${row.path}`} className="align-top">
                                    <td className="px-3 py-2.5 font-mono text-[0.7rem] text-antique">{row.method}</td>
                                    <td className="max-w-[22rem] break-all px-3 py-2.5 font-mono text-[0.7rem] text-forest">{row.path}</td>
                                    <td className="px-3 py-2.5 text-[0.7rem] text-charcoal/60">{row.auth}</td>
                                    <td className="px-3 py-2.5 text-[0.7rem] text-charcoal/60">{row.screen}</td>
                                    <td className="px-3 py-2.5"><Badge tone={tone(row.contract)}>{row.contract}</Badge></td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            ))}

            <section className="mt-10">
                <h2 className="text-xl">Not provided by the backend yet</h2>
                <p className="mt-1 text-sm text-charcoal/60">
                    These screens show a clearly marked “Coming soon” state and make no requests.
                </p>
                <ul className="mt-3 space-y-2">
                    {notProvided.map(([feature, screens]) => (
                        <li key={feature} className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-dashed border-sand bg-white px-4 py-3 text-sm">
                            <span className="text-forest">{feature}</span>
                            <span className="text-xs text-charcoal/50">{screens}</span>
                        </li>
                    ))}
                </ul>
            </section>

            <div className="mt-8">
                <ButtonLink href="/" size="sm" variant="outline">Back to website</ButtonLink>
            </div>
        </div>
    );
}
