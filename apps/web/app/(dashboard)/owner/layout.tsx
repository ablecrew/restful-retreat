import { Suspense, type ReactNode } from "react";
import { DashboardGate } from "@/components/layout/dashboard-gate";
import { DashboardSkeleton } from "@/components/ui/skeletons";
import { ownerNav } from "@/config/site";

export default function OwnerLayout({ children }: { children: ReactNode }) {
    return (
        <Suspense fallback={<DashboardSkeleton />}>
            <DashboardGate
                returnTo="/owner"
                roles={["OWNER", "ADMIN"]}
                eyebrow="Property owner"
                title="Owner workspace"
                description="Manage your published listings, rooms and incoming reservations. Ownership is enforced by the backend on every request."
                nav={ownerNav}
            >
                {children}
            </DashboardGate>
        </Suspense>
    );
}
