import type { ApiErrorBody } from "@/types";

/**
 * Converts any Spring Boot error response into the UI's ApiErrorBody.
 *
 * Supported shapes:
 *  1. Spring Boot default /error JSON
 *       { timestamp, status, error, message?, path, errors?: [{ field, defaultMessage, code }] }
 *     (`errors` only appears with server.error.include-binding-errors=always)
 *  2. RFC 9457 ProblemDetail (spring.mvc.problemdetails.enabled=true or ResponseEntityExceptionHandler)
 *       { type, title, status, detail, instance, errors? | fieldErrors? | violations? | invalidParams? }
 *  3. Custom handlers: { code, message, fieldErrors: { field: msg } | [{ field, message }] }
 *
 * Field keys are kept exactly as the backend names them (e.g. firstName), so
 * forms whose inputs use the DTO field names show errors in the right place.
 */

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const GENERIC = new Set([
    "",
    "No message available",
    "Invalid request content.",
    "Validation failed",
    "Bad Request",
    "Unauthorized",
    "Forbidden",
    "Not Found",
    "Internal Server Error",
]);

const CODE_MESSAGES: Record<string, string> = {
    NotBlank: "This field is required.",
    NotNull: "This field is required.",
    NotEmpty: "This field is required.",
    Email: "Enter a valid email address.",
};

function friendlyFieldMessage(code: unknown, message: unknown): string {
    if (typeof code === "string" && CODE_MESSAGES[code]) return CODE_MESSAGES[code];
    if (typeof message === "string" && message.trim()) {
        const text = message.trim();
        return text.charAt(0).toUpperCase() + text.slice(1) + (/[.!?]$/.test(text) ? "" : ".");
    }
    return "This value is not valid.";
}

function collectFieldErrors(body: Json): Record<string, string> {
    const result: Record<string, string> = {};
    const add = (field: unknown, code: unknown, message: unknown) => {
        if (typeof field !== "string" || !field) return;
        if (!result[field]) result[field] = friendlyFieldMessage(code, message);
    };

    for (const key of ["errors", "fieldErrors", "violations", "invalidParams", "validationErrors"]) {
        const value = body[key];
        if (Array.isArray(value)) {
            for (const item of value) {
                if (!isObject(item)) continue;
                add(
                    item.field ?? item.name ?? item.propertyPath ?? item.property,
                    item.code,
                    item.defaultMessage ?? item.message ?? item.reason ?? item.detail,
                );
            }
        } else if (isObject(value)) {
            for (const [field, message] of Object.entries(value)) {
                add(field, undefined, Array.isArray(message) ? message[0] : message);
            }
        }
    }
    return result;
}

export function defaultMessage(status: number, hasFieldErrors = false): string {
    if (hasFieldErrors) return "Please check the highlighted details and try again.";
    if (status === 400 || status === 422) return "The request wasn't accepted. Please check the details and try again.";
    switch (status) {
        case 0:
            return "We could not reach the booking service. Check your connection and try again.";
        case 401:
            return "Your session has expired. Sign in to continue.";
        case 403:
            return "You do not have permission to do that.";
        case 404:
            return "We could not find what you were looking for.";
        case 405:
            return "This action is not available yet.";
        case 409:
            return "That conflicts with existing information.";
        case 429:
            return "Too many attempts. Please wait a moment and try again.";
        case 502:
        case 503:
        case 504:
            return "The booking service is temporarily unavailable. Please try again shortly.";
        default:
            return status >= 500
                ? "Something went wrong on our side. Please try again."
                : "The request could not be completed.";
    }
}

function defaultCode(status: number): string {
    switch (status) {
        case 400:
        case 422:
            return "VALIDATION_ERROR";
        case 401:
            return "UNAUTHENTICATED";
        case 403:
            return "FORBIDDEN";
        case 404:
            return "NOT_FOUND";
        case 405:
            return "METHOD_NOT_ALLOWED";
        case 409:
            return "CONFLICT";
        default:
            return status >= 500 ? "SERVER_ERROR" : "REQUEST_FAILED";
    }
}

export function parseApiError(status: number, payload: unknown): ApiErrorBody {
    const body = isObject(payload) ? payload : {};
    const fieldErrors = collectFieldErrors(body);
    const hasFieldErrors = Object.keys(fieldErrors).length > 0;

    const candidates = [body.message, body.detail, body.title, body.error];
    const explicit = candidates.find(
        (value): value is string => typeof value === "string" && !GENERIC.has(value.trim()),
    );

    const code =
        typeof body.code === "string" && body.code
            ? body.code
            : defaultCode(status);

    return {
        status,
        code,
        message: explicit?.trim() || defaultMessage(status, hasFieldErrors),
        ...(hasFieldErrors ? { fieldErrors } : {}),
    };
}

/**
 * True when the backend has no handler for the route: a 404/405/501 whose body
 * carries no explanatory message (Spring's bare /error response). A 404 with a
 * message (e.g. "Property not found") is a real "resource not found".
 */
export function isEndpointMissing(error: { status: number; message: string }): boolean {
    if (error.status === 405 || error.status === 501) return true;
    return error.status === 404 && error.message === defaultMessage(404);
}
