#!/usr/bin/env node
/**
 * Checks that apps/web contains the current version of every Restful Retreat
 * frontend file. Run from apps/web after copying:
 *
 *   node scripts/verify-migration.mjs
 *
 * Exits 1 if anything is missing, outdated or left over from earlier versions.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => {
    try {
        return readFileSync(path.join(root, file), "utf8");
    } catch {
        return null;
    }
};

const problems = [];
const warnings = [];
let checked = 0;

/* ---------------------------------------------------------------- required */
const required = `
app/layout.tsx app/page.tsx app/error.tsx app/not-found.tsx app/globals.css
app/api/health/route.ts app/api/v1/[...path]/route.ts
app/(auth)/layout.tsx app/(auth)/login/page.tsx app/(auth)/register/page.tsx
app/(auth)/forgot-password/page.tsx app/(auth)/reset-password/page.tsx app/(auth)/verify-email/page.tsx
app/(auth)/auth/success/page.tsx app/(auth)/auth/error/page.tsx
app/(public)/layout.tsx app/(public)/about/page.tsx app/(public)/amenities/page.tsx
app/(public)/apartments/page.tsx app/(public)/apartments/[id]/page.tsx app/(public)/api-inventory/page.tsx app/(public)/assistant/page.tsx
app/(public)/booking/[propertyId]/page.tsx app/(public)/booking/success/page.tsx
app/(public)/booking/pending/page.tsx app/(public)/booking/failed/page.tsx app/(public)/contact/page.tsx
app/(public)/legal/layout.tsx app/(public)/legal/[slug]/page.tsx app/(public)/location/page.tsx
app/(public)/payments/checkout/[bookingId]/page.tsx app/(public)/payments/return/page.tsx
app/(dashboard)/account/layout.tsx app/(dashboard)/account/page.tsx app/(dashboard)/account/bookings/page.tsx
app/(dashboard)/account/bookings/[id]/page.tsx app/(dashboard)/account/payments/page.tsx
app/(dashboard)/account/notifications/page.tsx app/(dashboard)/account/profile/page.tsx
app/(dashboard)/account/security/page.tsx
app/(dashboard)/owner/layout.tsx app/(dashboard)/owner/page.tsx app/(dashboard)/owner/bookings/page.tsx
app/(dashboard)/owner/bookings/[id]/page.tsx app/(dashboard)/owner/properties/page.tsx
app/(dashboard)/owner/properties/new/page.tsx app/(dashboard)/owner/properties/[id]/page.tsx
app/(dashboard)/owner/properties/[id]/edit/page.tsx app/(dashboard)/owner/properties/[id]/rooms/page.tsx
app/(dashboard)/admin/layout.tsx app/(dashboard)/admin/page.tsx app/(dashboard)/admin/users/page.tsx
app/(dashboard)/admin/properties/page.tsx app/(dashboard)/admin/amenities/page.tsx
app/(dashboard)/admin/notifications/page.tsx app/(dashboard)/admin/assistant/page.tsx app/(dashboard)/admin/payments/page.tsx app/(dashboard)/admin/users/[userId]/page.tsx
components/auth/auth-forms.tsx components/auth/recovery-forms.tsx components/auth/verify-email-panel.tsx
components/assistant/assistant-chat.tsx components/assistant/assistant-widget.tsx
components/dashboard/account/profile-form.tsx components/dashboard/account/password-form.tsx components/dashboard/account/notification-list.tsx components/dashboard/account/field-errors.ts
components/booking/booking-wizard.tsx components/booking/cancel-booking.tsx
components/brand/logo.tsx
components/dashboard/admin/admin-controls.tsx components/dashboard/admin/user-actions.tsx components/dashboard/admin/property-status-actions.tsx components/dashboard/admin/announcement-form.tsx components/dashboard/admin/status-breakdown.tsx components/dashboard/admin/knowledge-manager.tsx components/dashboard/owner/owner-forms.tsx components/dashboard/owner/owner-bookings.tsx
components/layout/backend-status.tsx components/layout/dashboard-gate.tsx components/layout/dashboard-nav.tsx components/layout/header-account.tsx
components/layout/shells.tsx components/layout/sign-out-button.tsx components/layout/site-footer.tsx
components/layout/site-header.tsx
components/payment/payment-panel.tsx components/payment/payment-result.tsx components/payment/payment-return.tsx
components/property/availability-checker.tsx components/property/property-card.tsx
components/property/property-gallery.tsx components/property/search-panel.tsx
components/ui/app-image.tsx components/ui/pagination.tsx components/ui/feature-pending.tsx components/ui/endpoint-unavailable.tsx components/ui/retry-button.tsx components/ui/primitives.tsx components/ui/skeletons.tsx components/ui/toast.tsx
config/brand.ts config/images.ts config/site.ts
hooks/use-today.ts
lib/api/client.ts lib/api/errors.ts lib/api/ids.ts lib/api/normalize.ts lib/api/proxy.ts lib/api/server.ts lib/api/services.ts
lib/auth/guards.ts lib/data.ts lib/format.ts lib/nav.ts lib/legal.ts lib/validation/schemas.ts
types/index.ts
next.config.ts
`.trim().split(/\s+/);

