import { Suspense, type ReactNode } from "react";
import { DashboardGate } from "@/components/layout/dashboard-gate";
import { DashboardSkeleton } from "@/components/ui/skeletons";
import { accountNav } from "@/config/site";

export default function AccountLayout({ children }: { children: ReactNode }) {
    return (
        <Suspense fallback={<DashboardSkeleton />}>
            <DashboardGate
                returnTo="/account"
                eyebrow="Guest account"
                title="My account"
                description="Your reservations, payment records and notifications. You only ever see your own records."
                nav={accountNav}
            >
                {children}
            </DashboardGate>
        </Suspense>
    );
}
