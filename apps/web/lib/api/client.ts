import { apiBaseUrl } from "@/config/site";
import { parseApiError } from "@/lib/api/errors";
import { describeMissingIdPath, missingIdIn } from "@/lib/api/ids";
import type { ApiErrorBody } from "@/types";

export class ApiClientError extends Error {
    status: number;
    code: string;
    fieldErrors: Record<string, string>;
    /** "GET /api/v1/admin/stats" — which backend call failed (server-side calls). */
    endpoint?: string;

    constructor(body: ApiErrorBody, endpoint?: string) {
        super(body.message);
        this.name = "ApiClientError";
        this.status = body.status;
        this.code = body.code;
        this.fieldErrors = body.fieldErrors ?? {};
        this.endpoint = endpoint;
    }
}

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

type RequestOptions = {
    method?: Method;
    body?: unknown;
    signal?: AbortSignal;
    /** Extra request headers (e.g. Idempotency-Key). */
    headers?: Record<string, string>;
};

/* -------------------------------------------------------------------------- */
/* CSRF (Spring Security CookieCsrfTokenRepository)                            */
/* -------------------------------------------------------------------------- */
/*
 * Backend contract (AuthController):
 *   GET /api/v1/auth/csrf  →  { token }  and Set-Cookie: XSRF-TOKEN=…
 *
 * Every POST/PUT/PATCH/DELETE must carry the XSRF-TOKEN cookie *and* the
 * X-XSRF-TOKEN header. Spring Security 6+ masks tokens by default
 * (XorCsrfTokenRequestAttributeHandler), so the header must be the value the
 * /csrf endpoint returns — not the raw cookie. If the backend is configured
 * with `.csrf(c -> c.spa())`, the raw cookie value is expected instead; the
 * client detects that once and remembers it.
 */

export const CSRF_COOKIE = "XSRF-TOKEN";
export const CSRF_HEADER = "X-XSRF-TOKEN";
const CSRF_PATH = "/auth/csrf";
const SAFE_METHODS = new Set<Method>(["GET"]);

let csrfToken: string | null = null;
let csrfMode: "endpoint" | "cookie" = "endpoint";
let csrfInflight: Promise<string | null> | null = null;

