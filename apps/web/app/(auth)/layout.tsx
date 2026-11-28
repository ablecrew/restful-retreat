import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { heroImages, siteConfig } from "@/config/site";

export default function AuthLayout({ children }: { children: ReactNode }) {
    return (
        <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
            <div className="relative hidden overflow-hidden lg:block">
                <Image
                    src={heroImages.main}
                    alt="A quiet Restful Retreat living room"
                    fill
                    priority
                    sizes="50vw"
                    className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/60 to-forest/20" />
                <div className="relative flex h-full flex-col justify-between p-10">
                    <Logo surface="dark" priority />
                    <div className="max-w-sm text-champagne">
                        <p className="eyebrow text-honey">Restful Retreat</p>
                        <p className="mt-3 font-serif text-3xl leading-snug text-white">
                            A calmer stay begins with a simple account.
                        </p>
                        <p className="mt-3 text-sm leading-relaxed text-champagne/75">
                            Keep your reservations, payment references and notifications in one
                            place. {siteConfig.location}.
                        </p>
                    </div>
                </div>
            </div>
            <div className="flex flex-col bg-ivory">
                <div className="flex items-center justify-between px-5 py-5 sm:px-8">
                    <div className="lg:hidden">
                        <Logo priority />
                    </div>
                    <Link
                        href="/"
                        className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-forest/60 hover:text-forest"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        Back to website
                    </Link>
                </div>
                <div className="flex flex-1 items-center justify-center px-5 pb-14 sm:px-8">
                    <main id="main-content" className="w-full max-w-md">
                        {children}
                    </main>
                </div>
            </div>
        </div>
    );
}