for (const file of required) {
    checked += 1;
    if (!existsSync(path.join(root, file))) problems.push(`missing      ${file}`);
}

/* ------------------------------------------- current-version fingerprints */
// Each entry: a string only the latest version contains (fixes from this project's history).
const fingerprints = [
    ["lib/api/client.ts", "getCsrfToken", "CSRF token fetch (login 403 fix)"],
    ["lib/api/services.ts", '"/auth/email/verify"', "real verify-email endpoint"],
    ["lib/api/services.ts", "/reconcile", "real payment endpoints (POST /bookings/{id}/payments, /payments/{id}/reconcile)"],
    ["lib/api/services.ts", "syncAmenities", "per-amenity assignment endpoints"],
    ["lib/api/services.ts", "addRoles: change.addRoles", "roles sent as UpdateUserRolesRequest { addRoles, removeRoles }"],
    ["lib/validation/schemas.ts", "wholePropertyPricePerNight", "property form matches CreatePropertyRequest"],
    ["components/dashboard/owner/owner-forms.tsx", "toPropertyRequest(", "property form sends CreatePropertyRequest"],
    ["lib/api/normalize.ts", "toTimeOfDay", "property responses read city/country/maxGuests/times"],
    ["lib/validation/schemas.ts", "toRoomRequest", "room form matches CreateRoomRequest"],
    ["lib/api/client.ts", "missingIdIn(", "requests with a missing id are refused (no /undefined/ calls)"],
    ["lib/data.ts", "ownerBookings: async (query: OwnerBookingQuery", "owner reservations (GET /owner/bookings?status&from&to)"],
    ["lib/api/services.ts", "&guests=${guests}&bookingScope=${scope}", "availability sends guests + bookingScope (required by the backend)"],
    ["lib/validation/schemas.ts", "export function toBookingRequest", "booking body matches CreateBookingRequest"],
    ["lib/api/services.ts", '"/auth/forgot-password"', "forgot password (POST /auth/forgot-password)"],
    ["lib/api/services.ts", '"/auth/reset-password"', "reset password (POST /auth/reset-password)"],
    ["lib/api/services.ts", '"/auth/email/resend"', "resend verification email"],
    ["app/(auth)/reset-password/page.tsx", "ResetPasswordForm", "reset-password page uses the real endpoint"],
    ["app/(auth)/forgot-password/page.tsx", "ForgotPasswordForm", "forgot-password page uses the real endpoint"],
    ["components/booking/booking-wizard.tsx", "toBookingRequest(parsed.data)", "wizard sends bookingScope + guestsCount"],
    ["lib/api/normalize.ts", "export function buildAvailability", "availability list response (ROOM / WHOLE_PROPERTY)"],
    ["components/property/availability-checker.tsx", "availability-guests", "guest count on the availability checker"],
    ["lib/data.ts", "normalizeOwnerStats(await serverApi", "owner statistics (GET /owner/stats)"],
    ["lib/data.ts", "async function listOrEmpty", "a 404 from a list endpoint shows an empty list (owner Properties tab fix)"],
    ["lib/data.ts", "isEndpointMissing(api)", "only bare 404s are treated as missing endpoints"],
    ["app/(dashboard)/owner/bookings/page.tsx", "OwnerBookingFilters", "owner reservations page with filters"],
    ["app/(dashboard)/owner/bookings/[id]/page.tsx", "serverData.ownerBooking(", "owner reservation detail (GET /owner/bookings/{id})"],
    ["app/(dashboard)/owner/page.tsx", "serverData.ownerStats()", "owner overview on GET /owner/stats"],
    ["lib/api/server.ts", "missingIdIn(", "server requests with a missing id are refused"],
    ["lib/data.ts", "idSegment(value)", "ids encoded through the guard"],
    ["lib/api/services.ts", "idSegment(value)", "ids encoded through the guard"],
    ["lib/api/normalize.ts", "firstId(p.id, p.propertyId", "property id read from id / propertyId / uuid"],
    ["components/dashboard/owner/owner-forms.tsx", "toRoomRequest(", "room form sends CreateRoomRequest (roomType, quantity)"],
    ["lib/api/normalize.ts", "r.quantity ?? r.totalUnits", "room responses read quantity/roomType"],
    ["lib/api/services.ts", "/admin/properties/${enc(id)}/status", "admin property status endpoint (unpublish = DRAFT)"],
    ["lib/data.ts", "normalizeAdminStats", "admin stats integration"],
    ["components/dashboard/owner/owner-forms.tsx", "setPropertyStatus(propertyId, \"DRAFT\")", "unpublish via admin status endpoint"],
    ["components/layout/shells.tsx", "DashboardNav", "highlighted active dashboard tab"],
    ["config/site.ts", "/admin/payments", "admin Payments tab"],
    ["config/site.ts", "/admin/assistant", "admin Assistant knowledge tab"],
    ["lib/api/services.ts", "notificationService", "in-app notifications (GET /notifications, POST …/read)"],
    ["lib/api/services.ts", '"/auth/password"', "change password"],
    ["lib/api/services.ts", "assistantService", "assistant conversations"],
    ["lib/api/proxy.ts", "ASSISTANT_TIMEOUT_MS", "longer proxy timeout for AI replies"],
    ["components/layout/shells.tsx", "AssistantWidget", "assistant launcher on public pages and dashboards"],
    ["app/(dashboard)/account/security/page.tsx", "PasswordForm", "password change form"],
    ["app/(dashboard)/account/profile/page.tsx", "ProfileForm", "profile edit form"],
    ["lib/data.ts", "bookingPayments", "payments read per booking (no list endpoint)"],
    ["app/(dashboard)/admin/users/page.tsx", "serverData.adminUsers", "admin users list integration"],
    ["lib/validation/schemas.ts", "toRegisterRequest", "RegisterRequest firstName/lastName (register 400 fix)"],
    ["lib/validation/schemas.ts", "PASSWORD_MIN = 12", "12–72 password rule"],
    ["lib/api/normalize.ts", "normalizeUser", "AuthMeResponse mapping + multi-role"],
    ["lib/api/errors.ts", "parseApiError", "Spring error parsing"],
    ["lib/data.ts", "export async function load<T>", "per-section loading (admin 404 crash fix)"],
    ["app/(dashboard)/admin/page.tsx", "serverData.adminStats", "admin overview on GET /admin/stats"],
    ["app/(dashboard)/account/page.tsx", "bookingsResult", "account overview never shows fake empty lists"],
    ["lib/format.ts", "parseDateValue", "safe date parsing (RangeError: Invalid time value fix)"],
    ["lib/api/normalize.ts", "normalizeBooking", "booking/payment/notification date normalisation"],
    ["app/(public)/apartments/page.tsx", "sanitizeIsoDate", "URL date sanitising"],
    ["lib/api/proxy.ts", "www-authenticate", "Basic-auth popup protection"],
    ["lib/api/server.ts", "await connection()", "Next 16.4 Date.now prerender fix"],
    ["lib/data.ts", "toPage(", "Spring Page normalisation (items.map crash fix)"],
    ["lib/data.ts", "unstable_rethrow", "prerender signals not swallowed"],
    ["app/(public)/apartments/page.tsx", "<Suspense", "instant-navigation boundary"],
    ["app/page.tsx", "toPage<PropertySummary>", "homepage crash guard"],
    ["components/layout/site-header.tsx", "ActiveMainNavLinks", "usePathname inside Suspense"],
    ["components/layout/site-footer.tsx", '"use cache"', "cached copyright year"],
    ["components/ui/app-image.tsx", "isOptimizableImage", "safe image hosts"],
    ["config/site.ts", '"/images/hero-living-room.jpg"', "local brand photography"],
    ["types/index.ts", "roles: Role[]", "multi-role users"],
    ["next.config.ts", "cacheComponents", "Cache Components"],
    ["next.config.ts", "partialPrefetching", "Next 16.3+ prefetching"],
    ["next.config.ts", "imageRemotePatterns", "image hosts from config/images.ts"],
];
for (const [file, needle, label] of fingerprints) {
    checked += 1;
    const text = read(file);
    if (text !== null && !text.includes(needle)) problems.push(`outdated     ${file}  (missing: ${label})`);
}

