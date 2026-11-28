import { backendOrigin } from "@/lib/api/proxy";

/** Shown only when API_BASE_URL is missing, so a misconfigured deploy is obvious. */
export function BackendStatusBanner() {
    if (backendOrigin()) return null;
    return (
        <div role="status" className="border-b border-warning-border bg-warning-soft px-4 py-2 text-center text-xs text-warning">
            <strong className="font-semibold">Booking service not connected.</strong> Set{" "}
            <code className="font-mono">API_BASE_URL</code> to the Spring Boot API origin. Listings,
            sign-in and bookings come only from that API.
        </div>
    );
}
