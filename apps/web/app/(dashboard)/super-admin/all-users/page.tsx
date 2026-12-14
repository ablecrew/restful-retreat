import { DashboardContentSkeleton } from "@/components/ui/skeletons";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { Badge, Button, EmptyState, Input, buttonClasses } from "@/components/ui/primitives";
import { EndpointUnavailable } from "@/components/ui/endpoint-unavailable";
import { Pagination, pageFromParam } from "@/components/ui/pagination";
import { UserStatusToggle } from "@/components/dashboard/admin/user-actions";
import { getSessionUser } from "@/lib/auth/guards";
import { load, serverData } from "@/lib/data";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "All users" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;

/** GET /api/v1/admin/users?page&size&search */
async function AdminUsersContent({
                                     searchParams,
                                 }: {
    searchParams: SearchParams;
}) {
    // Resolve URL parameters before starting the data requests.
    const params = await searchParams;
    const page = pageFromParam(params.page);
    const search = (first(params.search) ?? "").trim().slice(0, 100);

    // Start the users request immediately instead of waiting for the
    // authenticated user lookup. Both requests can resolve concurrently.
    const usersRequest = load(
        serverData.adminUsers({ page, search }),
    );

    const [actor, result] = await Promise.all([
        getSessionUser(),
        usersRequest,
    ]);

    if (!actor) {
        redirect("/login?redirect=/admin/users");
    }

    return (
        <div className="min-w-0 space-y-5">
            <form
                method="get"
                action="/super-admin/users"
                role="search"
                className="flex flex-wrap items-center gap-2 rounded-2xl border border-sand bg-white p-3"
            >
                <label htmlFor="user-search" className="sr-only">
                    Search users
                </label>

                <div className="relative min-w-0 w-full flex-1 sm:min-w-60">
                    <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-antique"
                        aria-hidden="true"
                    />
                    <Input
                        id="user-search"
                        name="search"
                        defaultValue={search}
                        placeholder="Search by name or email"
                        className="pl-9"
                    />
                </div>

                <Button type="submit" size="sm">
                    Search
                </Button>

                {search ? (
                    <Link
                        href="/super-admin/users"
                        className={buttonClasses("ghost", "sm")}
                    >
                        Clear
                    </Link>
                ) : null}
            </form>

            {!result.ok ? (
                <EndpointUnavailable result={result} title="Users" />
            ) : result.data.items.length === 0 ? (
                <EmptyState
                    title={search ? "No users match your search" : "No users yet"}
                    description={
                        search
                            ? `Nothing found for “${search}”. Try part of a name or email address.`
                            : "Registered accounts will appear here."
                    }
                />
            ) : (
                <>
                    <div className="max-w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-2xl border border-sand bg-white [scrollbar-width:thin]" role="region" aria-label="Users table. Scroll horizontally to view all columns and actions." tabIndex={0}>
                        <table className="w-full min-w-[48rem] text-left text-sm">
                            <thead className="bg-ivory text-[0.65rem] uppercase tracking-[0.14em] text-charcoal/50">
                            <tr>
                                <th scope="col" className="px-4 py-3">
                                    User
                                </th>
                                <th scope="col" className="px-4 py-3">
                                    Roles
                                </th>
                                <th scope="col" className="px-4 py-3">
                                    Email
                                </th>
                                <th scope="col" className="px-4 py-3">
                                    Status
                                </th>
                                <th scope="col" className="px-4 py-3">
                                    Joined
                                </th>
                                <th scope="col" className="sticky right-0 bg-ivory px-4 py-3 text-right">
                                    <span className="sr-only">Actions</span>
                                </th>
                            </tr>
                            </thead>

                            <tbody className="divide-y divide-sand/70">
                            {result.data.items.map((user) => {
                                const isSelf =
                                    user.id === actor.id ||
                                    user.email === actor.email;

                                return (
                                    <tr
                                        key={user.id || user.email}
                                        className="align-middle"
                                    >
                                        <td className="px-4 py-3">
                                            <Link
                                                href={`/super-admin/users/${encodeURIComponent(user.id)}`}
                                                className="font-medium text-forest hover:text-antique"
                                            >
                                                {user.fullName}
                                            </Link>

                                            {isSelf ? (
                                                <span className="ml-2 text-[0.62rem] font-semibold uppercase text-antique">
                                                        you
                                                    </span>
                                            ) : null}

                                            <p className="text-xs text-charcoal/55">
                                                {user.email}
                                            </p>
                                        </td>

                                        <td className="px-4 py-3">
                                                <span className="inline-flex flex-wrap gap-1">
                                                    {user.roles.map((role) => (
                                                        <Badge key={role} tone="accent">
                                                            {role}
                                                        </Badge>
                                                    ))}
                                                </span>
                                        </td>

                                        <td className="px-4 py-3">
                                            <Badge
                                                tone={
                                                    user.emailVerified
                                                        ? "success"
                                                        : "warning"
                                                }
                                            >
                                                {user.emailVerified
                                                    ? "Verified"
                                                    : "Unverified"}
                                            </Badge>
                                        </td>

                                        <td className="px-4 py-3">
                                            {user.active === null ? (
                                                <span className="text-xs text-charcoal/45">
                                                        —
                                                    </span>
                                            ) : (
                                                <Badge
                                                    tone={
                                                        user.active
                                                            ? "success"
                                                            : "danger"
                                                    }
                                                >
                                                    {user.active
                                                        ? "Active"
                                                        : "Inactive"}
                                                </Badge>
                                            )}
                                        </td>

                                        <td className="px-4 py-3 text-xs text-charcoal/60">
                                            {user.createdAt
                                                ? formatDate(user.createdAt)
                                                : "—"}
                                        </td>

                                        <td className="sticky right-0 bg-white px-4 py-3 text-right">
                                            <div className="flex min-w-max items-center justify-end gap-2">
                                                {actor.roles.includes("SUPER_ADMIN") || (!user.roles.includes("ADMIN") && !user.roles.includes("SUPER_ADMIN")) ? (
                                                    <UserStatusToggle
                                                        userId={user.id}
                                                        active={user.active}
                                                        isSelf={isSelf}
                                                        compact
                                                    />
                                                ) : null}

                                                <Link
                                                    href={`/super-admin/users/${encodeURIComponent(user.id)}`}
                                                    className={buttonClasses("ghost", "sm")}
                                                >
                                                    Details
                                                </Link>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>
                    </div>

                    <Pagination
                        basePath="/super-admin/users"
                        page={result.data.page}
                        totalPages={result.data.totalPages}
                        total={result.data.total}
                        params={{ search: search || undefined }}
                        label="Users pages"
                    />
                </>
            )}
        </div>
    );
}

export default function AdminUsersPage(props: {
    searchParams: SearchParams;
}) {
    return (
        <Suspense fallback={<DashboardContentSkeleton />}>
            <AdminUsersContent {...props} />
        </Suspense>
    );
}
