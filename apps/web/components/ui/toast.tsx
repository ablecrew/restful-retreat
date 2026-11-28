"use client";

import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useState,
    type ReactNode,
} from "react";

type ToastTone = "success" | "error" | "info";
type Toast = { id: number; title: string; description?: string; tone: ToastTone };

type ToastContextValue = {
    showToast: (toast: Omit<Toast, "id">) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);

    const showToast = useCallback((toast: Omit<Toast, "id">) => {
        const id = Date.now() + Math.random();
        setToasts((current) => [...current, { ...toast, id }]);
        window.setTimeout(() => {
            setToasts((current) => current.filter((item) => item.id !== id));
        }, 6000);
    }, []);

    const value = useMemo(() => ({ showToast }), [showToast]);

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div
                aria-live="polite"
                aria-atomic="false"
                className="pointer-events-none fixed inset-x-4 bottom-20 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:bottom-24 sm:items-end"
            >
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        role="status"
                        className={`pointer-events-auto w-full max-w-sm rounded-xl border px-4 py-3 shadow-card ${
                            toast.tone === "success"
                                ? "border-success-border bg-success-soft text-success"
                                : toast.tone === "error"
                                    ? "border-danger-border bg-danger-soft text-danger"
                                    : "border-sand bg-white text-forest"
                        }`}
                    >
                        <p className="text-sm font-semibold">{toast.title}</p>
                        {toast.description ? (
                            <p className="mt-1 text-xs leading-relaxed opacity-80">{toast.description}</p>
                        ) : null}
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast(): ToastContextValue {
    const context = useContext(ToastContext);
    if (!context) {
        return { showToast: () => undefined };
    }
    return context;
}
