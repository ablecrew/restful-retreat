import { proxyToBackend } from "@/lib/api/proxy";

/**
 * Assistant replies are streamed through this same-origin gateway.
 * Match the backend's 120-second SSE limit while leaving a small timeout
 * margin in proxyToBackend.
 */

export const maxDuration = 120;

type RouteContext = { params: Promise<{ path?: string[] }> };

async function handler(request: Request, context: RouteContext) {
    const { path } = await context.params;
    return proxyToBackend(request, path ?? []);
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
