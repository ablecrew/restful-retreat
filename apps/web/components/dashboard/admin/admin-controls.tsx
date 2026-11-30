"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";
import { ApiClientError } from "@/lib/api/client";
import { adminService } from "@/lib/api/services";
import { amenityInputSchema } from "@/lib/validation/schemas";
import { useToast } from "@/components/ui/toast";
import type { Amenity } from "@/types";

export function AmenityManager({ amenities }: { amenities: Amenity[] }) {
    const router = useRouter();
    const { showToast } = useToast();
    const [values, setValues] = useState({ name: "", category: "GENERAL", description: "" });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        const parsed = amenityInputSchema.safeParse(values);
        if (!parsed.success) {
            const next: Record<string, string> = {};
            for (const issue of parsed.error.issues) next[String(issue.path[0])] = issue.message;
            setErrors(next);
            return;
        }
        setErrors({});
        setError(null);
        setBusy(true);
        try {
            await adminService.createAmenity(parsed.data);
            setValues({ name: "", category: "GENERAL", description: "" });
            showToast({ tone: "success", title: "Amenity added" });
            router.refresh();
        } catch (caught) {
            setError(caught instanceof ApiClientError ? caught.message : "Amenity could not be created.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="min-w-0 space-y-6">
            <form onSubmit={submit} className="min-w-0 rounded-2xl border border-sand bg-white p-4 sm:p-5" noValidate>
                <h2 className="text-lg">Add an amenity</h2>
                <p className="mt-1 text-xs text-charcoal/55">
                    Amenities created here become available to every owner for property and room assignment.
                </p>
                {error ? (
                    <div className="mt-3">
                        <Alert tone="danger" title="Not created">{error}</Alert>
                    </div>
                ) : null}
                <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <Field label="Name" htmlFor="amenity-name" error={errors.name} required>
                        <Input
                            id="amenity-name"
                            value={values.name}
                            onChange={(event) => setValues({ ...values, name: event.target.value })}
                            invalid={Boolean(errors.name)}
                            required
                        />
                    </Field>
                    <Field label="Category" htmlFor="amenity-category" error={errors.category} required>
                        <Input
                            id="amenity-category"
                            value={values.category}
                            onChange={(event) => setValues({ ...values, category: event.target.value })}
                            required
                        />
                    </Field>
                    <Field label="Description" htmlFor="amenity-description" error={errors.description}>
                        <Input
                            id="amenity-description"
                            value={values.description}
                            onChange={(event) => setValues({ ...values, description: event.target.value })}
                        />
                    </Field>
                </div>
                <Button type="submit" className="mt-3" size="sm" disabled={busy}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {busy ? "Adding…" : "Add amenity"}
                </Button>
            </form>

            <div>
                <h2 className="text-lg">Catalogue ({amenities.length})</h2>
                <ul className="mt-3 grid min-w-0 gap-2 sm:grid-cols-2">
                    {amenities.map((amenity) => (
                        <li key={amenity.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-sand bg-white px-4 py-2.5">
                            <div>
                                <p className="text-sm font-medium text-forest">{amenity.name}</p>
                                <p className="text-[0.65rem] uppercase tracking-[0.12em] text-charcoal/45">{amenity.category}</p>
                            </div>
                            <button
                                type="button"
                                aria-label={`Delete ${amenity.name}`}
                                className="rounded-full border border-sand p-1.5 text-danger hover:bg-danger-soft"
                                onClick={async () => {
                                    if (!window.confirm(`Delete ${amenity.name}? It will be removed from all rooms and properties.`)) return;
                                    try {
                                        await adminService.deleteAmenity(amenity.id);
                                        showToast({ tone: "success", title: "Amenity deleted" });
                                        router.refresh();
                                    } catch (caught) {
                                        showToast({
                                            tone: "error",
                                            title: "Not deleted",
                                            description: caught instanceof ApiClientError ? caught.message : "Try again.",
                                        });
                                    }
                                }}
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                            </button>
                        </li>
                    ))}
                    {amenities.length === 0 ? (
                        <li className="text-sm text-charcoal/55">The catalogue is empty.</li>
                    ) : null}
                </ul>
            </div>
        </div>
    );
}
