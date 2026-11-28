import type { Metadata } from "next";
import { PasswordForm } from "@/components/dashboard/account/password-form";

export const metadata: Metadata = { title: "Security" };

/** POST /api/v1/auth/password — the layout already requires a signed-in user. */
export default function AccountSecurityPage() {
    return (
        <section className="rounded-2xl border border-sand bg-white p-5">
            <h2 className="text-xl">Change password</h2>
            <p className="mt-1 text-sm text-charcoal/60">Enter your current password, then choose a new one.</p>
            <div className="mt-4">
                <PasswordForm />
            </div>
        </section>
    );
}
