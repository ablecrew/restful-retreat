/**
 * Owner-supplied logo files. Place them in apps/web/public/brand/:
 *
 *   public/brand/logo.svg   ← primary (crisp at every size)
 *   public/brand/logo.png   ← fallback if the SVG cannot be loaded
 *
 * The logo is rendered exactly as supplied — never recoloured or redrawn.
 */
export const brandLogo = {
    svg: "/brand/logo.svg",
    png: "/brand/logo.png",

    /**
     * Optional light/reversed version for dark surfaces (footer, sign-in panel),
     * e.g. "/brand/logo-light.svg". While null, the standard logo is shown on a
     * Warm Ivory backing so its original colours stay legible on Deep Forest.
     */
    svgOnDark: null as string | null,
    pngOnDark: null as string | null,

    alt: "Restful Retreat",

    /**
     * Set to true only if the logo file is a symbol without the brand name, so
     * the name is shown as text beside it. Leave false if the name is in the file.
     */
    showWordmark: false,
} as const;

export type LogoSurface = "light" | "dark";

/** Ordered sources to try for a surface: dark variant (if any) → SVG → PNG. */
export function logoSources(surface: LogoSurface): string[] {
    const preferred =
        surface === "dark" && brandLogo.svgOnDark
            ? [brandLogo.svgOnDark, brandLogo.pngOnDark ?? brandLogo.png]
            : surface === "dark" && brandLogo.pngOnDark
                ? [brandLogo.pngOnDark, brandLogo.svg, brandLogo.png]
                : [brandLogo.svg, brandLogo.png];
    return preferred.filter((src, index, all): src is string => Boolean(src) && all.indexOf(src) === index);
}

/** Whether the standard logo needs an ivory backing on this surface. */
export function needsBacking(surface: LogoSurface): boolean {
    return surface === "dark" && !brandLogo.svgOnDark && !brandLogo.pngOnDark;
}
