"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/client";
import { adminService } from "@/lib/api/services";
import type { ContactEnquiryStatus } from "@/types";

const statuses: { value: ContactEnquiryStatus; label: string }[] = [
    { value: "NEW", label: "New" },
    { value: "IN_PROGRESS", label: "In progress" },
    { value: "RESOLVED", label: "Resolved" },
    { value: "CLOSED", label: "Closed" },
];
export function ContactEnquiryStatusControl({ id, status }: { id: string; status: ContactEnquiryStatus }) {
    const router = useRouter();
    const { showToast } = useToast();
    const [value, setValue] = useState(status);
    const [busy, setBusy] = useState(false);
    async function save() {
        setBusy(true);
        try {
            await adminService.updateContactEnquiryStatus(id, value);
            showToast({ tone: "success", title: "Enquiry status updated" });
            router.refresh();
        } catch (error) {
            showToast({ tone: "error", title: "Status not updated", description: error instanceof ApiClientError ? error.message : "Please try again." });
        } finally { setBusy(false); }
    }
    return <div className="flex flex-wrap items-center gap-3">
        <label className="sr-only" htmlFor="contact-enquiry-status">Enquiry status</label>
        <select id="contact-enquiry-status" value={value} onChange={(event) => setValue(event.target.value as ContactEnquiryStatus)} disabled={busy} className="rounded-xl border border-sand bg-white px-3 py-2 text-sm text-forest">
            {statuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <Button size="sm" disabled={busy || value === status} onClick={save}>{busy ? "Saving…" : "Save status"}</Button>
    </div>;
}
