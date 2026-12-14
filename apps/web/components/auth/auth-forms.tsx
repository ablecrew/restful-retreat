"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ZodType } from "zod";
import { Eye, EyeOff, Loader2, CheckCircle2 } from "lucide-react";
import { Button, Field, Input, buttonClasses } from "@/components/ui/primitives";
import { ApiClientError } from "@/lib/api/client";
import { authService } from "@/lib/api/services";
import {
    PASSWORD_MIN,
    loginSchema,
    registerSchema,
    toRegisterRequest,
} from "@/lib/validation/schemas";
import { useToast } from "@/components/ui/toast";
import type { PublicUser } from "@/types";

type Errors = Record<string, string>;

function validate(schema: ZodType, values: unknown): Errors {
    const result = schema.safeParse(values);
    if (result.success) return {};
    const errors: Errors = {};
    for (const issue of result.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!errors[key]) errors[key] = issue.message;
    }
    return errors;
}

function PasswordInput({
                           id,
                           value,
                           onChange,
                           autoComplete,
                           invalid,
                           describedBy,
                       }: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    autoComplete: string;
    invalid?: boolean;
    describedBy?: string;
}) {
    const [visible, setVisible] = useState(false);
    return (
        <div className="relative">
            <Input
                id={id}
                type={visible ? "text" : "password"}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                autoComplete={autoComplete}
                invalid={invalid}
                aria-describedby={describedBy}
                className="pr-11"
                required
            />
            <button
                type="button"
                onClick={() => setVisible((current) => !current)}
                aria-label={visible ? "Hide password" : "Show password"}
                aria-pressed={visible}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-charcoal/45 hover:text-forest"
            >
                {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
        </div>
    );
}

function FormError({ message }: { message: string | null }) {
    if (!message) return null;
    return (
        <div
            role="alert"
            className="rounded-xl border border-danger-border bg-danger-soft px-4 py-3 text-sm text-danger"
        >
            {message}
        </div>
    );
}

function GoogleSignInButton() {
    return (
        <a
            href="/oauth2/authorization/google"
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-sand bg-white px-4 py-3 text-sm font-semibold text-charcoal transition hover:border-antique hover:bg-champagne/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-antique focus-visible:ring-offset-2"
        >
            <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5 shrink-0">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 3.06 13.22l7.98 6.19C12.93 13.72 18.02 9.5 24 9.5Z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 37.96 46.98 31.84 46.98 24.55Z" />
                <path fill="#FBBC05" d="M11.04 28.59A14.4 14.4 0 0 1 10.27 24c0-1.59.27-3.13.75-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.55 3.04 10.78l8-6.19Z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.44-4.88 2.3-8.17 2.3-5.98 0-11.07-4.22-12.96-9.91l-8 6.19C6.51 42.62 14.62 48 24 48Z" />
            </svg>
            Continue with Google
        </a>
    );
}

function AuthDivider() {
    return (
        <div className="relative py-1">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-sand" /></div>
            <div className="relative flex justify-center"><span className="bg-ivory px-3 text-xs text-charcoal/45">Or continue with</span></div>
        </div>
    );
}

function dashboardFor(user: PublicUser) {
    return user.role === "SUPER_ADMIN" ? "/super-admin" : user.role === "ADMIN" ? "/admin" : user.role === "OWNER" ? "/owner" : "/account";
}


export function LoginForm({
                              redirectTo,
                              justRegistered = false,
                              passwordChanged = false,
                              passwordReset = false,
                          }: {
    redirectTo?: string;
    justRegistered?: boolean;
    passwordChanged?: boolean;
    passwordReset?: boolean;
}) {
    const router = useRouter();
    const { showToast } = useToast();
    const [values, setValues] = useState({ email: "", password: "" });
    const [errors, setErrors] = useState<Errors>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        const nextErrors = validate(loginSchema, values);
        setErrors(nextErrors);
        setFormError(null);
        if (Object.keys(nextErrors).length) return;
        setLoading(true);
        try {
            const user = await authService.login({ email: values.email.trim(), password: values.password });
            showToast({
                tone: "success",
                title: `Welcome back, ${user.fullName.split(" ")[0]}`,
                description: "You are signed in.",
            });
            router.push(redirectTo || dashboardFor(user));
            router.refresh();
        } catch (error) {
            if (error instanceof ApiClientError) {
                setErrors(error.fieldErrors);
                setFormError(
                    error.status === 401
                        ? "Email or password is incorrect."
                        : error.code === "CSRF_OR_FORBIDDEN"
                            ? "We couldn't complete a security check for this sign-in. Refresh the page and try again."
                            : error.status === 403
                                ? error.message // e.g. an unverified or disabled account, as explained by the backend
                                : error.message,
                );
            } else {
                setFormError("Sign in could not be completed. Please try again.");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={submit} className="space-y-4" noValidate>
            {passwordReset && !formError ? (
                <div role="status" className="rounded-xl border border-success-border bg-success-soft px-4 py-3 text-sm text-success">
                    Your password has been reset and you&apos;ve been signed out everywhere. Sign in with your new password.
                </div>
            ) : null}
            {passwordChanged && !formError ? (
                <div role="status" className="rounded-xl border border-success-border bg-success-soft px-4 py-3 text-sm text-success">
                    Password changed. For your security you&apos;ve been signed out everywhere — sign in with your new password.
                </div>
            ) : null}
            {justRegistered && !formError ? (
                <div role="status" className="rounded-xl border border-success-border bg-success-soft px-4 py-3 text-sm text-success">
                    Account created. Sign in with the email and password you just chose.
                </div>
            ) : null}
            <FormError message={formError} />
            <Field label="Email address" htmlFor="login-email" error={errors.email} required>
                <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={values.email}
                    onChange={(event) => setValues({ ...values, email: event.target.value })}
                    invalid={Boolean(errors.email)}
                    placeholder="you@example.com"
                    required
                />
            </Field>
            <Field label="Password" htmlFor="login-password" error={errors.password} required>
                <PasswordInput
                    id="login-password"
                    value={values.password}
                    onChange={(password) => setValues({ ...values, password })}
                    autoComplete="current-password"
                    invalid={Boolean(errors.password)}
                />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <Link href="/verify-email" className="font-semibold text-antique hover:text-forest">
                    Resend verification email
                </Link>
                <Link href="/forgot-password" className="font-semibold text-antique hover:text-forest">
                    Forgot password?
                </Link>
            </div>
            <Button type="submit" disabled={loading} size="lg" className="w-full">
                {loading ? (
                    <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Signing in…
                    </>
                ) : (
                    "Sign in"
                )}
            </Button>
            <AuthDivider />
            <GoogleSignInButton />
            <p className="text-center text-xs text-charcoal/60">
                New to Restful Retreat?{" "}
                <Link href="/register" className="font-semibold text-antique hover:text-forest">
                    Create an account
                </Link>
            </p>
        </form>
    );
}

export function RegisterForm() {
    const [values, setValues] = useState({
        firstName: "",
        lastName: "",
        email: "",
        phoneNumber: "",
        password: "",
        confirmPassword: "",
        acceptTerms: false,
    });
    const [errors, setErrors] = useState<Errors>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [registered, setRegistered] = useState(false);

    const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) =>
        setValues((current) => ({ ...current, [key]: value }));

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (loading) return;
        const parsed = registerSchema.safeParse(values);
        if (!parsed.success) {
            setErrors(validate(registerSchema, values));
            setFormError(null);
            return;
        }
        setErrors({});
        setFormError(null);
        setLoading(true);
        try {
            await authService.register(toRegisterRequest(parsed.data));
            setRegistered(true);
        } catch (error) {
            if (error instanceof ApiClientError) {
                setErrors(error.fieldErrors);
                setFormError(
                    error.status === 409
                        ? "An account with this email already exists. Sign in instead, or use a different email."
                        : error.message,
                );
                if (error.status === 409) {
                    setErrors((current) => ({ ...current, email: "This email is already registered." }));
                }
            } else {
                setFormError("Registration could not be completed. Please try again.");
            }
        } finally {
            setLoading(false);
        }
    };

    if (registered) {
        return (
            <div role="status" className="rounded-xl border border-success-border bg-success-soft p-6 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-success" aria-hidden="true" />
                <p className="mt-3 font-semibold text-success">Your account has been created</p>
                <p className="mt-1 text-sm leading-relaxed text-success/85">
                    Welcome, {values.firstName.trim()}. If we sent a verification link to{" "}
                    {values.email.trim().toLowerCase()}, open it to confirm your email, then sign in.
                </p>
                <Link href="/login?registered=1" className={buttonClasses("primary", "md", "mt-5")}>
                    Continue to sign in
                </Link>
                <p className="mt-3 text-xs text-success/80">
                    No email?{" "}
                    <Link href="/verify-email" className="font-semibold underline">Resend the verification link</Link>
                </p>
            </div>
        );
    }

    return (
        <form onSubmit={submit} className="space-y-4" noValidate>
            <FormError message={formError} />
            <GoogleSignInButton />
            <AuthDivider />
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First name" htmlFor="register-first-name" error={errors.firstName} required>
                    <Input
                        id="register-first-name"
                        name="firstName"
                        value={values.firstName}
                        autoComplete="given-name"
                        maxLength={100}
                        onChange={(event) => set("firstName", event.target.value)}
                        invalid={Boolean(errors.firstName)}
                        required
                    />
                </Field>
                <Field label="Last name" htmlFor="register-last-name" error={errors.lastName} required>
                    <Input
                        id="register-last-name"
                        name="lastName"
                        value={values.lastName}
                        autoComplete="family-name"
                        maxLength={100}
                        onChange={(event) => set("lastName", event.target.value)}
                        invalid={Boolean(errors.lastName)}
                        required
                    />
                </Field>
            </div>
            <Field label="Email address" htmlFor="register-email" error={errors.email} required>
                <Input
                    id="register-email"
                    name="email"
                    type="email"
                    value={values.email}
                    autoComplete="email"
                    maxLength={255}
                    onChange={(event) => set("email", event.target.value)}
                    invalid={Boolean(errors.email)}
                    placeholder="you@example.com"
                    required
                />
            </Field>
            <Field
                label="Phone number (optional)"
                htmlFor="register-phone"
                error={errors.phoneNumber}
                hint="Helpful for arrival coordination and M-Pesa payments."
            >
                <Input
                    id="register-phone"
                    name="phoneNumber"
                    type="tel"
                    value={values.phoneNumber}
                    autoComplete="tel"
                    maxLength={30}
                    onChange={(event) => set("phoneNumber", event.target.value)}
                    invalid={Boolean(errors.phoneNumber)}
                    placeholder="0712 345 678"
                />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
                <Field
                    label="Password"
                    htmlFor="register-password"
                    error={errors.password}
                    hint={`At least ${PASSWORD_MIN} characters. A short phrase works well.`}
                    required
                >
                    <PasswordInput
                        id="register-password"
                        value={values.password}
                        onChange={(password) => set("password", password)}
                        autoComplete="new-password"
                        invalid={Boolean(errors.password)}
                    />
                </Field>
                <Field label="Confirm password" htmlFor="register-confirm" error={errors.confirmPassword} required>
                    <PasswordInput
                        id="register-confirm"
                        value={values.confirmPassword}
                        onChange={(confirmPassword) => set("confirmPassword", confirmPassword)}
                        autoComplete="new-password"
                        invalid={Boolean(errors.confirmPassword)}
                    />
                </Field>
            </div>
            <div>
                <label className="flex items-start gap-2.5 text-xs leading-relaxed text-charcoal/70">
                    <input
                        type="checkbox"
                        checked={values.acceptTerms}
                        onChange={(event) => set("acceptTerms", event.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-sand text-antique focus:ring-antique"
                        aria-invalid={Boolean(errors.acceptTerms)}
                    />
                    <span>
            I accept the{" "}
                        <Link href="/legal/terms-and-conditions" className="font-semibold text-antique underline">
              Terms &amp; Conditions
            </Link>{" "}
                        and acknowledge the{" "}
                        <Link href="/legal/privacy-policy" className="font-semibold text-antique underline">
              Privacy Policy
            </Link>
            .
          </span>
                </label>
                {errors.acceptTerms ? (
                    <p role="alert" className="mt-1 text-xs font-medium text-danger">
                        {errors.acceptTerms}
                    </p>
                ) : null}
            </div>
            <Button type="submit" disabled={loading} size="lg" className="w-full">
                {loading ? (
                    <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Creating account…
                    </>
                ) : (
                    "Create account"
                )}
            </Button>
            <p className="text-center text-xs text-charcoal/60">
                Already have an account?{" "}
                <Link href="/login" className="font-semibold text-antique hover:text-forest">
                    Sign in
                </Link>
            </p>
        </form>
    );
}
