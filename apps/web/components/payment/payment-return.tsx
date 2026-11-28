"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Alert, buttonClasses } from "@/components/ui/primitives";
import { paymentService } from "@/lib/api/services";

export const LAST_PAYMENT_KEY = "rr:lastPayment";

export type StoredPayment = { paymentId: string; bookingId: string };

export function rememberPayment(value: StoredPayment): void {
    try {
        sessionStorage.setItem(LAST_PAYMENT_KEY, JSON.stringify(value));
    } catch {
        /* storage unavailable (private mode) — the return page asks the guest to check bookings */
    }
}

function recallPayment(): StoredPayment | null {
    try {
        const raw = sessionStorage.getItem(LAST_PAYMENT_KEY);
        const value = raw ? (JSON.parse(raw) as Partial<StoredPayment>) : null;
        return value?.paymentId ? { paymentId: value.paymentId, bookingId: value.bookingId ?? "" } : null;
    } catch {
        return null;
    }
}

export function resultHref(state: "success" | "pending" | "failed", paymentId: string, bookingId?: string) {
    const query = new URLSearchParams({ payment: paymentId });
    if (bookingId) query.set("booking", bookingId);
    return `/booking/${state}?${query.toString()}`;
}

/**
 * Landing point after a provider checkout. A browser redirect never proves a
 * payment: the backend is asked to reconcile with the provider
 * (POST /payments/{id}/reconcile), then the verified status decides where the
 * guest goes. Runs in the browser so the CSRF token is attached.
 */
export function PaymentReturn({ paymentId, bookingId }: { paymentId?: string; bookingId?: string }) {
    const router = useRouter();
    const started = useRef(false);
    const [problem, setProblem] = useState<string | null>(null);

    useEffect(() => {
        if (started.current) return;
        started.current = true;

        const stored = paymentId ? null : recallPayment();
        const id = paymentId ?? stored?.paymentId;
        const booking = bookingId ?? stored?.bookingId;
        if (!id) {
            queueMicrotask(() =>
                setProblem(
                    "We couldn't tell which payment you were returning from. Your reservation is safe — check its payment status from your bookings.",
                ),
            );
            return;
        }

        (async () => {
            try {
                await paymentService.reconcile(id).catch(() => null); // best effort; status is read below
                const payment = await paymentService.get(id);
                const target = payment.bookingId || booking;
                const state =
                    payment.status === "SUCCESS" ? "success" : payment.status === "FAILED" || payment.status === "CANCELLED" ? "failed" : "pending";
                router.replace(resultHref(state, payment.id || id, target));
            } catch {
                router.replace(resultHref("pending", id, booking));
            }
        })();
    }, [paymentId, bookingId, router]);

    if (problem) {
        return (
            <div className="space-y-4">
                <Alert tone="warning" title="Payment status not confirmed yet">
                    {problem}
                </Alert>
                <Link href="/account/bookings" className={buttonClasses("primary", "md")}>
                    View my bookings
                </Link>
            </div>
        );
    }

    return (
        <p role="status" className="flex items-center gap-2 text-sm text-charcoal/70">
            <Loader2 className="h-4 w-4 animate-spin text-antique" aria-hidden="true" />
            Confirming your payment with the provider — please don&apos;t close this page or pay again.
        </p>
    );
}
