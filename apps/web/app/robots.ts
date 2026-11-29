import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: "*",
            allow: "/",
            disallow: [
                "/api/",
                "/account/",
                "/owner/",
                "/admin/",
                "/assistant/",
                "/booking/",
                "/payments/",
                "/login",
                "/register",
                "/verify-email",
                "/forgot-password",
                "/reset-password",
                "/auth/",
            ],
        },
        sitemap: `${siteConfig.url}/sitemap.xml`,
        host: siteConfig.url,
    };
}
