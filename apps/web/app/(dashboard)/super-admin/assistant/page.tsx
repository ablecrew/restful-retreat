import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { Pagination, pageFromParam } from "@/components/ui/pagination";
import { KnowledgeForm, KnowledgeList } from "@/components/dashboard/admin/knowledge-manager";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";

export const metadata: Metadata = { title: "Assistant knowledge" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** /api/v1/admin/assistant/knowledge — GET (paginated), POST, DELETE. ADMIN only. */
async function KnowledgeContent({ searchParams }: { searchParams: SearchParams }) {
    const user = await getSessionUser();
    if (!user) redirect("/login?redirect=/admin/assistant");
    const page = pageFromParam((await searchParams).page);
    const result = await load(serverData.adminKnowledge({ page }));

    return (
        <div className="min-w-0 space-y-6">
            <KnowledgeForm />
            <section aria-labelledby="kb-heading">
                <h2 id="kb-heading" className="text-xl">Knowledge base</h2>
                <div className="mt-3">
                    {result.ok ? (
                        <>
                            <KnowledgeList entries={result.data.items} />
                            <Pagination basePath="/super-admin/assistant" page={result.data.page} totalPages={result.data.totalPages} total={result.data.total} label="Knowledge base pages" />
                        </>
                    ) : (
                        <EndpointUnavailable result={result} title="Knowledge base" compact />
                    )}
                </div>
            </section>
        </div>
    );
}

export default function AdminKnowledgePage(props: { searchParams: SearchParams }) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <KnowledgeContent {...props} />
        </Suspense>
    );
}
