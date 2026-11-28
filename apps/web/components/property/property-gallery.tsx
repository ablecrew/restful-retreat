"use client";

import Image from "@/components/ui/app-image";
import { useState } from "react";

type GalleryImage = { id: string; url: string; alt: string | null };

export function PropertyGallery({
                                    images,
                                    fallbackAlt,
                                    hero,
                                }: {
    images: GalleryImage[];
    fallbackAlt: string;
    hero?: string | null;
}) {
    const gallery: GalleryImage[] =
        images.length > 0
            ? images
            : hero
                ? [{ id: "hero", url: hero, alt: fallbackAlt }]
                : [];
    const [active, setActive] = useState(0);
    if (!gallery.length) {
        return (
            <div className="flex aspect-[16/10] items-center justify-center rounded-2xl border border-sand bg-sand/40 text-sm text-charcoal/50">
                Photography for this stay is being prepared.
            </div>
        );
    }
    const current = gallery[Math.min(active, gallery.length - 1)];
    return (
        <div>
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-sand">
                <Image
                    src={current.url}
                    alt={current.alt ?? fallbackAlt}
                    fill
                    priority
                    sizes="(min-width: 1024px) 66vw, 100vw"
                    className="object-cover"
                />
            </div>
            {gallery.length > 1 ? (
                <div
                    className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5"
                    role="group"
                    aria-label="Property photographs"
                >
                    {gallery.map((image, index) => (
                        <button
                            key={image.id}
                            type="button"
                            onClick={() => setActive(index)}
                            aria-pressed={index === active}
                            aria-label={`Show photograph ${index + 1} of ${gallery.length}`}
                            className={`relative aspect-[4/3] overflow-hidden rounded-lg border-2 transition ${
                                index === active ? "border-antique" : "border-transparent opacity-80 hover:opacity-100"
                            }`}
                        >
                            <Image
                                src={image.url}
                                alt=""
                                fill
                                sizes="120px"
                                className="object-cover"
                            />
                        </button>
                    ))}
                </div>
            ) : null}
        </div>
    );
}
