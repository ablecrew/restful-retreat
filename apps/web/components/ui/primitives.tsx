import Link from "next/link";
import type {
    ButtonHTMLAttributes,
    InputHTMLAttributes,
    ReactNode,
    SelectHTMLAttributes,
    TextareaHTMLAttributes,
} from "react";

export function cx(...values: (string | false | null | undefined)[]): string {
    return values.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "outline" | "danger";
type Size = "sm" | "md" | "lg";

const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-2";

const variants: Record<Variant, string> = {
    primary:
        "bg-honey text-forest hover:bg-honey-dark shadow-glow",
    secondary: "bg-forest text-white hover:bg-forest-deep",
    outline:
        "border border-forest/25 bg-transparent text-forest hover:border-forest hover:bg-forest/5",
    ghost: "text-forest hover:bg-forest/5",
    danger: "bg-danger text-white hover:bg-danger-strong",
};

const sizes: Record<Size, string> = {
    sm: "px-3.5 py-2 text-xs tracking-wide",
    md: "px-5 py-2.5 text-sm",
    lg: "px-7 py-3.5 text-sm",
};

export function buttonClasses(
    variant: Variant = "primary",
    size: Size = "md",
    className?: string,
) {
    return cx(base, variants[variant], sizes[size], className);
}

export function Button({
                           variant = "primary",
                           size = "md",
                           className,
                           type = "button",
                           ...props
                       }: ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: Variant;
    size?: Size;
}) {
    return (
        <button
            type={type}
            className={buttonClasses(variant, size, className)}
            {...props}
        />
    );
}

export function ButtonLink({
                               href,
                               variant = "primary",
                               size = "md",
                               className,
                               children,
                               ...props
                           }: {
    href: string;
    variant?: Variant;
    size?: Size;
    className?: string;
    children: ReactNode;
    target?: string;
    rel?: string;
}) {
    return (
        <Link href={href} className={buttonClasses(variant, size, className)} {...props}>
            {children}
        </Link>
    );
}

export function Badge({
                          children,
                          tone = "neutral",
                          className,
                      }: {
    children: ReactNode;
    tone?: string;
    className?: string;
}) {
    const tones: Record<string, string> = {
        success: "bg-success-soft text-success border-success-border",
        warning: "bg-warning-soft text-warning border-warning-border",
        danger: "bg-danger-soft text-danger border-danger-border",
        neutral: "bg-sand/60 text-forest/80 border-sand",
        accent: "bg-champagne text-antique border-champagne-deep",
    };
    return (
        <span
            className={cx(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.66rem] font-semibold uppercase tracking-[0.12em]",
                tones[tone] ?? tones.neutral,
                className,
            )}
        >
      {children}
    </span>
    );
}

export function Card({
                         children,
                         className,
                         as: Tag = "div",
                     }: {
    children: ReactNode;
    className?: string;
    as?: "div" | "section" | "article" | "li";
}) {
    return (
        <Tag
            className={cx(
                "rounded-2xl border border-sand/80 bg-white shadow-soft",
                className,
            )}
        >
            {children}
        </Tag>
    );
}

export function Field({
                          label,
                          htmlFor,
                          hint,
                          error,
                          required,
                          children,
                          className,
                      }: {
    label: string;
    htmlFor: string;
    hint?: string;
    error?: string;
    required?: boolean;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={cx("space-y-1.5", className)}>
            <label
                htmlFor={htmlFor}
                className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.14em] text-forest/75"
            >
        <span>
          {label}
            {required ? <span className="ml-1 text-danger">*</span> : null}
        </span>
            </label>
            {children}
            {hint && !error ? <p className="text-xs text-charcoal/55">{hint}</p> : null}
            {error ? (
                <p id={`${htmlFor}-error`} role="alert" className="text-xs font-medium text-danger">
                    {error}
                </p>
            ) : null}
        </div>
    );
}

const controlClasses =
    "w-full rounded-xl border border-sand bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal/35 transition focus:border-antique focus:outline-none focus:ring-2 focus:ring-antique/25 disabled:bg-sand/40";

export function Input({
                          className,
                          invalid,
                          ...props
                      }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
    return (
        <input
            className={cx(controlClasses, invalid && "border-danger focus:ring-danger/25", className)}
            aria-invalid={invalid || undefined}
            {...props}
        />
    );
}