function readCookie(name: string): string | null {
    if (typeof document === "undefined") return null;
    const match = document.cookie
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${name}=`));
    return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

/** CsrfResponse may be { token }, { csrfToken }, Spring's { token, headerName } or a bare string. */
export function extractCsrfToken(body: unknown): string | null {
    if (typeof body === "string" && body.trim()) return body.trim();
    if (typeof body !== "object" || body === null) return null;
    const record = body as Record<string, unknown>;
    for (const key of ["token", "csrfToken", "value", "csrf"]) {
        const value = record[key];
        if (typeof value === "string" && value.trim()) return value.trim();
    }
    return null;
}

const credentialsMode = (): RequestCredentials =>
    apiBaseUrl.startsWith("/") ? "same-origin" : "include";

async function requestCsrfToken(): Promise<string | null> {
    try {
        const response = await fetch(`${apiBaseUrl}${CSRF_PATH}`, {
            method: "GET",
            headers: { Accept: "application/json" },
            credentials: credentialsMode(),
            cache: "no-store",
        });
        if (response.ok) {
            const text = await response.text();
            let body: unknown = text;
            try {
                body = text ? JSON.parse(text) : null;
            } catch {
                /* plain-text token */
            }
            const token = extractCsrfToken(body);
            if (token) return token;
        }
    } catch {
        /* fall through to the cookie */
    }
    return readCookie(CSRF_COOKIE);
}

/** Fetch (or reuse) the CSRF token. Concurrent callers share one request. */
export function getCsrfToken(forceRefresh = false): Promise<string | null> {
    if (!forceRefresh && csrfToken) return Promise.resolve(csrfToken);
    if (!csrfInflight) {
        csrfInflight = requestCsrfToken()
            .then((token) => {
                csrfToken = token;
                return token;
            })
            .finally(() => {
                csrfInflight = null;
            });
    }
    return csrfInflight;
}

/** Spring rotates the token on sign-in/sign-out; the next mutation fetches a fresh one. */
export function resetCsrfToken(): void {
    csrfToken = null;
}

function headerValue(token: string | null): string | null {
    return csrfMode === "cookie" ? readCookie(CSRF_COOKIE) ?? token : token;
}

/** Test helper. */
export function __resetCsrfStateForTests(): void {
    csrfToken = null;
    csrfMode = "endpoint";
    csrfInflight = null;
}

/* -------------------------------------------------------------------------- */
/* Request                                                                     */
/* -------------------------------------------------------------------------- */

async function send(
    url: string,
    method: Method,
    options: RequestOptions,
    csrf: string | null,
): Promise<Response> {
    const headers: Record<string, string> = { Accept: "application/json" };
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
    if (options.body !== undefined && !isFormData) headers["Content-Type"] = "application/json";
    Object.assign(headers, options.headers ?? {});
    if (csrf) headers[CSRF_HEADER] = csrf;
    try {
        return await fetch(url, {
            method,
            headers,
            body: options.body !== undefined ? (isFormData ? options.body as FormData : JSON.stringify(options.body)) : undefined,
            credentials: credentialsMode(),
            cache: "no-store",
            signal: options.signal,
        });
    } catch (error) {
        if (error instanceof Error && error.name === "AbortError") throw error;
        throw new ApiClientError({
            status: 0,
            code: "NETWORK_UNAVAILABLE",
            message: "We could not reach the booking service. Check your connection and try again.",
        });
    }
}

async function readPayload(response: Response): Promise<unknown> {
    const text = await response.text();
    if (!text) return null;
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const normalized = path.startsWith("/") ? path : `/${path}`;
    const missingId = missingIdIn(normalized);
    if (missingId) {
        if (process.env.NODE_ENV !== "production") {
            console.warn(
                `[api] refused to call ${describeMissingIdPath(normalized)}: missing ${missingId} id. ` +
                "A link or redirect was built from an object without an id — check the page that led here.",
            );
        }
        throw new ApiClientError({ status: 400, code: "MISSING_ID", message: "This item could not be identified." });
    }
    const url = `${apiBaseUrl}${normalized}`;
    const method = options.method ?? "GET";

    if (SAFE_METHODS.has(method)) {
        const response = await send(url, method, options, null);
        const payload = await readPayload(response);
        if (!response.ok) throw new ApiClientError(parseApiError(response.status, payload));
        return payload as T;
    }

    // State-changing request: attach the CSRF token. A 403 is retried at most
    // twice — once with a fresh token (it may have rotated), once with the raw
    // cookie (SPA-mode backends). Spring rejects CSRF failures before the
    // controller runs, so a retried request has never been processed.
    let token = await getCsrfToken();
    let response = await send(url, method, options, headerValue(token));

    if (response.status === 403 && !(await isExplainedRejection(response))) {
        token = await getCsrfToken(true);
        response = await send(url, method, options, headerValue(token));

        const cookie = readCookie(CSRF_COOKIE);
        if (
            response.status === 403 &&
            csrfMode === "endpoint" &&
            cookie &&
            cookie !== token &&
            !(await isExplainedRejection(response))
        ) {
            const retry = await send(url, method, options, cookie);
            if (retry.status !== 403) {
                csrfMode = "cookie";
                response = retry;
            }
        }
    }

    const payload = await readPayload(response);
    if (!response.ok) {
        const error = parseApiError(response.status, payload);
        throw new ApiClientError(
            response.status === 403 && error.code === "FORBIDDEN" && !hasExplicitMessage(payload)
                ? { ...error, code: "CSRF_OR_FORBIDDEN" }
                : error,
        );
    }

    // Spring rotates the CSRF token whenever the session changes (sign-in, sign-out,
    // password change — which revokes every session).
    if (/^\/auth\/(login|logout|password|reset-password)\b/.test(normalized)) {
        resetCsrfToken();
    }
    return payload as T;
}

/**
 * Like apiFetch, but for streaming responses (Server-Sent Events). It attaches
 * the CSRF token and applies the same 403 retry rules, then returns the raw
 * Response so the caller can read the body as it arrives. Non-2xx responses
 * throw an ApiClientError, exactly as apiFetch does.
 *
 * Pass `headers: { Accept: "text/event-stream" }` to override the default
 * JSON Accept header.
 */
export async function apiStreamFetch(path: string, options: RequestOptions = {}): Promise<Response> {
    const normalized = path.startsWith("/") ? path : `/${path}`;
    const url = `${apiBaseUrl}${normalized}`;
    const method = options.method ?? "POST";

    let token = await getCsrfToken();
    let response = await send(url, method, options, headerValue(token));

    // CSRF failures are rejected before the controller runs, so retrying
    // never processes the same message twice.
    if (response.status === 403 && !(await isExplainedRejection(response))) {
        token = await getCsrfToken(true);
        response = await send(url, method, options, headerValue(token));

        const cookie = readCookie(CSRF_COOKIE);
        if (
            response.status === 403 &&
            csrfMode === "endpoint" &&
            cookie &&
            cookie !== token &&
            !(await isExplainedRejection(response))
        ) {
            const retry = await send(url, method, options, cookie);
            if (retry.status !== 403) {
                csrfMode = "cookie";
                response = retry;
            }
        }
    }

    if (!response.ok) {
        const payload = await readPayload(response);
        throw new ApiClientError(parseApiError(response.status, payload));
    }

    return response;
}

/**
 * Spring Security's CSRF rejection goes through AccessDeniedHandlerImpl →
 * /error with no message (or just "Forbidden"). A 403 whose body explains
 * itself is a real authorization decision and is never retried.
 */
async function isExplainedRejection(response: Response): Promise<boolean> {
    try {
        const text = await response.clone().text();
        return hasExplicitMessage(text ? JSON.parse(text) : null);
    } catch {
        return false;
    }
}

function hasExplicitMessage(payload: unknown): boolean {
    if (typeof payload !== "object" || payload === null) return false;
    const record = payload as Record<string, unknown>;
    return ["message", "detail"].some((key) => {
        const value = record[key];
        return typeof value === "string" && value.trim().length > 0 && !/^(forbidden|access denied)\.?$/i.test(value.trim());
    });
}