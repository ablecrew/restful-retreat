"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/client";
import { adminService } from "@/lib/api/services";
import type { PropertyStatus } from "@/types";

type Action = {
    to: PropertyStatus;
    label: string;
    variant: "primary" | "secondary" | "outline" | "danger";
    /** Confirmation text; omitted for harmless actions. */
    confirm?: string;
    done: string;
};

/**
 * Status transitions offered per current status, all via
 * POST /api/v1/admin/properties/{id}/status. Unpublish = PUBLISHED → DRAFT.
 * The backend validates every transition; its message is shown if refused.
 */
export function actionsFor(status: string): Action[] {
    switch (status) {
        case "PUBLISHED":
            return [
                { to: "DRAFT", label: "Unpublish", variant: "outline", confirm: "Move back to draft and hide from guests?", done: "Listing unpublished" },
                { to: "SUSPENDED", label: "Suspend", variant: "danger", confirm: "Suspend this listing? Guests can't see or book it and the owner can't republish it.", done: "Listing suspended" },
                { to: "ARCHIVED", label: "Archive", variant: "outline", confirm: "Archive this listing?", done: "Listing archived" },
            ];
        case "DRAFT":
            return [
                { to: "PUBLISHED", label: "Publish", variant: "primary", done: "Listing published" },
                { to: "SUSPENDED", label: "Suspend", variant: "danger", confirm: "Suspend this listing? The owner won't be able to publish it.", done: "Listing suspended" },
                { to: "ARCHIVED", label: "Archive", variant: "outline", confirm: "Archive this listing?", done: "Listing archived" },
            ];
        case "SUSPENDED":
            return [
                { to: "PUBLISHED", label: "Reinstate & publish", variant: "primary", confirm: "Lift the suspension and publish it again?", done: "Listing reinstated" },
                { to: "DRAFT", label: "Lift to draft", variant: "outline", done: "Suspension lifted (draft)" },
                { to: "ARCHIVED", label: "Archive", variant: "outline", confirm: "Archive this listing?", done: "Listing archived" },
            ];
        case "ARCHIVED":
            return [{ to: "DRAFT", label: "Restore to draft", variant: "outline", done: "Listing restored to draft" }];
        default:
            return [{ to: "DRAFT", label: "Set to draft", variant: "outline", done: "Status changed" }];
    }
}

export function PropertyStatusActions({ propertyId, status, name }: { propertyId: string; status: string; name: string }) {
    const router = useRouter();
    const { showToast } = useToast();
    const [busy, setBusy] = useState<PropertyStatus | null>(null);
    const [pending, setPending] = useState<Action | null>(null);

    const run = async (action: Action) => {
        setBusy(action.to);
        try {
            await adminService.setPropertyStatus(propertyId, action.to);
            showToast({ tone: "success", title: action.done, description: name });
            setPending(null);
            router.refresh();
        } catch (caught) {
            showToast({
                tone: "error",
                title: "Status not changed",
                description: caught instanceof ApiClientError ? caught.message : "Try again.",
            });
        } finally {
            setBusy(null);
        }
    };

    if (pending) {
        return (
            <div role="alertdialog" aria-label={`Confirm: ${pending.label}`} className="flex flex-wrap items-center gap-2 rounded-xl border border-warning-border bg-warning-soft px-3 py-2">
                <span className="text-xs text-warning">{pending.confirm}</span>
                <Button size="sm" variant={pending.variant === "danger" ? "danger" : "secondary"} disabled={busy !== null} onClick={() => run(pending)}>
                    {busy ? "Saving…" : pending.label}
                </Button>
                <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => setPending(null)}>
                    Cancel
                </Button>
            </div>
        );
    }

    return (
        <div className="flex flex-wrap gap-1.5">
            {actionsFor(status).map((action) => (
                <Button
                    key={action.to}
                    size="sm"
                    variant={action.variant}
                    disabled={busy !== null}
                    onClick={() => (action.confirm ? setPending(action) : run(action))}
                >
                    {busy === action.to ? "Saving…" : action.label}
                </Button>
            ))}
        </div>
    );
}
