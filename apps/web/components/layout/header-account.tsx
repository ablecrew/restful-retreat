import Link from "next/link";
import { House, LayoutDashboard, ShieldCheck, UserRound } from "lucide-react";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { buttonClasses } from "@/components/ui/primitives";
import { getSessionUser, homeFor } from "@/lib/auth/guards";

/**
 * Session-dependent part of the header. Reads cookies (runtime data), so it is
 * always rendered inside <Suspense> — the rest of the header stays static.
 */
export async function HeaderAccount({ variant }: { variant: "desktop" | "mobile" }) {
    const user = await getSessionUser();

    if (variant === "desktop") {
        if (!user) {
            return (
                <Link href="/login" className={buttonClasses("ghost", "sm")}>
                    <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign in
                </Link>
            );
        }
        return (
            <div className="flex items-center gap-2">
                <Link href={homeFor(user.role)} className={buttonClasses("outline", "sm", "gap-1.5")}>
                    <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                    {user.role === "SUPER_ADMIN" ? "Super admin" : user.role === "ADMIN" ? "Admin" : user.role === "OWNER" ? "Owner" : "My account"}
                </Link>
                <SignOutButton />
            </div>
        );
    }

    if (!user) {
        return (
            <Link
                href="/login"
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-forest hover:bg-white"
            >
                Sign in or create an account
            </Link>
        );
    }
    return (
        <div className="flex flex-col gap-1">
            <Link
                href={homeFor(user.role)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-forest hover:bg-white"
            >
                {user.role === "SUPER_ADMIN" || user.role === "ADMIN" ? (
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                ) : (
                    <House className="h-4 w-4" aria-hidden="true" />
                )}
                {user.fullName.split(" ")[0]}&apos;s dashboard
            </Link>
            <div className="px-3 py-1">
                <SignOutButton />
            </div>
        </div>
    );
}

export function HeaderAccountFallback({ variant }: { variant: "desktop" | "mobile" }) {
    return (
        <span
            aria-hidden="true"
            className={
                variant === "desktop"
                    ? "inline-block h-8 w-24 animate-pulse rounded-full bg-sand/70"
                    : "mx-3 my-2 block h-9 animate-pulse rounded-lg bg-sand/70"
            }
        />
    );
}
