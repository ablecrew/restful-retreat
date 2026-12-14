import { Suspense, type ReactNode } from "react";
import { DashboardGate } from "@/components/layout/dashboard-gate";
import { DashboardSkeleton } from "@/components/ui/skeletons";
import { superAdminNav } from "@/config/site";

export const instant = false;

export default function SuperAdminLayout({ children }: { children: ReactNode }) {
    return (
        <Suspense fallback={<DashboardSkeleton />}>
            <DashboardGate
                returnTo="/super-admin"
                roles={["SUPER_ADMIN"]}
                eyebrow="Platform governance"
                title="Super administration"
                description="Privileged platform controls, administrator oversight and security auditing."
                nav={superAdminNav}
            >
                {children}
            </DashboardGate>
        </Suspense>
    );
}