"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/primitives";

export function RetryButton() {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    return (
        <Button variant="outline" size="sm" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
            <RefreshCw className={`h-3.5 w-3.5 ${pending ? "animate-spin" : ""}`} aria-hidden="true" />
            {pending ? "Retrying…" : "Try again"}
        </Button>
    );
}
