"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { ApiClientError } from "@/lib/api/client";
import { bookingService } from "@/lib/api/services";
import { useToast } from "@/components/ui/toast";

export function CancelBookingButton({
                                        bookingId,
                                        disabled,
                                    }: {
    bookingId: string;
    disabled?: boolean;
}) {
    const router = useRouter();
    const { showToast } = useToast();
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (disabled) return null;

    if (!confirming) {
        return (
            <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
                Cancel reservation
            </Button>
        );
    }

    return (
        <div className="rounded-xl border border-danger-border bg-danger-soft p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-danger">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                Cancel this reservation?
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-danger/85">
                The reservation will be marked cancelled. Refund eligibility has not been
                approved yet, so no refund is claimed or processed automatically — our team
                will review any payment taken.
            </p>
            {error ? (
                <p role="alert" className="mt-2 text-xs font-medium text-danger">
                    {error}
                </p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
                <Button
                    variant="danger"
                    size="sm"
                    disabled={busy}
                    onClick={async () => {
                        setBusy(true);
                        setError(null);
                        try {
                            await bookingService.cancel(bookingId);
                            showToast({ tone: "success", title: "Reservation cancelled" });
                            setConfirming(false);
                            router.refresh();
                        } catch (caught) {
                            setError(
                                caught instanceof ApiClientError
                                    ? caught.message
                                    : "The reservation could not be cancelled.",
                            );
                        } finally {
                            setBusy(false);
                        }
                    }}
                >
                    {busy ? "Cancelling…" : "Yes, cancel reservation"}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={busy}>
                    Keep reservation
                </Button>
            </div>
        </div>
    );
}