/* ------------------------------------------------- must not exist anymore */
const obsolete = [
    ["app/loading.tsx", "superseded by page-level Suspense"],
    ["app/(public)/loading.tsx", "superseded by page-level Suspense"],
    ["app/(auth)/loading.tsx", "superseded by page-level Suspense"],
    ["app/(dashboard)/account/loading.tsx", "superseded by page-level Suspense"],
    ["app/(dashboard)/owner/loading.tsx", "superseded by page-level Suspense"],
    ["app/(dashboard)/admin/loading.tsx", "superseded by page-level Suspense"],
    ["app/legal", "moved to app/(public)/legal"],
    ["app/account", "moved to app/(dashboard)/account"],
    ["app/owner", "moved to app/(dashboard)/owner"],
    ["app/admin", "moved to app/(dashboard)/admin"],
    ["app/(public)/page.tsx", "homepage lives at app/page.tsx (two pages for / would conflict)"],
    ["server", "sandbox-only reference backend"],
    ["drizzle.config.json", "frontend has no database"],
    ["lib/auth/session.ts", "sandbox-only session store"],
    ["lib/auth/password.ts", "sandbox-only password hashing"],
    ["docs/APPS_WEB_MIGRATION.md", "superseded by docs/FILES_TO_UPDATE.md"],
    ["docs/BACKEND_UNPUBLISH.md", "no separate unpublish endpoint — admin status endpoint is used"],
    ["components/dashboard/account/account-forms.tsx", "replaced by profile-form.tsx + password-form.tsx (it imports the removed accountService)"],
    ["components/dashboard/account/notification-actions.tsx", "replaced by notification-list.tsx (it imports the removed accountService)"],
];
for (const [file, reason] of obsolete) {
    checked += 1;
    if (existsSync(path.join(root, file))) problems.push(`delete       ${file}  (${reason})`);
}

