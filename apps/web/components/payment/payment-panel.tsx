"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    CheckCircle2,
    CreditCard,
    Loader2,
    RefreshCw,
    ShieldCheck,
    Smartphone,
} from "lucide-react";
import {
    Alert,
    Button,
    DefinitionRow,
    Field,
    Input,
} from "@/components/ui/primitives";
import { ApiClientError } from "@/lib/api/client";
import { bookingService, paymentService } from "@/lib/api/services";
import { rememberPayment, resultHref } from "@/components/payment/payment-return";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Booking, BookingStatus, Payment } from "@/types";

/** Radio value only. Never send this string as `provider`. */
type PaymentChoice = "PAYSTACK_CARD" | "PAYSTACK_MOMO" | "MPESA";

type CreatePaymentBody = {
    provider: "PAYSTACK" | "MPESA";
    paymentMethod: "CARD" | "MOBILE_MONEY" | "MPESA";
    idempotencyKey: string;
    phoneNumber?: string;
};

const providers: {
    id: PaymentChoice;
    title: string;
    description: string;
    icon: typeof CreditCard;
    needsPhone: boolean;
}[] = [
    {
        id: "PAYSTACK_CARD",
        title: "Card via Paystack",
        description: "Visa or Mastercard. You will be redirected to Paystack's secure checkout.",
        icon: CreditCard,
        needsPhone: false,
    },
    {
        id: "PAYSTACK_MOMO",
        title: "Mobile money via Paystack",
        description: "Pay with mobile money through Paystack's hosted checkout.",
        icon: Smartphone,
        needsPhone: true,
    },
    {
        id: "MPESA",
        title: "M-Pesa (direct STK push)",
        description: "We send a payment prompt to your phone. Enter your M-Pesa PIN once.",
        icon: Smartphone,
        needsPhone: true,
    },
];

function toPaymentRequest(
    choice: PaymentChoice,
    idempotencyKey: string,
    phoneNumber?: string,
): CreatePaymentBody {
    const phone = phoneNumber ? { phoneNumber } : {};
    switch (choice) {
        case "PAYSTACK_CARD":
            return { provider: "PAYSTACK", paymentMethod: "CARD", idempotencyKey };
        case "PAYSTACK_MOMO":
            return { provider: "PAYSTACK", paymentMethod: "MOBILE_MONEY", idempotencyKey, ...phone };
        case "MPESA":
            return { provider: "MPESA", paymentMethod: "MPESA", idempotencyKey, ...phone };
    }
}

function normalizePhone(value: string): string {
    return value.replace(/[^\d+]/g, "").slice(0, 20);
}

