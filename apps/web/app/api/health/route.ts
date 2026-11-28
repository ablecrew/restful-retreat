import { backendOrigin } from "@/lib/api/proxy";

/** Liveness of the web tier only. The frontend has no database to check. */
export function GET() {
    return Response.json({
        ok: true,
        service: "restful-retreat-web",
        backendConfigured: Boolean(backendOrigin()),
    });
}
