
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser, homeFor } from "@/lib/auth/guards";

export const metadata: Metadata = {
    title: "Authenticated",
};

export const dynamic = "force-dynamic";

export default async function AuthSuccessPage() {
    const user = await getSessionUser();

    if (!user) {
        redirect("/login?reason=unauthorized");
    }

    redirect(homeFor(user.role));
}
