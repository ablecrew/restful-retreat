import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/primitives";

export default function NotFound() {
    return (
        <main id="main-content" className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 py-16 text-center">
            <Logo size="lg" />
            <p className="eyebrow mt-10">404</p>
            <h1 className="mt-3 text-4xl">This page has checked out</h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-charcoal/65">
                The page you asked for does not exist, or a listing is no longer published.
                Our collection is the best place to start again.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
                <ButtonLink href="/apartments">Browse apartments</ButtonLink>
                <ButtonLink href="/contact" variant="outline">Contact us</ButtonLink>
            </div>
            <Link href="/" className="mt-6 text-xs font-semibold text-antique underline underline-offset-4">
                Return home
            </Link>
        </main>
    );
}
