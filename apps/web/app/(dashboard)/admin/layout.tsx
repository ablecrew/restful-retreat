import { Suspense, type ReactNode } from "react";
import { DashboardGate } from "@/components/layout/dashboard-gate";
import { DashboardSkeleton } from "@/components/ui/skeletons";
import { adminNav } from "@/config/site";

export default function AdminLayout({ children }: { children: ReactNode }) {
    return (
        <Suspense fallback={<DashboardSkeleton />}>
            <DashboardGate
                returnTo="/admin"
                roles={["ADMIN", "SUPER_ADMIN"]}
                eyebrow="Administration"
                title="Administration"
                description="Platform oversight. Administrative permission is checked on the server for every request, never by the interface alone."
                nav={adminNav}
            >
                {children}
            </DashboardGate>
        </Suspense>
    );
}
