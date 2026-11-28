import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/shells";
import { requireSession } from "@/lib/auth/guards";
import type { Role } from "@/types";

/**
 * Resolves the session (runtime data) and renders the dashboard chrome.
 * Always rendered inside <Suspense>. Redirects are a UX convenience only —
 * the Spring Boot API enforces every role and ownership rule.
 */
export async function DashboardGate({
                                        returnTo,
                                        roles,
                                        eyebrow,
                                        title,
                                        description,
                                        nav,
                                        children,
                                    }: {
    returnTo: string;
    roles?: Role[];
    eyebrow: string;
    title: string;
    description: string;
    nav: readonly { href: string; label: string }[];
    children: ReactNode;
}) {
    const user = await requireSession(returnTo, roles);
    return (
        <DashboardShell user={user} eyebrow={eyebrow} title={title} description={description} nav={[...nav]}>
            {children}
        </DashboardShell>
    );
}