function newestFirst(payments: Payment[]): Payment[] {
    return [...payments].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

function openPayment(payments: Payment[]): Payment | undefined {
    const newest = newestFirst(payments);
    return (
        newest.find((item) => item.status === "SUCCESS") ??
        newest.find((item) => item.status === "INITIATED" || item.status === "PENDING" || Boolean(item.checkoutUrl))
    );
}

export function PaymentPanel({
                                 booking,
                                 latestPayment,
                             }: {
    booking: Booking;
    latestPayment: Payment | null;
}) {
    const router = useRouter();
    const [payment, setPayment] = useState<Payment | null>(latestPayment);
    const [bookingStatus, setBookingStatus] = useState<BookingStatus>(booking.status);
    const [provider, setProvider] = useState<PaymentChoice>("PAYSTACK_CARD");
    const [phone, setPhone] = useState(booking.guestPhone ?? "");
    const [accept, setAccept] = useState(false);
    const [busy, setBusy] = useState(false);
    const [checking, setChecking] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const pollRef = useRef<number | null>(null);
    const attemptsRef = useRef(0);
    /** Reused when the same attempt is retried after a network failure. */
    const idempotencyKeyRef = useRef<string | null>(null);

    const paid = payment?.status === "SUCCESS" || bookingStatus === "CONFIRMED";
    const pending = payment?.status === "PENDING" || payment?.status === "INITIATED";
    const failed = payment?.status === "FAILED" || payment?.status === "CANCELLED";

    const stopPolling = useCallback(() => {
        if (pollRef.current) {
            window.clearInterval(pollRef.current);
            pollRef.current = null;
        }
    }, []);

    const checkStatus = useCallback(
        async (paymentId: string, reconcile = false) => {
            try {
                if (reconcile) await paymentService.reconcile(paymentId).catch(() => null);
                const verified = await paymentService.get(paymentId);
                setPayment(verified);
                if (verified.status === "SUCCESS") {
                    setBookingStatus("CONFIRMED");
                    stopPolling();
                    router.push(resultHref("success", verified.id || paymentId, booking.id));
                } else if (verified.status === "FAILED" || verified.status === "CANCELLED") {
                    stopPolling();
                    router.push(resultHref("failed", verified.id || paymentId, booking.id));
                } else {
                    setNotice(
                        "Still awaiting provider confirmation. Do not start a second payment — this page checks automatically.",
                    );
                }
            } catch {
                setNotice("We could not reach the payment service. Retrying automatically…");
            }
        },
        [router, stopPolling, booking.id],
    );

    useEffect(() => {
        if (!pending || !payment) return;
        if (pollRef.current) return;
        attemptsRef.current = 0;
        pollRef.current = window.setInterval(() => {
            attemptsRef.current += 1;
            if (attemptsRef.current > 36) {
                stopPolling();
                setNotice(
                    "We are still waiting on the provider. Refresh this page shortly, or check your bookings — do not pay twice.",
                );
                return;
            }
            void checkStatus(payment.id);
        }, 5000);
        return stopPolling;
    }, [pending, payment, checkStatus, stopPolling]);

    const resumeExisting = (open: Payment) => {
        setPayment(open);
        setError(null);
        if (open.id) rememberPayment({ paymentId: open.id, bookingId: booking.id });
        if (open.status === "SUCCESS") {
            setBookingStatus("CONFIRMED");
            setNotice("This reservation is already paid. You do not need to pay again.");
            return;
        }
        setNotice("A payment is already in progress. Resume that one — do not start another.");
        if (open.checkoutUrl) window.location.assign(open.checkoutUrl);
    };

    const initiate = async (event: React.FormEvent) => {
        event.preventDefault();
        if (busy) return;
        setError(null);
        setNotice(null);
        const selected = providers.find((item) => item.id === provider)!;
        const phoneNumber = selected.needsPhone ? normalizePhone(phone) : undefined;
        if (selected.needsPhone && (phoneNumber?.replace(/\D/g, "").length ?? 0) < 9) {
            setError("Enter the mobile-money phone number that will authorise this payment.");
            return;
        }
        setBusy(true);
        try {
            idempotencyKeyRef.current ??=
                typeof crypto !== "undefined" && "randomUUID" in crypto
                    ? crypto.randomUUID()
                    : `${booking.id}-${Date.now()}`;
            const idempotencyKey = idempotencyKeyRef.current;
            const request = toPaymentRequest(provider, idempotencyKey, phoneNumber);
            const result = await paymentService.initiate(booking.id, request, idempotencyKey);
            idempotencyKeyRef.current = null;
            setPayment(result.payment);
            setNotice(result.message);
            if (result.payment.id) rememberPayment({ paymentId: result.payment.id, bookingId: booking.id });
            if (result.requiresRedirect && result.checkoutUrl) {
                window.location.assign(result.checkoutUrl);
                return;
            }
        } catch (caught) {
            if (caught instanceof ApiClientError && caught.status === 409) {
                idempotencyKeyRef.current = null;
                const [paymentsResult, bookingResult] = await Promise.allSettled([
                    paymentService.listForBooking(booking.id),
                    bookingService.get(booking.id),
                ]);
                const payments = paymentsResult.status === "fulfilled" ? newestFirst(paymentsResult.value) : [];
                const fresh = bookingResult.status === "fulfilled" ? bookingResult.value : null;
                if (fresh) setBookingStatus(fresh.status);

                const open = openPayment(payments);
                if (open && (open.status === "SUCCESS" || open.status === "INITIATED" || open.status === "PENDING" || open.checkoutUrl)) {
                    resumeExisting(open);
                    return;
                }
                if (fresh?.status === "EXPIRED") {
                    setError("This hold has expired, so a new payment cannot be started. Make a new reservation, then pay that one.");
                    return;
                }
                if (fresh?.status === "CONFIRMED") {
                    setNotice("This reservation is already confirmed. You do not need to pay again.");
                    return;
                }
                if (fresh?.status === "CANCELLED") {
                    setError("This reservation was cancelled, so payment is no longer possible.");
                    return;
                }
                const listed = payments.map((item) => `${item.reference || item.id}: ${item.status}`).join(", ");
                setError(
                    listed
                        ? `The server refused another payment. Existing payment(s): ${listed}. A new attempt is only possible after the current one is failed or cancelled.`
                        : `The server refused another payment (409). Booking status: ${fresh?.status ?? bookingStatus}. No payment was returned to resume.`,
                );
                return;
            }
            if (caught instanceof ApiClientError) {
                if (caught.status !== 0) idempotencyKeyRef.current = null;
                const fieldDetail = Object.entries(caught.fieldErrors)
                    .map(([field, message]) => `${field}: ${message}`)
                    .join(" ");
                setError(
                    caught.status === 0
                        ? "We couldn't confirm whether the payment started. Check your bookings before trying again — retrying here is safe and won't create a second charge request."
                        : fieldDetail
                            ? `${caught.message} ${fieldDetail}`
                            : caught.message,
                );
            } else {
                setError("Payment could not be started. Please try again.");
            }
        } finally {
            setBusy(false);
        }
    };

    if (bookingStatus === "CANCELLED") {
        return (
            <Alert tone="warning" title="This reservation was cancelled">
                Payment is no longer possible.{" "}
                <Link href="/account/bookings" className="underline">
                    Return to your bookings
                </Link>
                .
            </Alert>
        );
    }

    if (bookingStatus === "EXPIRED") {
        return (
            <Alert tone="warning" title="This reservation hold has expired">
                Payment can no longer be started for this booking.{" "}
                <Link href={`/properties/${booking.propertyId}`} className="underline">
                    Choose the stay again
                </Link>
                .
            </Alert>
        );
    }

    if (paid) {
        return (
            <div className="rounded-2xl border border-success-border bg-success-soft p-6">
                <CheckCircle2 className="h-9 w-9 text-success" aria-hidden="true" />
                <h2 className="mt-3 text-2xl text-success">Payment verified — stay confirmed</h2>
                <p className="mt-2 text-sm leading-relaxed text-success/85">
                    Our server verified this payment with the provider. Your reservation status
                    is confirmed.
                </p>
                <dl className="mt-4 text-sm">
                    <DefinitionRow label="Booking" value={<span className="font-mono">{booking.reference}</span>} />
                    {payment ? (
                        <DefinitionRow label="Payment" value={<span className="font-mono">{payment.reference}</span>} />
                    ) : null}
                    <DefinitionRow
                        label="Amount"
                        value={formatCurrency(payment?.amount ?? booking.totalAmount, booking.currency)}
                    />
                    {payment?.verifiedBy ? (
                        <DefinitionRow label="Verified by" value={payment.verifiedBy} />
                    ) : null}
                </dl>
                <div className="mt-5 flex flex-wrap gap-3">
                    <Link href={`/account/bookings/${booking.id}`}>
                        <Button size="md">View reservation</Button>
                    </Link>
                    <Link href="/account" className="text-sm font-semibold text-success underline underline-offset-4">
                        Back to account
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {error ? <Alert tone="danger" title="Payment not started">{error}</Alert> : null}
            {notice && !pending ? <Alert tone="warning" title="Payment already recorded">{notice}</Alert> : null}

            {payment && pending ? (
                <div className="rounded-2xl border border-warning-border bg-warning-soft p-5">
                    <p className="inline-flex items-center gap-2 text-sm font-semibold text-warning">
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Payment pending verification
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-warning/90">
                        Reference <span className="font-mono">{payment.reference}</span> is with the
                        provider. <strong>Do not submit another payment</strong> while this is
                        pending — your reservation is held and we are checking the provider
                        directly.
                    </p>
                    {payment.checkoutUrl ? (
                        <a
                            href={payment.checkoutUrl}
                            className="mt-3 inline-block text-sm font-semibold underline underline-offset-4"
                        >
                            Resume the secure checkout
                        </a>
                    ) : null}
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Button
                            variant="secondary"
                            size="sm"
                            disabled={checking}
                            onClick={async () => {
                                setChecking(true);
                                await checkStatus(payment.id, true);
                                setChecking(false);
                            }}
                        >
                            <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} aria-hidden="true" />
                            Check verification now
                        </Button>
                        <Link href="/account/bookings" className="text-xs font-semibold text-warning underline underline-offset-4">
                            Leave this page safely
                        </Link>
                    </div>
                    {notice ? <p className="mt-3 text-xs text-warning/80">{notice}</p> : null}
                </div>
            ) : (
                <form onSubmit={initiate} className="space-y-5" noValidate>
                    {failed ? (
                        <Alert tone="warning" title="The previous attempt did not complete">
                            {payment?.failureReason ??
                                "The provider reported a failed transaction."}{" "}
                            You can choose a method and try again — a new payment reference will be
                            issued.
                        </Alert>
                    ) : null}
                    <fieldset>
                        <legend className="text-sm font-semibold text-forest">Choose how to pay</legend>
                        <div className="mt-3 space-y-2.5">
                            {providers.map((option) => (
                                <label
                                    key={option.id}
                                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                                        provider === option.id
                                            ? "border-antique bg-champagne/25"
                                            : "border-sand bg-white hover:border-antique/40"
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="payment-provider"
                                        value={option.id}
                                        checked={provider === option.id}
                                        onChange={() => {
                                            setProvider(option.id);
                                            setError(null);
                                        }}
                                        className="mt-1 h-4 w-4 border-sand text-antique focus:ring-antique"
                                    />
                                    <span className="flex-1">
                                        <span className="flex items-center gap-2 text-sm font-semibold text-forest">
                                            <option.icon className="h-4 w-4 text-antique" aria-hidden="true" />
                                            {option.title}
                                        </span>
                                        <span className="mt-1 block text-xs leading-relaxed text-charcoal/60">
                                            {option.description}
                                        </span>
                                    </span>
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    {providers.find((item) => item.id === provider)?.needsPhone ? (
                        <Field
                            label="Mobile money phone number"
                            htmlFor="payment-phone"
                            hint="Use the number that will receive the payment prompt."
                            required
                        >
                            <Input
                                id="payment-phone"
                                type="tel"
                                value={phone}
                                onChange={(event) => setPhone(event.target.value)}
                                placeholder="0712 345 678"
                                autoComplete="tel"
                                required
                            />
                        </Field>
                    ) : null}

                    <div className="rounded-xl border border-sand bg-white p-4">
                        <dl className="text-sm">
                            <DefinitionRow label="Stay" value={booking.propertyName} />
                            <DefinitionRow
                                label="Dates"
                                value={`${formatDate(booking.checkIn)} → ${formatDate(booking.checkOut)}`}
                            />
                            <DefinitionRow label="Booking reference" value={<span className="font-mono">{booking.reference}</span>} />
                            <DefinitionRow
                                label="Amount due"
                                value={
                                    <span className="font-serif text-lg">
                                        {formatCurrency(booking.totalAmount, booking.currency)}
                                    </span>
                                }
                            />
                        </dl>
                        <p className="mt-3 flex items-start gap-2 text-[0.7rem] leading-relaxed text-charcoal/50">
                            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-antique" aria-hidden="true" />
                            Card details are entered on the provider&apos;s page and are never
                            stored by Restful Retreat. We only keep the provider reference and the
                            verified payment status.
                        </p>
                    </div>

                    <label className="flex items-start gap-2.5 text-xs leading-relaxed text-charcoal/70">
                        <input
                            type="checkbox"
                            checked={accept}
                            onChange={(event) => setAccept(event.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded border-sand text-antique"
                        />
                        <span>
                            I confirm the stay details above and understand that the booking is only
                            confirmed after server-side payment verification.
                        </span>
                    </label>

                    <Button type="submit" size="lg" className="w-full" disabled={busy || !accept}>
                        {busy ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                Starting secure payment…
                            </>
                        ) : (
                            <>Pay {formatCurrency(booking.totalAmount, booking.currency)}</>
                        )}
                    </Button>
                </form>
            )}
        </div>
    );
}