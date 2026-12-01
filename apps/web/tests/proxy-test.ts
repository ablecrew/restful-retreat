import { afterEach, describe, expect, it, vi } from "vitest";
import {
    buildBackendUrl,
    forwardResponseHeaders,
    proxyToBackend,
    stripCookieDomain,
    timeoutFor,
} from "@/lib/api/proxy";

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});


describe("API proxy timeouts", () => {
    it("uses the extended timeout for both assistant message endpoints", () => {
        expect(timeoutFor(["assistant", "conversations", "conversation-1", "messages"], "POST")).toBe(110_000);
        expect(timeoutFor(["assistant", "conversations", "conversation-1", "messages", "stream"], "POST")).toBe(110_000);
    });

    it("keeps the normal timeout for unrelated API requests", () => {
        expect(timeoutFor(["assistant", "conversations"], "POST")).toBe(20_000);
        expect(timeoutFor(["properties"], "GET")).toBe(20_000);
    });
});

describe("Spring Boot proxy", () => {
    it("returns 503 BACKEND_NOT_CONFIGURED when API_BASE_URL is missing", async () => {
        vi.stubEnv("API_BASE_URL", "");
        const response = await proxyToBackend(new Request("https://web.test/api/v1/properties"), ["properties"]);
        expect(response.status).toBe(503);
        expect((await response.json()).code).toBe("BACKEND_NOT_CONFIGURED");
    });

    it("builds encoded backend URLs and keeps the query string", () => {
        expect(buildBackendUrl("http://api:8080", ["properties", "a b"], "?page=2")).toBe(
            "http://api:8080/api/v1/properties/a%20b?page=2",
        );
    });

    it("forwards method, body and cookies to Spring Boot", async () => {
        vi.stubEnv("API_BASE_URL", "http://api.test:8080/");
        const fetchMock = vi.fn(async () => Response.json({ id: "b1" }, { status: 201 }));
        vi.stubGlobal("fetch", fetchMock);

        const response = await proxyToBackend(
            new Request("https://web.test/api/v1/bookings", {
                method: "POST",
                headers: { cookie: "JSESSIONID=abc", "content-type": "application/json", host: "web.test" },
                body: JSON.stringify({ propertyId: "p1" }),
            }),
            ["bookings"],
        );

        expect(response.status).toBe(201);
        const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
        expect(url).toBe("http://api.test:8080/api/v1/bookings");
        expect(init.method).toBe("POST");
        const headers = init.headers as Headers;
        expect(headers.get("cookie")).toBe("JSESSIONID=abc");
        expect(headers.get("host")).toBeNull();
        expect(headers.get("x-forwarded-host")).toBe("web.test");
        expect(new TextDecoder().decode(init.body as ArrayBuffer)).toContain("p1");
    });

    it("passes backend errors through unchanged", async () => {
        vi.stubEnv("API_BASE_URL", "http://api.test:8080");
        vi.stubGlobal("fetch", vi.fn(async () =>
            Response.json({ status: 403, code: "FORBIDDEN", message: "Not yours" }, { status: 403 }),
        ));
        const response = await proxyToBackend(new Request("https://web.test/api/v1/owner/properties"), ["owner", "properties"]);
        expect(response.status).toBe(403);
        expect((await response.json()).code).toBe("FORBIDDEN");
    });

    it("returns 502 when the backend is unreachable", async () => {
        vi.stubEnv("API_BASE_URL", "http://api.test:8080");
        vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
        const response = await proxyToBackend(new Request("https://web.test/api/v1/properties"), ["properties"]);
        expect(response.status).toBe(502);
        expect((await response.json()).code).toBe("BACKEND_UNAVAILABLE");
    });

    it("makes backend cookies first-party and drops hop-by-hop headers", () => {
        expect(stripCookieDomain("JSESSIONID=1; Path=/; Domain=api.railway.app; HttpOnly")).toBe(
            "JSESSIONID=1; Path=/; HttpOnly",
        );
        const upstream = new Headers({ "content-type": "application/json", connection: "keep-alive", "content-encoding": "gzip" });
        upstream.append("set-cookie", "A=1; Domain=api.test; HttpOnly");
        upstream.append("set-cookie", "XSRF-TOKEN=t; Path=/");
        const out = forwardResponseHeaders(upstream);
        expect(out.get("connection")).toBeNull();
        expect(out.get("content-encoding")).toBeNull();
        expect(out.getSetCookie()).toEqual(["A=1; HttpOnly", "XSRF-TOKEN=t; Path=/"]);
    });
});
