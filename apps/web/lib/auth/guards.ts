import "server-only";
import { redirect, unstable_rethrow } from "next/navigation";
import { serverData } from "@/lib/data";
import { hasAnyRole } from "@/lib/api/normalize";
import type { PublicUser, Role } from "@/types";

/** Route-level guards. They improve UX only — the backend enforces access. */

export function homeFor(role: Role): string {
    return role === "SUPER_ADMIN" ? "/super-admin" : role === "ADMIN" ? "/admin" : role === "OWNER" ? "/owner" : "/account";
}

export async function getSessionUser(): Promise<PublicUser | null> {
    try {
        return await serverData.currentUser();
    } catch (error) {
        unstable_rethrow(error);
        return null;
    }
}

export async function requireSession(
    returnTo: string,
    roles?: Role[],
): Promise<PublicUser> {
    const user = await getSessionUser();
    if (!user) redirect(`/login?redirect=${encodeURIComponent(returnTo)}`);
    if (roles && !hasAnyRole(user, roles)) redirect(homeFor(user.role));
    return user;
}
