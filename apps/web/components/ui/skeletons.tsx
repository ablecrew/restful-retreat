import { Skeleton } from "@/components/ui/primitives";

/** Fallbacks that ship in the static shell while request-time data streams in. */

export function PageSkeleton() {
    return (
        <div className="container-page py-12 sm:py-16" aria-busy="true">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-5 h-11 w-full max-w-xl" />
            <Skeleton className="mt-3 h-4 w-full max-w-lg" />
            <PropertyGridSkeleton className="mt-10" />
            <p className="sr-only" role="status">Loading…</p>
        </div>
    );
}

export function PropertyGridSkeleton({
                                         count = 3,
                                         className = "",
                                     }: {
    count?: number;
    className?: string;
}) {
    return (
        <div className={`grid gap-6 sm:grid-cols-2 lg:grid-cols-3 ${className}`} aria-hidden="true">
            {Array.from({ length: count }, (_, key) => (
                <div key={key} className="rounded-2xl border border-sand bg-white p-4">
                    <Skeleton className="aspect-[4/3] w-full" />
                    <Skeleton className="mt-4 h-3 w-24" />
                    <Skeleton className="mt-2 h-6 w-3/4" />
                    <Skeleton className="mt-4 h-3 w-full" />
                    <Skeleton className="mt-2 h-3 w-2/3" />
                </div>
            ))}
        </div>
    );
}

export function AmenityListSkeleton() {
    return (
        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
            {Array.from({ length: 8 }, (_, key) => (
                <li key={key} className="h-[3.75rem] animate-pulse rounded-xl border border-sand bg-white" />
            ))}
        </ul>
    );
}

export function FormSkeleton() {
    return (
        <div aria-busy="true">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-4 h-10 w-3/4" />
            <Skeleton className="mt-3 h-4 w-2/3" />
            <div className="mt-8 space-y-4">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-12 w-full rounded-full" />
            </div>
            <p className="sr-only" role="status">Loading…</p>
        </div>
    );
}

export function DashboardContentSkeleton() {
    return (
        <div className="space-y-6" aria-busy="true">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[0, 1, 2, 3].map((key) => (
                    <Skeleton key={key} className="h-28 rounded-2xl" />
                ))}
            </div>
            <Skeleton className="h-48 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
            <p className="sr-only" role="status">Loading your dashboard…</p>
        </div>
    );
}

export function DashboardSkeleton() {
    return (
        <div className="min-h-screen bg-ivory" aria-busy="true">
            <div className="h-[4.5rem] border-b border-sand bg-white" />
            <div className="container-page grid gap-8 py-10 lg:grid-cols-[15rem_1fr]">
                <Skeleton className="h-64 rounded-2xl" />
                <div>
                    <Skeleton className="mb-6 h-9 w-64" />
                    <DashboardContentSkeleton />
                </div>
            </div>
        </div>
    );
}

export function ListingResultsSkeleton() {
    return (
        <div aria-busy="true">
            <div className="mt-8 h-[11.5rem] animate-pulse rounded-2xl border border-sand bg-white" />
            <Skeleton className="mt-8 h-4 w-40" />
            <PropertyGridSkeleton className="mt-6" />
            <p className="sr-only" role="status">Loading apartments…</p>
        </div>
    );
}
