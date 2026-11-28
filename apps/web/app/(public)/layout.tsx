import type { ReactNode } from "react";
import { PublicShell } from "@/components/layout/shells";

/** Static chrome; session links stream inside the header's Suspense slots. */
export default function PublicLayout({ children }: { children: ReactNode }) {
    return <PublicShell>{children}</PublicShell>;
}
