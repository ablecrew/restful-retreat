"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bell, Check, CheckCheck } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { notificationService } from "@/lib/api/services";
import { formatDateTime, humanizeStatus } from "@/lib/format";
import type { Notification } from "@/types";

/**
 * In-app notifications (newest first). Mark-as-read is optimistic and calls
 * POST /api/v1/notifications/{id}/read, which is idempotent, so a retry is safe.
 */
export function NotificationList({ initial }: { initial: Notification[] }) {
    const router = useRouter();
    const { showToast } = useToast();
    const [items, setItems] = useState(initial);
    const [busy, setBusy] = useState<Set<string>>(new Set());
    const unread = items.filter((item) => !item.read);

    const markRead = async (ids: string[]) => {
        const targets = ids.filter((id) => id && !busy.has(id));
        if (!targets.length) return;
        setBusy((current) => new Set([...current, ...targets]));
        setItems((current) => current.map((item) => (targets.includes(item.id) ? { ...item, read: true } : item)));
        const results = await Promise.allSettled(targets.map((id) => notificationService.markRead(id)));
        const failed = targets.filter((_, index) => results[index].status === "rejected");
        if (failed.length) {
            setItems((current) => current.map((item) => (failed.includes(item.id) ? { ...item, read: false } : item)));
            showToast({ tone: "error", title: "Couldn't mark as read", description: `${failed.length} notification(s) — try again.` });
        }
        setBusy((current) => {
            const next = new Set(current);
            targets.forEach((id) => next.delete(id));
            return next;
        });
        router.refresh();
    };

    return (
        <div>
            {unread.length > 1 ? (
                <div className="mb-3 flex justify-end">
                    <Button size="sm" variant="outline" onClick={() => markRead(unread.map((item) => item.id))}>
                        <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Mark all on this page as read
                    </Button>
                </div>
            ) : null}
            <ul className="space-y-2" aria-label="Notifications">
                {items.map((notification) => (
                    <li
                        key={notification.id || `${notification.title}-${notification.createdAt}`}
                        className={cx(
                            "rounded-xl border p-4 transition",
                            notification.read ? "border-sand bg-white" : "border-honey/60 bg-champagne/25",
                        )}
                    >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="flex items-center gap-2 text-sm font-semibold text-forest">
                                    <Bell className="h-3.5 w-3.5 shrink-0 text-antique" aria-hidden="true" />
                                    {notification.title || "Notification"}
                                    {!notification.read ? <span className="h-2 w-2 shrink-0 rounded-full bg-honey" aria-label="Unread" /> : null}
                                </p>
                                {notification.message ? (
                                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-charcoal/70">{notification.message}</p>
                                ) : null}
                                <p className="mt-1.5 text-[0.65rem] uppercase tracking-[0.1em] text-charcoal/45">
                                    {humanizeStatus(notification.type)} · {formatDateTime(notification.createdAt)}
                                </p>
                            </div>
                            {notification.read ? (
                                <span className="inline-flex items-center gap-1 text-[0.68rem] text-charcoal/40">
                  <Check className="h-3 w-3" aria-hidden="true" /> Read
                </span>
                            ) : (
                                <Button size="sm" variant="ghost" disabled={busy.has(notification.id)} onClick={() => markRead([notification.id])}>
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                    Mark read
                                </Button>
                            )}
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}
