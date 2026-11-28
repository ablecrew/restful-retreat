import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Badge, DefinitionRow } from "@/components/ui/primitives";
import { ProfileForm } from "@/components/dashboard/account/profile-form";
import { getSessionUser } from "@/lib/auth/guards";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Profile" };

/** GET /api/v1/auth/me (read) · PUT /api/v1/auth/me (edit). */
async function ProfileContent() {
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/account/profile");
    return (
        <div className="space-y-6">
            <section className="rounded-2xl border border-sand bg-white p-5">
                <h2 className="text-xl">Edit profile</h2>
                <p className="mt-1 text-sm text-charcoal/60">Your email, roles and verification status stay unchanged.</p>
                <div className="mt-4">
                    {/* key re-initialises the form after a save refreshes the user */}
                    <ProfileForm key={`${user.firstName}|${user.lastName}|${user.phone ?? ""}`} user={user} />
                </div>
            </section>
            <section className="rounded-2xl border border-sand bg-white p-5">
                <h2 className="text-lg">Account</h2>
                <dl className="mt-2 text-sm">
                    <DefinitionRow label="Email" value={user.email} />
                    <DefinitionRow
                        label="Roles"
                        value={<span className="inline-flex flex-wrap justify-end gap-1">{user.roles.map((role) => <Badge key={role} tone="accent">{role}</Badge>)}</span>}
                    />
                    <DefinitionRow label="Email verified" value={user.emailVerified ? "Yes" : "Not yet"} />
                    {user.createdAt ? <DefinitionRow label="Member since" value={formatDate(user.createdAt)} /> : null}
                </dl>
            </section>
        </div>
    );
}

export default function ProfilePage() {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <ProfileContent />
        </Suspense>
    );
}
