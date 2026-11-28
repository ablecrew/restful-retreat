"use client";

import Image, { type ImageProps } from "next/image";
import { useCallback, useState } from "react";
import { isOptimizableImage } from "@/config/images";
import { cx } from "@/components/ui/primitives";

/**
 * Drop-in replacement for next/image that never breaks the page:
 *
 * - Unconfigured hosts render unoptimized instead of throwing
 *   next-image-unconfigured-host (allow-list lives in config/images.ts).
 * - A missing or broken image (404 in /public, dead listing URL) is replaced
 *   by a neutral brand placeholder instead of a broken-image icon.
 */
export default function AppImage({
                                     src,
                                     unoptimized,
                                     alt,
                                     className,
                                     fill,
                                     onError,
                                     ...rest
                                 }: ImageProps) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const key = typeof src === "string" ? src : null;
    const failed = key !== null && failedSrc === key;

    const markFailed = useCallback(() => setFailedSrc(key), [key]);

    // A failure can happen before hydration attaches onError; detect it on mount.
    const detectEarlyFailure = useCallback(
        (img: HTMLImageElement | null) => {
            if (img && img.complete && img.naturalWidth === 0 && img.currentSrc) {
                queueMicrotask(markFailed);
            }
        },
        [markFailed],
    );

    if (failed) {
        return (
            <span
                role="img"
                aria-label={alt || undefined}
                aria-hidden={alt ? undefined : true}
                data-image-fallback=""
                className={cx(
                    fill ? "absolute inset-0 h-full w-full" : "inline-block",
                    "bg-gradient-to-br from-champagne/70 via-sand/60 to-champagne/40",
                    className,
                )}
                style={fill ? undefined : { width: rest.width, height: rest.height }}
            />
        );
    }

    const optimizable = typeof src === "string" ? isOptimizableImage(src) : true;
    return (
        <Image
            {...rest}
            ref={detectEarlyFailure}
            src={src}
            alt={alt}
            fill={fill}
            className={className}
            unoptimized={unoptimized || !optimizable}
            onError={(event) => {
                markFailed();
                onError?.(event);
            }}
        />
    );
}
