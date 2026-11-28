import { PageSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { legalDocuments, legalSlugs } from "@/lib/legal";

export function generateStaticParams() {
    return legalSlugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
                                           params,
                                       }: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const doc = legalDocuments[slug];
    return { title: doc?.title ?? "Legal" };
}

async function LegalDocumentContent({
                                        params,
                                    }: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const doc = legalDocuments[slug];
    if (!doc) notFound();

    return (
        <div className="grid gap-10 lg:grid-cols-[16rem_1fr]">
            <aside className="lg:sticky lg:top-24 lg:self-start">
                <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-antique">
                    Contents
                </p>
                <nav aria-label="Document sections" className="mt-3 max-h-[70vh] overflow-y-auto pr-2">
                    <ol className="space-y-1.5 text-[0.78rem]">
                        {doc.sections.map((section) => (
                            <li key={section.id}>
                                <a href={`#${section.id}`} className="text-charcoal/60 hover:text-antique">
                                    {section.heading}
                                </a>
                            </li>
                        ))}
                    </ol>
                </nav>
            </aside>

            <article className="min-w-0 rounded-2xl border border-sand bg-white p-6 sm:p-9">
                <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-antique">
                    Restful Retreat
                </p>
                <h1 className="mt-2 text-3xl sm:text-4xl">{doc.title}</h1>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-charcoal/65">{doc.summary}</p>
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-warning-border bg-warning-soft px-4 py-3 text-xs text-warning">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <p>
                        <strong>Last updated:</strong> {doc.updated}. Draft content only —
                        publication requires owner approval and legal review.
                    </p>
                </div>

                <div className="legal-prose mt-6">
                    {doc.sections.map((section) => (
                        <section key={section.id} id={section.id}>
                            <h2>{section.heading}</h2>
                            {section.paragraphs?.map((paragraph) => (
                                <p key={paragraph.slice(0, 32)}>{paragraph}</p>
                            ))}
                            {section.bullets ? (
                                <ul>
                                    {section.bullets.map((bullet) => (
                                        <li key={bullet}>{bullet}</li>
                                    ))}
                                </ul>
                            ) : null}
                            {section.ownerReview ? (
                                <p className="owner-review">{section.ownerReview}</p>
                            ) : null}
                        </section>
                    ))}
                </div>

                <p className="mt-8 border-t border-sand pt-4 text-xs text-charcoal/45">
                    Questions? Email{" "}
                    <a href="mailto:j85337413@gmail.com" className="underline underline-offset-4">
                        j85337413@gmail.com
                    </a>
                    .{" "}
                    <Link href="/legal/privacy-policy" className="underline underline-offset-4">
                        Privacy Policy
                    </Link>
                </p>
            </article>
        </div>
    );
}

/** Request-time content streams inside a page-level boundary (instant navigation). */
export default function LegalDocumentPage(props: Parameters<typeof LegalDocumentContent>[0]) {
    return (
        <Suspense fallback={<PageSkeleton />}>
            <LegalDocumentContent {...props} />
        </Suspense>
    );
}
