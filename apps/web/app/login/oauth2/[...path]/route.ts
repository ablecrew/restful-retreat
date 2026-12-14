import { proxyToBackendPath } from "@/lib/api/proxy";

type RouteContext = { params: Promise<{ path?: string[] }> };
async function handler(request: Request, context: RouteContext) {
    const { path } = await context.params;
    const suffix = (path ?? []).map(encodeURIComponent).join("/");
    return proxyToBackendPath(request, "/login/oauth2/" + suffix);
}
export const GET = handler;
export const POST = handler;
