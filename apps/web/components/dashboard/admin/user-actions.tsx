"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { Alert, Button, cx } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/client";
import { adminService, roleChange } from "@/lib/api/services";
import { userRolesSchema } from "@/lib/validation/schemas";
import type { Role } from "@/types";

const ROLES: { role: Role; label: string; description: string }[] = [
    { role: "GUEST", label: "Guest", description: "Book stays and manage their own reservations." },
    { role: "OWNER", label: "Owner", description: "Create and manage properties and rooms." },
    { role: "ADMIN", label: "Administrator", description: "Day-to-day platform operations, excluding privileged account governance." },
    { role: "SUPER_ADMIN", label: "Super administrator", description: "Platform governance, administrator management and security oversight." },
];

/**
 * Add or remove roles: PATCH /api/v1/admin/users/{userId}/roles.
 * The backend is the authority; the UI only prevents an admin from removing
 * their own ADMIN role by accident.
 */
export function RoleEditor({ userId, roles, isSelf }: { userId: string; roles: Role[]; isSelf: boolean }) {
    const router = useRouter();
    const { showToast } = useToast();
    const [selected, setSelected] = useState<Role[]>(roles);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const changed = selected.length !== roles.length || selected.some((role) => !roles.includes(role));

    const toggle = (role: Role) => {
        if (isSelf && (role === "ADMIN" || role === "SUPER_ADMIN")) return;
        setSelected((current) =>
            current.includes(role) ? current.filter((r) => r !== role) : ROLES.map((r) => r.role).filter((r) => r === role || current.includes(r)),
        );
    };

    const save = async () => {
        const parsed = userRolesSchema.safeParse(selected);
        if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? "Choose at least one role.");
            return;
        }
        const change = roleChange(roles, parsed.data);
        if (!change.addRoles.length && !change.removeRoles.length) return;
        setError(null);
        setBusy(true);
        try {
            await adminService.updateUserRoles(userId, change);
            showToast({
                tone: "success",
                title: "Roles updated",
                description: [
                    change.addRoles.length ? `Added ${change.addRoles.join(", ")}` : "",
                    change.removeRoles.length ? `Removed ${change.removeRoles.join(", ")}` : "",
                ].filter(Boolean).join(" · "),
            });
            router.refresh();
        } catch (caught) {
            if (caught instanceof ApiClientError) {
                // The role checkboxes have no field of their own, so list every backend field error.
                const details = Object.entries(caught.fieldErrors).map(([field, message]) => `${field}: ${message}`);
                setError([caught.message, ...details].join("\n"));
            } else {
                setError("Roles could not be updated.");
            }
        } finally {
            setBusy(false);
        }
    };

    return (
        <section className="rounded-2xl border border-sand bg-white p-5" aria-labelledby="roles-heading">
            <h2 id="roles-heading" className="flex items-center gap-2 text-lg">
                <ShieldCheck className="h-4 w-4 text-antique" aria-hidden="true" />
                Roles
            </h2>
            <fieldset className="mt-3 space-y-2">
                <legend className="sr-only">Assigned roles</legend>
                {ROLES.map(({ role, label, description }) => {
                    const locked = isSelf && (role === "ADMIN" || role === "SUPER_ADMIN");
                    return (
                        <label
                            key={role}
                            className={cx(
                                "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition",
                                selected.includes(role) ? "border-antique bg-champagne/30" : "border-sand hover:border-antique/50",
                                locked && "cursor-not-allowed opacity-70",
                            )}
                        >
                            <input
                                type="checkbox"
                                checked={selected.includes(role)}
                                onChange={() => toggle(role)}
                                disabled={locked || busy}
                                className="mt-0.5 h-4 w-4 rounded border-sand text-antique"
                            />
                            <span>
                <span className="block text-sm font-semibold text-forest">{label}</span>
                <span className="block text-xs text-charcoal/60">
                  {locked ? "You can't remove your own privileged administrator role." : description}
                </span>
              </span>
                        </label>
                    );
                })}
            </fieldset>
            {error ? (
                <div className="mt-3">
                    <Alert tone="danger" title="Roles not saved">
                        <span className="whitespace-pre-line">{error}</span>
                    </Alert>
                </div>
            ) : null}
            <div className="mt-4 flex gap-2">
                <Button size="sm" disabled={!changed || busy} onClick={save}>
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                    {busy ? "Saving…" : "Save roles"}
                </Button>
                {changed && !busy ? (
                    <Button size="sm" variant="ghost" onClick={() => { setSelected(roles); setError(null); }}>
                        Undo changes
                    </Button>
                ) : null}
            </div>
        </section>
    );
}

/** Activate / deactivate: PATCH /api/v1/admin/users/{userId}/status. */
export function UserStatusToggle({
                                     userId,
                                     active,
                                     isSelf,
                                     compact = false,
                                 }: {
    userId: string;
    active: boolean | null;
    isSelf: boolean;
    compact?: boolean;
}) {
    const router = useRouter();
    const { showToast } = useToast();
    const [busy, setBusy] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const deactivate = active !== false;

    if (isSelf) {
        return compact ? null : <p className="text-xs text-charcoal/55">You can&apos;t deactivate your own account.</p>;
    }

    const run = async () => {
        setBusy(true);
        try {
            await adminService.setUserStatus(userId, !deactivate);
            showToast({ tone: "success", title: deactivate ? "User deactivated" : "User activated" });
            setConfirming(false);
            router.refresh();
        } catch (caught) {
            showToast({
                tone: "error",
                title: "Status not changed",
                description: caught instanceof ApiClientError ? caught.message : "Try again.",
            });
        } finally {
            setBusy(false);
        }
    };

    if (confirming) {
        return (
            <span className="inline-flex flex-wrap items-center gap-2">
        <span className="text-xs text-danger">Deactivate? They won&apos;t be able to sign in.</span>
        <Button size="sm" variant="danger" disabled={busy} onClick={run}>
          {busy ? "Saving…" : "Deactivate"}
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </span>
        );
    }

    return (
        <Button
            size="sm"
            variant={deactivate ? "outline" : "secondary"}
            disabled={busy}
            onClick={() => (deactivate ? setConfirming(true) : run())}
        >
            {deactivate ? <UserX className="h-3.5 w-3.5" aria-hidden="true" /> : <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />}
            {busy ? "Saving…" : deactivate ? "Deactivate" : "Activate"}
        </Button>
    );
}
