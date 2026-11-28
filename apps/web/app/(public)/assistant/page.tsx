import type { Metadata } from "next";
import { AssistantChat } from "@/components/assistant/assistant-chat";

export const metadata: Metadata = {
    title: "Assistant",
    description: "Ask the Restful Retreat assistant about apartments, booking, payments and getting here.",
};

/** Full-page chat — /api/v1/assistant/conversations (history, messages, delete). */
export default function AssistantPage() {
    return (
        <div className="container-page py-10 sm:py-14">
            <p className="eyebrow">Help</p>
            <h1 className="mt-3 text-4xl">Restful Retreat assistant</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-charcoal/65">
                Ask about apartments, booking, payments or getting here. Signed-in users keep a history of their
                conversations. For anything about a specific reservation, your bookings page is the source of truth.
            </p>
            <div className="mt-6">
                <AssistantChat variant="page" />
            </div>
        </div>
    );
}
