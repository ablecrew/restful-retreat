import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

// Keep this list limited to public pages that should appear in Google Search.
// Add property detail URLs here once the published-property API is wired in.
const publicRoutes = [
    "/",
    "/apartments",
    "/amenities",
    "/location",
    "/about",
    "/contact",
    "/legal/general-booking-policies",
    "/legal/privacy-policy",
    "/legal/terms-and-conditions",
    "/legal/cancellation-policy",
    "/legal/cookie-policy",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
    return publicRoutes.map((route) => ({
        url: new URL(route, siteConfig.url).toString(),
    }));
}
