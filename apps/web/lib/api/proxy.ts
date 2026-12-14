/**
 * Same-origin gateway to the Spring Boot API.
 *
 * The browser calls /api/v1/* on the Next.js origin; this module forwards the
 * request to `${API_BASE_URL}/api/v1/*`. Keeping the backend behind the
 * frontend origin means session cookies issued by Spring Boot stay
 * first-party on Vercel and no CORS credentials are needed.
 *
 * The frontend never connects to Supabase — Spring Boot owns that connection
 * and enforces authentication, ownership and roles before touching data.
 */

const HOP_BY_HOP = new Set([
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
    "host",
    "content-length",
]);

const REQUEST_TIMEOUT_MS = 20_000;
/** AI replies can take much longer than ordinary API calls. */
const ASSISTANT_TIMEOUT_MS = 90_000;

export function timeoutFor(path: string[], method: string): number {
    const joined = path.join("/");
    if (method === "POST" && /^assistant\/conversations\/[^/]+\/messages$/.test(joined)) return ASSISTANT_TIMEOUT_MS;
    if (method === "POST" && /^owner\/properties\/[^/]+\/(images|rooms\/[^/]+\/images)$/.test(joined)) return 90_000;
    return REQUEST_TIMEOUT_MS;
}

/**
 * Spring Boot origin from API_BASE_URL. Tolerates a trailing slash or an
 * accidental `/api/v1` suffix, since paths are always built as /api/v1/...
 */
export function backendOrigin(raw: string | undefined = process.env.API_BASE_URL): string | null {
    const value = raw?.trim();
    if (!value) return null;
    return value.replace(/\/+$/, "").replace(/\/api\/v1$/i, "").replace(/\/+$/, "");
}

export function backendNotConfigured(): Response {
    return Response.json(
        {
            status: 503,
            code: "BACKEND_NOT_CONFIGURED",
            message:
                "The booking service is not connected. Set API_BASE_URL to the Spring Boot API origin.",
        },
        { status: 503 },
    );
}

export function buildBackendUrl(origin: string, path: string[], search = ""): string {
    const encoded = path.map((segment) => encodeURIComponent(segment)).join("/");
    return `${origin}/api/v1/${encoded}${search}`;
}

/**
 * The website authenticates with cookies only. HTTP Basic is a backend
 * development tool: browser `Authorization` headers are never forwarded, and
 * `WWW-Authenticate` challenges are never returned to the browser (they make
 * it show a native login prompt and then silently attach the cached
 * credentials to every later request).
 */
const BLOCKED_REQUEST_HEADERS = new Set(["authorization", "proxy-authorization"]);
const BLOCKED_RESPONSE_HEADERS = new Set(["www-authenticate"]);

export function forwardRequestHeaders(source: Headers, requestUrl: URL): Headers {
    const headers = new Headers();
    source.forEach((value, key) => {
        const name = key.toLowerCase();
        if (HOP_BY_HOP.has(name) || name === "accept-encoding" || BLOCKED_REQUEST_HEADERS.has(name)) return;
        headers.set(key, value);
    });
    const forwardedFor = source.get("x-forwarded-for");
    if (forwardedFor) headers.set("x-forwarded-for", forwardedFor);
    headers.set("x-forwarded-host", requestUrl.host);
    headers.set("x-forwarded-proto", requestUrl.protocol.replace(":", ""));
    return headers;
}

/** Make backend cookies host-only on the frontend origin. */
export function stripCookieDomain(cookie: string): string {
    return cookie.replace(/;\s*Domain=[^;]*/gi, "");
}

export function forwardResponseHeaders(source: Headers): Headers {
    const headers = new Headers();
    source.forEach((value, key) => {
        const name = key.toLowerCase();
        if (
            HOP_BY_HOP.has(name) ||
            BLOCKED_RESPONSE_HEADERS.has(name) ||
            name === "content-encoding" ||
            name === "set-cookie"
        ) {
            return;
        }
        headers.set(key, value);
    });
    const cookies =
        typeof source.getSetCookie === "function"
            ? source.getSetCookie()
            : source.get("set-cookie")
                ? [source.get("set-cookie") as string]
                : [];
    for (const cookie of cookies) headers.append("set-cookie", stripCookieDomain(cookie));
    return headers;
}

export async function proxyToBackend(request: Request, path: string[]): Promise<Response> {
    return proxyToBackendPath(request, `/api/v1/${path.map(encodeURIComponent).join("/")}`);
}

/** Proxy OAuth2 authorization and callback paths through the frontend origin so SESSION cookies remain first-party. */
export async function proxyToBackendPath(request: Request, backendPath: string): Promise<Response> {
    const origin = backendOrigin();
    if (!origin) return backendNotConfigured();

    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const path = backendPath.startsWith("/api/v1/")
        ? backendPath.slice("/api/v1/".length).split("/")
        : [];
    const isAssistantStream = method === "POST"
        && /^assistant\/conversations\/[^/]+\/messages\/stream$/.test(path.join("/"));
    const controller = isAssistantStream ? new AbortController() : null;
    let assistantHeaderTimer: ReturnType<typeof setTimeout> | undefined;
    const init: RequestInit = {
        method,
        headers: forwardRequestHeaders(request.headers, url),
        redirect: "manual",
        cache: "no-store",
        signal: controller?.signal ?? AbortSignal.timeout(timeoutFor(path, method)),
    };
    if (method !== "GET" && method !== "HEAD") {
        init.body = await request.arrayBuffer();
    }

    if (controller) {
        assistantHeaderTimer = setTimeout(
            () => controller.abort(new DOMException("Assistant response headers timed out", "TimeoutError")),
            timeoutFor(path, method),
        );
        // If the browser disconnects while waiting for the backend, cancel upstream too.
        request.signal.addEventListener("abort", () => controller.abort(request.signal.reason), { once: true });
    }

    try {
        const upstream = await fetch(`${origin}${backendPath}${url.search}`, init);
        if (assistantHeaderTimer) clearTimeout(assistantHeaderTimer);
        const headers = forwardResponseHeaders(upstream.headers);
        const location = headers.get("location");
        if (location) {
            try {
                const target = new URL(location, origin);
                const backend = new URL(origin);
                if (target.origin === backend.origin) {
                    headers.set("location", `${url.origin}${target.pathname}${target.search}${target.hash}`);
                }
            } catch { /* retain provider redirect unchanged */ }
        }
        return new Response(upstream.body, {
            status: upstream.status,
            statusText: upstream.statusText,
            headers,
        });
    } catch (error) {
        if (assistantHeaderTimer) clearTimeout(assistantHeaderTimer);
        const timedOut = error instanceof Error
            && (error.name === "TimeoutError" || error.name === "AbortError")
            && !request.signal.aborted;
        return Response.json(
            {
                status: timedOut ? 504 : 502,
                code: timedOut ? "BACKEND_TIMEOUT" : "BACKEND_UNAVAILABLE",
                message: timedOut
                    ? "The booking service took too long to respond. Please try again."
                    : "The booking service could not be reached. Please try again shortly.",
            },
            { status: timedOut ? 504 : 502 },
        );
    }
}