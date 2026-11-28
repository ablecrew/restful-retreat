"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Star, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import AppImage from "@/components/ui/app-image";
import { ownerService } from "@/lib/api/services";
import { ApiClientError } from "@/lib/api/client";
import { useToast } from "@/components/ui/toast";
import type { PropertyImage } from "@/types";

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPTED = new Set(["image/jpeg", "image/png", "image/webp"]);

type Props = {
    propertyId: string;
    roomId?: string;
    initialImages: PropertyImage[];
    title?: string;
};

export function ImageManager({ propertyId, roomId, initialImages, title = "Photographs" }: Props) {
    const [images, setImages] = useState(initialImages);
    const [files, setFiles] = useState<File[]>([]);
    const [previews, setPreviews] = useState<{ file: File; url: string }[]>([]);
    const [uploading, setUploading] = useState(false);
    const [busyImage, setBusyImage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const { showToast } = useToast();
    useEffect(() => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)), [previews]);

    const upload = async () => {
        if (!files.length || uploading) return;
        setUploading(true);
        setError(null);
        try {
            const uploadCount = files.length;
            for (const file of files) {
                const image = roomId
                    ? await ownerService.uploadRoomImage(propertyId, roomId, file)
                    : await ownerService.uploadPropertyImage(propertyId, file);
                setImages((current) => [...current, image].sort((a, b) => Number(b.primary) - Number(a.primary) || a.sortOrder - b.sortOrder));
                setFiles((current) => current.filter((item) => item !== file));
                setPreviews((current) => current.filter((item) => item.file !== file));
            }
            setFiles([]);
            setPreviews([]);
            if (inputRef.current) inputRef.current.value = "";
            showToast({ tone: "success", title: "Photographs uploaded", description: `${uploadCount} image(s) added.` });
        } catch (cause) {
            setError(cause instanceof ApiClientError ? cause.message : "One or more photographs could not be uploaded. Please try again.");
        } finally {
            setUploading(false);
        }
    };

    const setPrimary = async (image: PropertyImage) => {
        setBusyImage(image.id);
        try {
            const updated = roomId
                ? await ownerService.updateRoomImage(propertyId, roomId, image.id, { primary: true })
                : await ownerService.updatePropertyImage(propertyId, image.id, { primary: true });
            setImages((current) => current.map((item) => ({ ...item, primary: item.id === updated.id })));
            showToast({ tone: "success", title: "Cover photograph updated" });
        } catch (cause) {
            showToast({ tone: "error", title: "Could not update cover photograph", description: cause instanceof ApiClientError ? cause.message : "Try again." });
        } finally {
            setBusyImage(null);
        }
    };

    const remove = async (image: PropertyImage) => {
        if (!window.confirm("Delete this photograph? This cannot be undone.")) return;
        setBusyImage(image.id);
        try {
            if (roomId) await ownerService.deleteRoomImage(propertyId, roomId, image.id);
            else await ownerService.deletePropertyImage(propertyId, image.id);
            setImages((current) => current.filter((item) => item.id !== image.id));
            showToast({ tone: "success", title: "Photograph deleted" });
        } catch (cause) {
            showToast({ tone: "error", title: "Could not delete photograph", description: cause instanceof ApiClientError ? cause.message : "Try again." });
        } finally {
            setBusyImage(null);
        }
    };

    const move = async (index: number, direction: -1 | 1) => {
        const nextIndex = index + direction;
        if (nextIndex < 0 || nextIndex >= images.length) return;
        const next = [...images];
        [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
        setBusyImage(next[index].id);
        try {
            for (let position = 0; position < next.length; position++) {
                const image = next[position];
                if (image.sortOrder !== position) {
                    if (roomId) await ownerService.updateRoomImage(propertyId, roomId, image.id, { sortOrder: position });
                    else await ownerService.updatePropertyImage(propertyId, image.id, { sortOrder: position });
                }
            }
            setImages(next.map((image, position) => ({ ...image, sortOrder: position })));
        } catch (cause) {
            showToast({ tone: "error", title: "Could not reorder photographs", description: cause instanceof ApiClientError ? cause.message : "Try again." });
        } finally {
            setBusyImage(null);
        }
    };

    const chooseFiles = (selected: FileList | null) => {
        if (!selected) return;
        const chosen = Array.from(selected);
        const invalid = chosen.find((file) => !ACCEPTED.has(file.type) || file.size > MAX_BYTES);
        if (invalid) {
            setError(`${invalid.name}: choose JPEG, PNG or WebP files no larger than 10 MB each.`);
            setFiles([]);
            setPreviews([]);
            return;
        }
        setError(null);
        setFiles(chosen);
        setPreviews(chosen.map((file) => ({ file, url: URL.createObjectURL(file) })));
    };

    return (
        <section className="rounded-2xl border border-sand bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 className="text-sm font-semibold text-forest">{title}</h3>
                    <p className="mt-1 text-xs text-charcoal/55">JPEG, PNG or WebP · up to 10 MB per image</p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-sand px-3 py-2 text-xs font-semibold text-forest hover:bg-champagne">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" /> Choose photos
                    <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(event) => chooseFiles(event.target.files)} />
                </label>
            </div>

            {error ? <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p> : null}

            {previews.length ? (
                <div className="mt-4">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {previews.map(({ file, url }) => (
                            <div key={`${file.name}-${file.lastModified}`} className="overflow-hidden rounded-xl border border-sand">
                                <div className="relative aspect-[4/3]"><AppImage src={url} alt={file.name} fill unoptimized className="object-cover" /></div>
                                <p className="truncate px-2 py-1.5 text-[11px] text-charcoal/60">{file.name}</p>
                            </div>
                        ))}
                    </div>
                    <div className="mt-3 flex gap-2">
                        <button type="button" onClick={upload} disabled={uploading} className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                            {uploading ? "Uploading…" : `Upload ${files.length} photo${files.length === 1 ? "" : "s"}`}
                        </button>
                        <button type="button" onClick={() => { setFiles([]); setPreviews([]); }} disabled={uploading} className="rounded-full border border-sand px-4 py-2 text-xs font-semibold text-charcoal/65">Clear</button>
                    </div>
                </div>
            ) : null}

            {images.length ? (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {images.map((image, index) => (
                        <div key={image.id} className="overflow-hidden rounded-xl border border-sand">
                            <div className="relative aspect-[4/3] bg-sand">
                                <AppImage src={image.url} alt={image.alt || "Accommodation photograph"} fill className="object-cover" />
                                {image.primary ? <span className="absolute left-2 top-2 rounded-full bg-forest px-2 py-1 text-[10px] font-semibold text-white">Cover</span> : null}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-1 p-2">
                                <button type="button" disabled={busyImage !== null || image.primary} onClick={() => setPrimary(image)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest disabled:opacity-40" title="Set as cover">
                                    <Star className="h-3.5 w-3.5" /> {image.primary ? "Cover photo" : "Set cover"}
                                </button>
                                <div className="flex gap-1">
                                    <button type="button" disabled={busyImage !== null || index === 0} onClick={() => move(index, -1)} className="rounded p-1 text-charcoal/60 disabled:opacity-25" aria-label="Move photo earlier"><ArrowUp className="h-3.5 w-3.5" /></button>
                                    <button type="button" disabled={busyImage !== null || index === images.length - 1} onClick={() => move(index, 1)} className="rounded p-1 text-charcoal/60 disabled:opacity-25" aria-label="Move photo later"><ArrowDown className="h-3.5 w-3.5" /></button>
                                    <button type="button" disabled={busyImage !== null} onClick={() => remove(image)} className="rounded p-1 text-danger disabled:opacity-25" aria-label="Delete photograph"><Trash2 className="h-3.5 w-3.5" /></button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : !previews.length ? (
                <div className="mt-4 rounded-xl border border-dashed border-sand px-4 py-6 text-center text-xs text-charcoal/55">No photographs uploaded yet.</div>
            ) : null}
        </section>
    );
}
