
import "server-only";

import { cookies } from "next/headers";
import { connection } from "next/server";
import { ApiClientError } from "@/lib/api/client";
import { backendOrigin } from "@/lib/api/proxy";
import { parseApiError } from "@/lib/api/errors";
import { describeMissingIdPath, missingIdIn } from "@/lib/api/ids";

type ServerInit = {
    method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    body?: unknown;
};

/**
 * Server Component transport to the Spring Boot API.
 *
 * Forwards the visitor's cookies so the backend resolves identity and roles
 * itself — the frontend never decides who a user is or what they may see.
 *
 * Logs request timing in development without logging cookies, request bodies,
 * response contents, or personal data.
 */
export async function serverApi<T>(
    path: string,
    init: ServerInit = {},
): Promise<T> {
    const method = init.method ?? "GET";
    const missingId = missingIdIn(path);

    if (missingId) {
        if (process.env.NODE_ENV !== "production") {
            console.warn(
                `[api] refused to call ${describeMissingIdPath(path)}: missing ${missingId} id. ` +
                "A link or redirect was built from an object without an id — check the page that led here.",
            );
        }

        throw new ApiClientError({
            status: 400,
            code: "MISSING_ID",
            message: "This item could not be identified.",
        });
    }

    // Read request data first, then opt into per-request rendering.
    const store = await cookies();
    await connection();

    const endpoint = `${method} /api/v1${path.split("?")[0]}`;
    const requestStartedAt = Date.now();

    const origin = backendOrigin();

    if (!origin) {
        throw new ApiClientError({
            status: 503,
            code: "BACKEND_NOT_CONFIGURED",
            message: "The booking service is not connected (API_BASE_URL is not set).",
        }, endpoint);
    }

    const cookieHeader = store
        .getAll()
        .map((cookie) => `${cookie.name}=${cookie.value}`)
        .join("; ");

    const headers = new Headers({ accept: "application/json" });

    if (cookieHeader) {
        headers.set("cookie", cookieHeader);
    }

    const body = init.body === undefined
        ? undefined
        : JSON.stringify(init.body);

    if (body) {
        headers.set("content-type", "application/json");
    }

    let response: Response;
    let responseReceivedAt: number;

    try {
        response = await fetch(`${origin}/api/v1${path}`, {
            method,
            headers,
            body,
            cache: "no-store",
            signal: AbortSignal.timeout(15_000),
        });

        responseReceivedAt = Date.now();
    } catch (error) {
        const fetchDurationMs = Date.now() - requestStartedAt;

        if (error instanceof Error && error.name === "AbortError") {
            throw error;
        }

        const cause = describeNetworkError(error);

        if (process.env.NODE_ENV !== "production") {
            console.error(
                `[api] ${endpoint} failed after ${fetchDurationMs}ms: ${cause}`,
            );
        }

        throw new ApiClientError({
            status: 0,
            code: cause.startsWith("timeout")
                ? "BACKEND_TIMEOUT"
                : "BACKEND_UNAVAILABLE",
            message: "The booking service could not be reached.",
        }, endpoint);
    }

    const text = await response.text();
    const bodyReceivedAt = Date.now();

    let payload: unknown = null;

    if (text) {
        try {
            payload = JSON.parse(text);
        } catch {
            payload = null;
        }
    }

    const finishedAt = Date.now();

    if (process.env.NODE_ENV !== "production") {
        console.info(
            `[api] ${endpoint} | HTTP ${response.status} | ` +
            `headers: ${responseReceivedAt - requestStartedAt}ms | ` +
            `body: ${bodyReceivedAt - responseReceivedAt}ms | ` +
            `total: ${finishedAt - requestStartedAt}ms | ` +
            `bytes: ${new TextEncoder().encode(text).byteLength}`,
        );
    }

    if (!response.ok) {
        const error = parseApiError(response.status, payload);

        if (!(response.status === 401 && path === "/auth/me")) {
            console.warn(
                `[api] ${endpoint} → HTTP ${response.status} ${error.code}`,
            );
        }

        throw new ApiClientError(error, endpoint);
    }

    return payload as T;
}

/**
 * Readable cause for server logs.
 * Never includes request bodies or personal data.
 */
function describeNetworkError(error: unknown): string {
    if (error instanceof Error && error.name === "TimeoutError") {
        return "timeout after 15s";
    }

    const cause = (
        error as { cause?: { code?: string; message?: string } }
    )?.cause;

    if (cause?.code === "ECONNREFUSED") {
        return (
            `connection refused (${cause.message ?? "is Spring Boot running on API_BASE_URL?"}). ` +
            "If the address is ::1, set API_BASE_URL to http://127.0.0.1:8080"
        );
    }

    if (cause?.code) {
        return `${cause.code}${cause.message ? ` — ${cause.message}` : ""}`;
    }

    return error instanceof Error
        ? error.message
        : "network error";
}
