import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/primitives";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";
export const metadata: Metadata = { title: "Privileged accounts" };
export default async function PrivilegedAccountsPage(){
    const actor=await getSessionUser(); if(!actor) redirect("/login?redirect=/super-admin/users");
    const result=await load(serverData.adminUsers({page:0,pageSize:100,search:""}));
    if(!result.ok) return <EndpointUnavailable result={result} title="Privileged accounts"/>;
    const users=result.data.items.filter(u=>u.roles.includes("ADMIN")||u.roles.includes("SUPER_ADMIN"));
    return <section className="space-y-4"><div><h2 className="text-xl">Administrator accounts</h2><p className="mt-1 text-sm text-charcoal/60">Only super administrators can assign or revoke privileged roles.</p></div><div className="overflow-x-auto rounded-2xl border border-sand bg-white"><table className="w-full min-w-[36rem] text-left text-sm"><thead className="bg-ivory text-xs uppercase tracking-wider text-charcoal/55"><tr><th className="px-4 py-3">Account</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Details</th></tr></thead><tbody className="divide-y divide-sand">{users.map(u=><tr key={u.id}><td className="px-4 py-3"><strong>{u.fullName}</strong><p className="text-xs text-charcoal/55">{u.email}</p></td><td className="px-4 py-3"><div className="flex flex-wrap gap-1">{u.roles.filter(r=>r==="ADMIN"||r==="SUPER_ADMIN").map(r=><Badge key={r} tone={r==="SUPER_ADMIN"?"success":"accent"}>{r}</Badge>)}</div></td><td className="px-4 py-3"><Badge tone={u.active?"success":"danger"}>{u.active?"Active":"Inactive"}</Badge></td><td className="px-4 py-3"><Link className="font-semibold text-antique" href={`/super-admin/all-users/${encodeURIComponent(u.id)}`}>View account</Link></td></tr>)}</tbody></table></div></section>;
}
