import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/guards";
import { AuditLogViewer } from "@/components/dashboard/super-admin/audit-log-viewer";
export const metadata: Metadata = { title: "Security audit logs" };
export default async function AuditLogsPage(){ const user=await getSessionUser(); if(!user) redirect("/login?redirect=/super-admin/audit-logs"); return <AuditLogViewer/>; }