/* -------------------- leftovers that still use removed modules or functions */
// Catches files from earlier versions (old pages/components) that would fail
// TypeScript with errors like TS2724 "has no exported member accountService".
const staleUsages = [
    [/\baccountService\b/, "accountService was removed → authService.updateProfile / authService.changePassword / notificationService"],
    [/@\/components\/dashboard\/account\/account-forms\b/, "account-forms was removed → profile-form.tsx (ProfileForm) / password-form.tsx (PasswordForm)"],
    [/@\/components\/dashboard\/account\/notification-actions\b/, "notification-actions was removed → notification-list.tsx (NotificationList)"],
    [/\b(RoleSelect|PropertyStatusControl|BroadcastForm)\b/, "old admin controls → user-actions.tsx / property-status-actions.tsx / announcement-form.tsx"],
    [/\bbookingInputSchema\b|\bBookingInput\b/, "bookingInputSchema was replaced by bookingFormSchema + toBookingRequest (CreateBookingRequest)"],
    [/\.wholePropertyAvailable\b/, "AvailabilityResult.wholePropertyAvailable was replaced by .wholeProperty?.available"],
    [/catalogueService\.availability\([^,)]+,\s*[a-zA-Z_.]+\s*,/, "catalogueService.availability now takes (id, { checkIn, checkOut, guests, includeWholeProperty })"],
    [/\bnotProvided\s*[<(]/, "notProvided() was removed (endpoints now exist)"],
    [/const enc = encodeURIComponent\b/, "ids must go through idSegment() (lib/api/ids.ts) so a missing id never reaches the backend"],
    [/\broomInputSchema\b|\bRoomInput\b/, "roomInputSchema was replaced by roomFormSchema + toRoomRequest (CreateRoomRequest)"],
    [/\bpropertyInputSchema\b|\bPropertyInput\b/, "propertyInputSchema was replaced by propertyFormSchema + toPropertyRequest (CreatePropertyRequest)"],
    [/\bpaymentService\.(verify|list)\b/, "payment verify/list were removed → paymentService.reconcile / get / forBooking"],
    [/\bownerService\.(unpublish|setStatus|deleteRoom|bookings|stats)\b/, "owner function removed (unpublish = adminService.setPropertyStatus(id, \"DRAFT\"); rooms use setRoomStatus)"],
    [/\badminService\.(setRole|setUserRoles|broadcast|stats|users|properties|bookings)\b/, "admin function renamed → updateUserRoles(id, roleChange(current, desired)) / sendAnnouncement, or serverData.admin* for reads"],
    [/\bserverData\.(payments|recentUsers)\(/, "serverData function removed → myPayments / bookingPayments / adminStats"],
];
function* sourceFiles(dir) {
    const full = path.join(root, dir);
    if (!existsSync(full)) return;
    for (const entry of readdirSync(full, { withFileTypes: true })) {
        if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
        const rel = path.join(dir, entry.name);
        if (entry.isDirectory()) yield* sourceFiles(rel);
        else if (/\.(ts|tsx)$/.test(entry.name)) yield rel;
    }
}
for (const dir of ["app", "components", "lib", "hooks", "config", "types"]) {
    for (const file of sourceFiles(dir)) {
        const text = read(file) ?? "";
        for (const [pattern, fix] of staleUsages) {
            if (pattern.test(text)) problems.push(`stale code   ${file}: ${fix}`);
        }
    }
}

/* ------------------------------ no calls to endpoints the backend lacks */
const knownMissing = [
    "/payments/initiate", "/verify`", '"/payments"', "/admin/bookings", "/unpublish",
    "/account/profile", "/account/password", "/owner/rooms/",
];
for (const file of ["lib/api/services.ts", "lib/data.ts"]) {
    const text = read(file) ?? "";
    for (const needle of knownMissing) {
        if (text.includes(needle)) problems.push(`stale call   ${file} references ${needle.replace(/[`"]/g, "")} (not in the backend)`);
    }
}

/* ---------------------------------------------- no hard-coded colours/deps */
const segmentConfig = /^export const (dynamic|revalidate|fetchCache|dynamicParams)\s*=/m;
for (const file of required.filter((f) => f.startsWith("app/") && /\.(t|j)sx?$/.test(f))) {
    const text = read(file);
    if (text && segmentConfig.test(text)) problems.push(`incompatible ${file}  (route segment config is not allowed with cacheComponents)`);
}
for (const file of required.filter((f) => f.endsWith(".tsx"))) {
    const text = read(file);
    if (text && /from "next\/image"/.test(text) && !file.endsWith("app-image.tsx")) {
        warnings.push(`${file} imports next/image directly — use @/components/ui/app-image`);
    }
    if (text && /(drizzle-orm|from "pg"|@supabase\/supabase-js)/.test(text)) {
        problems.push(`database     ${file}  (the frontend must only call the Spring Boot API)`);
    }
}

/* ------------------------------------------------------------ packages */
const pkg = JSON.parse(read("package.json") ?? "{}");
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
for (const name of ["next", "react", "react-dom", "zod", "lucide-react"]) {
    checked += 1;
    if (!deps[name]) problems.push(`install      ${name}`);
}
const nextVersion = (deps.next ?? "").replace(/[^0-9.]/g, "");
const [major, minor] = nextVersion.split(".").map(Number);
if (major && (major < 16 || (major === 16 && minor < 3))) {
    warnings.push(`next ${deps.next}: partialPrefetching needs 16.3+ — remove it from next.config.ts or upgrade`);
}
for (const name of ["drizzle-orm", "drizzle-kit", "pg"]) {
    if (deps[name]) warnings.push(`${name} is installed but the frontend has no database`);
}

/* ------------------------------------------------------------ Tailwind v4 */
const hasPostcss = ["postcss.config.mjs", "postcss.config.js", "postcss.config.cjs"].some((f) => existsSync(path.join(root, f)));
if (!hasPostcss) problems.push("tailwind     postcss.config.mjs missing — Tailwind classes will not be generated");
for (const name of ["tailwindcss", "@tailwindcss/postcss"]) {
    if (!deps[name]) problems.push(`install      ${name} (dev)`);
}
const css = read("app/globals.css") ?? "";
for (const token of ["--color-honey", "--color-forest", "--color-ivory", "--color-sand", "--color-champagne", "--color-antique", "--color-danger", "--color-success", "--color-warning", "--shadow-soft"]) {
    if (!css.includes(token)) problems.push(`globals.css  missing theme token ${token} (components use it)`);
}

/* ------------------------------------------------------------ assets / env */
for (const image of ["hero-living-room", "about-living-space", "location-kusa", "detail-kitchen", "arrival-garden"]) {
    if (!existsSync(path.join(root, "public/images", `${image}.jpg`))) {
        warnings.push(`public/images/${image}.jpg missing — run: node scripts/fetch-brand-images.mjs`);
        break;
    }
}
for (const logo of ["public/brand/logo.svg", "public/brand/logo.png"]) {
    if (!existsSync(path.join(root, logo))) warnings.push(`${logo} missing — the brand name is shown as text until it is added`);
}
const env = [read(".env.local"), read(".env"), read(".env.development")].filter(Boolean).join("\n");
if (!/^API_BASE_URL=\S+/m.test(env) && !process.env.API_BASE_URL) {
    warnings.push("API_BASE_URL is not set in .env.local / .env (e.g. API_BASE_URL=http://127.0.0.1:8080)");
}
const tsconfig = read("tsconfig.json") ?? "";
if (!/"@\/\*"\s*:\s*\[\s*"\.\/\*"\s*\]/.test(tsconfig)) {
    problems.push('tsconfig     paths must map "@/*" to ["./*"]');
}

/* ---------------------------------------------------------------- report */
console.log(`Checked ${checked} items in ${root}\n`);
if (problems.length) {
    console.log(`✖ ${problems.length} problem(s):`);
    for (const line of problems) console.log(`  ${line}`);
}
if (warnings.length) {
    console.log(`${problems.length ? "\n" : ""}⚠ ${warnings.length} warning(s):`);
    for (const line of warnings) console.log(`  ${line}`);
}
if (!problems.length) console.log(`${warnings.length ? "\n" : ""}✓ All frontend files are present and current.`);
process.exit(problems.length ? 1 : 0);
