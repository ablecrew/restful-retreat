"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { authService } from "@/lib/api/services";

export function SignOutButton() {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    return (
        <button
            type="button"
            disabled={busy}
            onClick={async () => {
                setBusy(true);
                await authService.logout().catch(() => undefined);
                router.push("/");
                router.refresh();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-sand px-3 py-2 text-xs font-semibold text-forest/70 hover:border-forest/40 hover:text-forest disabled:opacity-50"
        >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {busy ? "Signing out…" : "Sign out"}
        </button>
    );
}
