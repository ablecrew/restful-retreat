/**
 * Maps backend field names onto form inputs when they differ (e.g. a DTO's
 * `oldPassword` → the form's `currentPassword`). Errors for fields the form
 * doesn't have are returned separately so they are still shown, not lost.
 */
export function mapFieldErrors(
    fieldErrors: Record<string, string>,
    aliases: Record<string, string>,
    formFields: readonly string[],
): { mapped: Record<string, string>; unmatched: string[] } {
    const mapped: Record<string, string> = {};
    const unmatched: string[] = [];
    for (const [field, message] of Object.entries(fieldErrors)) {
        const target = aliases[field] ?? field;
        if (formFields.includes(target)) mapped[target] ??= message;
        else unmatched.push(`${field}: ${message}`);
    }
    return { mapped, unmatched };
}