export function Textarea({
                             className,
                             invalid,
                             ...props
                         }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
    return (
        <textarea
            className={cx(controlClasses, "min-h-28 resize-y", invalid && "border-danger", className)}
            aria-invalid={invalid || undefined}
            {...props}
        />
    );
}

export function Select({
                           className,
                           invalid,
                           children,
                           ...props
                       }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
    return (
        <select
            className={cx(controlClasses, "appearance-none pr-8", invalid && "border-danger", className)}
            aria-invalid={invalid || undefined}
            {...props}
        >
            {children}
        </select>
    );
}

export function Alert({
                          tone = "info",
                          title,
                          children,
                          action,
                      }: {
    tone?: "info" | "success" | "warning" | "danger";
    title: string;
    children?: ReactNode;
    action?: ReactNode;
}) {
    const tones = {
        info: "border-forest/15 bg-white text-forest",
        success: "border-success-border bg-success-soft text-success",
        warning: "border-warning-border bg-warning-soft text-warning",
        danger: "border-danger-border bg-danger-soft text-danger",
    } as const;
    return (
        <div
            role={tone === "danger" ? "alert" : "status"}
            className={cx("rounded-xl border px-4 py-3 text-sm", tones[tone])}
        >
            <p className="font-semibold">{title}</p>
            {children ? <div className="mt-1 text-sm leading-relaxed opacity-90">{children}</div> : null}
            {action ? <div className="mt-3">{action}</div> : null}
        </div>
    );
}

export function EmptyState({
                               title,
                               description,
                               action,
                               icon,
                           }: {
    title: string;
    description: string;
    action?: ReactNode;
    icon?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-sand bg-white/70 px-6 py-14 text-center">
            {icon ? (
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-champagne text-antique">
                    {icon}
                </div>
            ) : null}
            <h3 className="text-xl text-forest">{title}</h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-charcoal/65">{description}</p>
            {action ? <div className="mt-6">{action}</div> : null}
        </div>
    );
}

export function Skeleton({ className }: { className?: string }) {
    return (
        <div
            className={cx("animate-pulse rounded-xl bg-sand/70", className)}
            aria-hidden="true"
        />
    );
}

export function StatCard({
                             label,
                             value,
                             meta,
                             accent,
                         }: {
    label: string;
    value: string | number;
    meta?: string;
    accent?: boolean;
}) {
    return (
        <div
            className={cx(
                "rounded-2xl border p-5",
                accent
                    ? "border-forest/20 bg-forest text-champagne"
                    : "border-sand bg-white text-forest",
            )}
        >
            <p
                className={cx(
                    "text-[0.62rem] font-semibold uppercase tracking-[0.2em]",
                    accent ? "text-champagne/70" : "text-antique",
                )}
            >
                {label}
            </p>
            <p className="mt-2 font-serif text-3xl">{value}</p>
            {meta ? (
                <p className={cx("mt-1 text-xs", accent ? "text-champagne/65" : "text-charcoal/55")}>
                    {meta}
                </p>
            ) : null}
        </div>
    );
}

export function SectionHeading({
                                   eyebrow,
                                   title,
                                   description,
                                   align = "left",
                                   action,
                               }: {
    eyebrow?: string;
    title: string;
    description?: string;
    align?: "left" | "center";
    action?: ReactNode;
}) {
    return (
        <div
            className={cx(
                "flex flex-col gap-4 md:flex-row md:items-end md:justify-between",
                align === "center" && "md:flex-col md:items-center",
            )}
        >
            <div className={cx("max-w-2xl", align === "center" && "text-center")}>
                {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
                <h2 className="mt-3 text-3xl leading-tight sm:text-4xl">{title}</h2>
                {description ? (
                    <p className="mt-3 text-sm leading-relaxed text-charcoal/65 sm:text-[0.95rem]">
                        {description}
                    </p>
                ) : null}
            </div>
            {action}
        </div>
    );
}

export function Divider() {
    return <div className="hairline my-10" aria-hidden="true" />;
}

export function DefinitionRow({
                                  label,
                                  value,
                              }: {
    label: string;
    value: ReactNode;
}) {
    return (
        <div className="flex items-start justify-between gap-4 border-b border-sand/70 py-2.5 last:border-0">
            <dt className="text-xs font-medium uppercase tracking-[0.1em] text-charcoal/50">
                {label}
            </dt>
            <dd className="max-w-[65%] text-right text-sm font-medium text-forest">{value}</dd>
        </div>
    );
}
