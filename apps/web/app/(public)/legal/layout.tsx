import type { ReactNode } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { legalLinks } from "@/config/site";

export default function LegalLayout({ children }: { children: ReactNode }) {
    return (
        <div className="container-page py-12 sm:py-16">
            <div className="max-w-2xl">
                <p className="eyebrow">Legal &amp; policies</p>
                <h1 className="mt-3 text-4xl">How we work</h1>
                <p className="mt-3 text-sm leading-relaxed text-charcoal/65">
                    These documents are comprehensive drafts prepared for owner review. Sections
                    marked <strong>[OWNER REVIEW REQUIRED]</strong> are placeholders and are not
                    binding until approved by the owner and reviewed by a qualified legal
                    professional.
                </p>
            </div>
            <nav aria-label="Legal documents" className="mt-6 flex flex-wrap gap-2">
                {legalLinks.map((link) => (
                    <Link
                        key={link.href}
                        href={link.href}
                        className="inline-flex items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 py-2 text-xs font-semibold text-forest/75 hover:border-antique hover:text-antique"
                    >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        {link.label}
                    </Link>
                ))}
            </nav>
            <div className="mt-8">{children}</div>
        </div>
    );
}
