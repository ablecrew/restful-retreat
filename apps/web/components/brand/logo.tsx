"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { brandLogo, logoSources, needsBacking, type LogoSurface } from "@/config/brand";
import { cx } from "@/components/ui/primitives";

const heights = {
    sm: "h-8",
    md: "h-10 sm:h-11",
    lg: "h-14",
} as const;

type LogoProps = {
    /** Background the logo sits on. */
    surface?: LogoSurface;
    size?: keyof typeof heights;
    /** Link target; pass null to render without a link. */
    href?: string | null;
    className?: string;
    priority?: boolean;
};

/**
 * The owner's logo, rendered from /public/brand. Tries the SVG first, then
 * the PNG. If neither file is present it shows the brand name as plain text,
 * so a missing asset never produces a broken image.
 */
export function Logo({
                         surface = "light",
                         size = "md",
                         href = "/",
                         className,
                         priority = false,
                     }: LogoProps) {
    const sources = logoSources(surface);
    const [index, setIndex] = useState(0);
    const exhausted = index >= sources.length;

    const tryNext = useCallback(() => {
        setIndex((current) => current + 1);
    }, []);

    // An image can fail before React hydrates and attaches onError; detect that on mount.
    const detectEarlyFailure = useCallback(
        (img: HTMLImageElement | null) => {
            if (img && img.complete && img.naturalWidth === 0 && img.naturalHeight === 0) {
                queueMicrotask(tryNext);
            }
        },
        [tryNext],
    );

    useEffect(() => {
        if (exhausted && process.env.NODE_ENV !== "production") {
            console.warn(
                `[brand] Logo not found at ${sources.join(" or ")}. Add your files to public/brand/.`,
            );
        }
    }, [exhausted, sources]);

    const textTone = surface === "dark" ? "text-champagne" : "text-forest";
    const showText = brandLogo.showWordmark || exhausted;

    const content = (
        <span className={cx("inline-flex items-center gap-3", className)}>
      {!exhausted ? (
          <span
              className={cx(
                  "inline-flex shrink-0 items-center",
                  needsBacking(surface) && "rounded-xl bg-ivory px-3 py-1.5 shadow-soft",
              )}
          >
          {/* Plain <img>: the owner's SVG is served untouched and its intrinsic size is unknown. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                  key={sources[index]}
                  ref={detectEarlyFailure}
                  src={sources[index]}
                  alt={showText ? "" : brandLogo.alt}
                  onError={tryNext}
                  loading={priority ? "eager" : "lazy"}
                  fetchPriority={priority ? "high" : "auto"}
                  decoding="async"
                  className={cx(heights[size], "w-auto max-w-[14rem] object-contain")}
              />
        </span>
      ) : null}
            {showText ? (
                <span className={cx("font-serif text-[1.3rem] leading-none tracking-tight sm:text-[1.45rem]", textTone)}>
          {brandLogo.alt}
        </span>
            ) : null}
    </span>
    );

    if (href === null) return content;

    return (
        <Link
            href={href}
            aria-label={`${brandLogo.alt} — home`}
            className="inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4"
        >
            {content}
        </Link>
    );
}
