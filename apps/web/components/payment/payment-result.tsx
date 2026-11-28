import Link from "next/link";
import { AlertCircle, CheckCircle2, Clock3, XCircle } from "lucide-react";
import { Alert, Badge, ButtonLink, DefinitionRow } from "@/components/ui/primitives";
import { formatCurrency, formatDateTime, formatRange } from "@/lib/format";
import type { Booking, Payment } from "@/types";

type ResultState = "success" | "pending" | "failed";

const copy: Record<
    ResultState,
    { title: string; blurb: string; icon: typeof CheckCircle2; tone: string }
> = {
    success: {
        title: "Payment successful",
        blurb:
            "The payment provider confirmed this transaction to our server. Your reservation is confirmed.",
        icon: CheckCircle2,
        tone: "text-success",
    },
    pending: {
        title: "Payment pending",
        blurb:
            "We have not yet received a verified result from the provider. Your reservation is held — please do not pay again.",
        icon: Clock3,
        tone: "text-warning",
    },
    failed: {
        title: "Payment not completed",
        blurb:
            "The payment did not complete. No stay is confirmed. You can safely retry from your reservation.",
        icon: XCircle,
        tone: "text-danger",
    },
};

export function PaymentResult({
                                  state,
                                  payment,
                                  booking,
                              }: {
    state: ResultState;
    payment: Payment | null;
    booking: Booking | null;
}) {
    const meta = copy[state];
    const Icon = meta.icon;

    return (
        <div>
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white ring-1 ring-sand">
        <Icon className={`h-7 w-7 ${meta.tone}`} aria-hidden="true" />
      </span>
            <h1 className="mt-5 text-3xl sm:text-4xl">{meta.title}</h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-charcoal/65">{meta.blurb}</p>

            <div className="mt-6 rounded-2xl border border-sand bg-white p-5">
                <dl className="text-sm">
                    {booking ? (
                        <>
                            <DefinitionRow label="Reservation" value={<span className="font-mono">{booking.reference}</span>} />
                            <DefinitionRow label="Stay" value={booking.propertyName} />
                            <DefinitionRow
                                label="Dates"
                                value={formatRange(booking.checkIn, booking.checkOut)}
                            />
                            <DefinitionRow
                                label="Reservation status"
                                value={
                                    <Badge tone={booking.status === "CONFIRMED" ? "success" : "warning"}>
                                        {booking.status.replace("_", " ")}
                                    </Badge>
                                }
                            />
                        </>
                    ) : null}
                    {payment ? (
                        <>
                            <DefinitionRow label="Payment reference" value={<span className="font-mono">{payment.reference}</span>} />
                            <DefinitionRow
                                label="Amount"
                                value={formatCurrency(payment.amount, payment.currency)}
                            />
                            <DefinitionRow
                                label="Payment status"
                                value={
                                    <Badge
                                        tone={
                                            payment.status === "SUCCESS"
                                                ? "success"
                                                : payment.status === "FAILED"
                                                    ? "danger"
                                                    : "warning"
                                        }
                                    >
                                        {payment.status.replace("_", " ")}
                                    </Badge>
                                }
                            />
                            <DefinitionRow label="Provider" value={payment.provider.replace("_", " ")} />
                            <DefinitionRow label="Initiated" value={formatDateTime(payment.createdAt)} />
                            {payment.verifiedAt ? (
                                <DefinitionRow label="Verified" value={formatDateTime(payment.verifiedAt)} />
                            ) : null}
                        </>
                    ) : null}
                </dl>
                {!payment && !booking ? (
                    <p className="flex items-start gap-2 text-sm text-charcoal/60">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-antique" aria-hidden="true" />
                        No payment or reservation reference was supplied, so there is nothing
                        verified to display.
                    </p>
                ) : null}
            </div>

            {state === "pending" ? (
                <div className="mt-5">
                    <Alert tone="warning" title="Do not submit a second payment">
                        Duplicate payments cannot be cancelled automatically. We check provider
                        verification every few seconds on the checkout page. If this remains
                        pending for more than 15 minutes, email us with reference{" "}
                        <span className="font-mono">{payment?.reference ?? "—"}</span>.
                    </Alert>
                </div>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-3">
                {booking ? (
                    <ButtonLink href={`/account/bookings/${booking.id}`} size="md">
                        View reservation
                    </ButtonLink>
                ) : null}
                {state === "failed" && booking ? (
                    <ButtonLink href={`/payments/checkout/${booking.id}`} size="md" variant="secondary">
                        Retry payment
                    </ButtonLink>
                ) : null}
                {state === "pending" && booking ? (
                    <ButtonLink href={`/payments/checkout/${booking.id}`} size="md" variant="outline">
                        Open verification screen
                    </ButtonLink>
                ) : null}
                <Link
                    href="/account/bookings"
                    className="inline-flex items-center px-1 text-sm font-semibold text-forest/70 underline underline-offset-4"
                >
                    All bookings
                </Link>
            </div>
            <p className="mt-4 text-[0.7rem] leading-relaxed text-charcoal/45">
                Refunds are not automatic and are not claimed by this platform. Refund
                eligibility is subject to the cancellation policy currently awaiting owner and
                legal approval.
            </p>
        </div>
    );
}
