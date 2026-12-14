import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Badge, DefinitionRow } from "@/components/ui/primitives";
import { RoleEditor, UserStatusToggle } from "@/components/dashboard/admin/user-actions";
import { getSessionUser } from "@/lib/auth/guards";
import { serverData } from "@/lib/data";
import { formatDate, formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "User details" };

/** GET /api/v1/admin/users/{userId} · roles and status changes via PATCH. */
async function AdminUserContent({ params }: { params: Promise<{ userId: string }> }) {
    const { userId } = await params;
    const actor = await getSessionUser();
    if (!actor) redirect(`/login?redirect=/admin/users/${encodeURIComponent(userId)}`);
    const user = await serverData.adminUser(userId);
    if (!user) notFound();
    const isSelf = user.id === actor.id || user.email === actor.email;

    return (
        <div className="space-y-5">
            <Link href="/super-admin/users" className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest/60 hover:text-forest">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All users
            </Link>
            <section className="rounded-2xl border border-sand bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h2 className="text-2xl">{user.fullName}</h2>
                        <p className="text-sm text-charcoal/60">{user.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {user.active === null ? null : <Badge tone={user.active ? "success" : "danger"}>{user.active ? "Active" : "Inactive"}</Badge>}
                        <Badge tone={user.emailVerified ? "success" : "warning"}>{user.emailVerified ? "Email verified" : "Email unverified"}</Badge>
                    </div>
                </div>
                <dl className="mt-4 text-sm">
                    <DefinitionRow label="User ID" value={<span className="font-mono text-xs">{user.id || "—"}</span>} />
                    <DefinitionRow label="First name" value={user.firstName || "—"} />
                    <DefinitionRow label="Last name" value={user.lastName || "—"} />
                    <DefinitionRow label="Phone" value={user.phone ?? "Not provided"} />
                    <DefinitionRow label="Account status" value={user.accountStatus ?? (user.active === null ? "Not reported" : user.active ? "ACTIVE" : "INACTIVE")} />
                    <DefinitionRow label="Joined" value={user.createdAt ? formatDate(user.createdAt) : "—"} />
                    {user.lastLoginAt ? <DefinitionRow label="Last sign-in" value={formatDateTime(user.lastLoginAt)} /> : null}
                </dl>
                {(!user.roles.includes("ADMIN") && !user.roles.includes("SUPER_ADMIN") || actor.roles.includes("SUPER_ADMIN") && !user.roles.includes("SUPER_ADMIN")) ? (
                    <div className="mt-4 border-t border-sand pt-4">
                        <UserStatusToggle userId={user.id} active={user.active} isSelf={isSelf} />
                    </div>
                ) : null}
            </section>
            {actor.roles.includes("SUPER_ADMIN") ? (
                <RoleEditor userId={user.id} roles={user.roles} isSelf={isSelf} />
            ) : (
                <section className="rounded-2xl border border-sand bg-white p-5">
                    <h2 className="text-lg">Role assignments</h2>
                    <p className="mt-2 text-sm text-charcoal/60">Only the super administrator can grant or revoke platform roles.</p>
                    <div className="mt-3 flex flex-wrap gap-2">{user.roles.map(role => <Badge key={role} tone="accent">{role}</Badge>)}</div>
                </section>
            )}
        </div>
    );
}

export default function AdminUserPage(props: { params: Promise<{ userId: string }> }) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <AdminUserContent {...props} />
        </Suspense>
    );
}
