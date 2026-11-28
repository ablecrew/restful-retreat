"use client";

import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Bot, Loader2, MessageSquarePlus, RefreshCw, Send, Trash2 } from "lucide-react";
import { Alert, Button, buttonClasses, cx } from "@/components/ui/primitives";
import { ApiClientError } from "@/lib/api/client";
import { assistantService } from "@/lib/api/services";
import { streamAssistantMessage, StreamError } from "@/lib/api/assistant-stream";
import { formatDateTime } from "@/lib/format";
import type { ChatMessage, Conversation } from "@/types";

const MAX_MESSAGE = 2000;
const SUGGESTIONS = [
    "How can I book an entire property?",
    "How do M-Pesa payments work?",
    "Where is Restful Retreat located?",
];

type ListState = "idle" | "loading" | "ready" | "signedOut" | "error";

/** Local id for the optimistic user message shown while the reply is pending. */
const localId = () => `local-${Math.random().toString(36).slice(2)}`;
/** Id prefix for the assistant message that is being streamed in. */
const STREAM_PREFIX = "stream-";
const titleFrom = (text: string) => (text.length > 60 ? `${text.slice(0, 57).trimEnd()}…` : text);

const statusOf = (error: unknown): number | undefined =>
    error instanceof ApiClientError || error instanceof StreamError ? error.status : undefined;

const isUncertain = (error: unknown) => {
    const status = statusOf(error);
    return status === undefined ? true : status === 0 || status === 502 || status === 504;
};

/**
 * Restful Retreat assistant — POST/GET/DELETE /api/v1/assistant/conversations[/{id}[/messages]].
 *
 * - A conversation is created on the first message (titled from it), so empty
 *   conversations are never stored.
 * - Replies are streamed: the text appears as the model produces it.
 * - One message in flight at a time; if the outcome is uncertain (dropped
 *   connection or gateway error) the conversation is reloaded before offering
 *   the text back, so a message is never sent twice by accident.
 * - Assistant replies support safe Markdown formatting (never raw HTML).
 */
export function AssistantChat({
                                  variant,
                                  autoLoad = variant === "page",
                                  onClose,
                              }: {
    variant: "widget" | "page";
    autoLoad?: boolean;
    onClose?: () => void;
}) {
    const [listState, setListState] = useState<ListState>(autoLoad ? "loading" : "idle");
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [view, setView] = useState<"list" | "chat">("chat");
    const [active, setActive] = useState<Conversation | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState("");
    const [sending, setSending] = useState(false);
    const [loadingConversation, setLoadingConversation] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [signInRequired, setSignInRequired] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
    const endRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const abortRef = useRef<AbortController | null>(null);

    const refreshList = useCallback(async () => {
        try {
            const list = await assistantService.list();
            setConversations(list);
            setListState("ready");
        } catch (caught) {
            if (caught instanceof ApiClientError && caught.status === 401) setListState("signedOut");
            else setListState("error");
        }
    }, []);

    // Initial load: state is only set in promise callbacks (never synchronously in the effect).
    useEffect(() => {
        if (!autoLoad) return;
        let cancelled = false;
        assistantService.list().then(
            (list) => {
                if (cancelled) return;
                setConversations(list);
                setListState("ready");
            },
            (caught: unknown) => {
                if (cancelled) return;
                setListState(caught instanceof ApiClientError && caught.status === 401 ? "signedOut" : "error");
            },
        );
        return () => {
            cancelled = true;
        };
    }, [autoLoad]);

    // Closing the chat while a reply is streaming stops the stream.
    useEffect(() => () => abortRef.current?.abort(), []);

    const lastContent = messages[messages.length - 1]?.content;
    useEffect(() => {
        endRef.current?.scrollIntoView({ block: "end", behavior: sending ? "auto" : "smooth" });
    }, [messages.length, lastContent, sending]);

    const startNew = () => {
        setActive(null);
        setMessages([]);
        setError(null);
        setView("chat");
        queueMicrotask(() => inputRef.current?.focus());
    };

    const open = async (conversation: Conversation) => {
        setView("chat");
        setActive(conversation);
        setMessages(conversation.messages);
        setError(null);
        setLoadingConversation(true);
        try {
            const full = await assistantService.get(conversation.id);
            setActive(full);
            setMessages(full.messages);
        } catch (caught) {
            setError(caught instanceof ApiClientError ? caught.message : "This conversation could not be loaded.");
        } finally {
            setLoadingConversation(false);
        }
    };

    const remove = async (id: string) => {
        setConfirmDelete(null);
        try {
            await assistantService.remove(id);
            setConversations((current) => current.filter((c) => c.id !== id));
            if (active?.id === id) {
                setActive(null);
                setMessages([]);
                setView(variant === "page" ? "chat" : "list");
            }
        } catch (caught) {
            setError(caught instanceof ApiClientError ? caught.message : "The conversation could not be deleted.");
        }
    };

    const send = async (raw: string) => {
        const text = raw.trim();
        if (!text || sending) return;
        if (text.length > MAX_MESSAGE) {
            setError(`Messages can be up to ${MAX_MESSAGE} characters.`);
            return;
        }
        setError(null);
        setSending(true);
        setInput("");
        const optimistic: ChatMessage = { id: localId(), role: "user", content: text, createdAt: new Date().toISOString() };
        const streamId = `${STREAM_PREFIX}${Math.random().toString(36).slice(2)}`;
        setMessages((current) => [...current, optimistic]);

        const controller = new AbortController();
        abortRef.current = controller;

        // Removes the optimistic user message and any half-streamed reply.
        const removeLocal = () =>
            setMessages((current) => current.filter((m) => m.id !== optimistic.id && m.id !== streamId));

        let conversation = active;
        try {
            if (!conversation) {
                conversation = await assistantService.create(titleFrom(text));
                setActive(conversation);
                setConversations((current) => [conversation as Conversation, ...current.filter((c) => c.id !== conversation?.id)]);
            }

            await streamAssistantMessage(conversation.id, text, {
                signal: controller.signal,
                onChunk: (chunk) =>
                    setMessages((current) => {
                        const index = current.findIndex((m) => m.id === streamId);
                        // The reply bubble appears with the first piece of text.
                        if (index === -1) {
                            return [...current, { id: streamId, role: "assistant", content: chunk, createdAt: new Date().toISOString() }];
                        }
                        const next = current.slice();
                        next[index] = { ...next[index], content: next[index].content + chunk };
                        return next;
                    }),
            });

            // Swap the local copies for the saved ones (real ids and timestamps).
            try {
                const full = await assistantService.get(conversation.id);
                setMessages(full.messages);
            } catch {
                /* keep what is already on screen */
            }

            setConversations((current) => {
                const existing = current.find((c) => c.id === conversation?.id) ?? (conversation as Conversation);
                return [{ ...existing, lastMessage: text }, ...current.filter((c) => c.id !== conversation?.id)];
            });
        } catch (caught) {
            if (caught instanceof DOMException && caught.name === "AbortError") return;

            if (statusOf(caught) === 401) {
                removeLocal();
                setInput(text);
                setSignInRequired(true);
            } else if (conversation && isUncertain(caught)) {
                // The backend may still have processed it — check before offering the text back.
                try {
                    const full = await assistantService.get(conversation.id);
                    setMessages(full.messages);
                    const landed = full.messages.some((m) => m.role === "user" && m.content.trim() === text);
                    if (!landed) setInput(text);
                    setError(
                        landed
                            ? "The connection was interrupted. Your message was received — the conversation has been refreshed."
                            : "Your message wasn't delivered. It's back in the box so you can try again.",
                    );
                } catch {
                    removeLocal();
                    setInput(text);
                    setError("We couldn't reach the assistant. Your message is back in the box.");
                }
            } else {
                removeLocal();
                setInput(text);
                setError(
                    caught instanceof ApiClientError || caught instanceof StreamError
                        ? caught.message
                        : "Your message couldn't be sent. Please try again.",
                );
            }
        } finally {
            abortRef.current = null;
            setSending(false);
            queueMicrotask(() => inputRef.current?.focus());
        }
    };

    const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void send(input);
        }
    };

    // The typing dots show until the first piece of the reply arrives.
    const replyStarted = messages.some((m) => m.id.startsWith(STREAM_PREFIX));

    /* ------------------------------------------------------------- sections */

    const history = (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-2 px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-antique">Your conversations</p>
                <Button size="sm" variant="outline" onClick={startNew}>
                    <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" /> New chat
                </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                {listState === "loading" || listState === "idle" ? (
                    <p role="status" className="flex items-center gap-2 px-2 py-4 text-sm text-charcoal/60">
                        <Loader2 className="h-4 w-4 animate-spin text-antique" aria-hidden="true" /> Loading conversations…
                    </p>
                ) : listState === "signedOut" ? (
                    <div className="px-2 py-4 text-sm text-charcoal/65">
                        <p>Sign in to keep a history of your conversations.</p>
                        <Link href="/login" className={buttonClasses("primary", "sm", "mt-3")}>Sign in</Link>
                    </div>
                ) : listState === "error" ? (
                    <div className="px-2 py-4">
                        <p className="text-sm text-charcoal/65">Conversations couldn&apos;t be loaded.</p>
                        <Button size="sm" variant="outline" className="mt-2" onClick={() => { setListState("loading"); void refreshList(); }}>
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Try again
                        </Button>
                    </div>
                ) : conversations.length === 0 ? (
                    <p className="px-2 py-4 text-sm text-charcoal/60">No conversations yet. Start one with “New chat”.</p>
                ) : (
                    <ul className="space-y-1">
                        {conversations.map((conversation) => (
                            <li key={conversation.id} className={cx("group rounded-xl", active?.id === conversation.id && "bg-champagne/40")}>
                                {confirmDelete === conversation.id ? (
                                    <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
                                        <span className="text-xs text-danger">Delete this conversation?</span>
                                        <Button size="sm" variant="danger" onClick={() => remove(conversation.id)}>Delete</Button>
                                        <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(null)}>Cancel</Button>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => open(conversation)}
                                            aria-current={active?.id === conversation.id ? "true" : undefined}
                                            className="min-w-0 flex-1 rounded-xl px-3 py-2.5 text-left hover:bg-ivory"
                                        >
                                            <span className="block truncate text-sm font-medium text-forest">{conversation.title}</span>
                                            <span className="block truncate text-xs text-charcoal/55">
                        {conversation.lastMessage ?? (conversation.updatedAt || conversation.createdAt ? formatDateTime(conversation.updatedAt || conversation.createdAt) : "")}
                      </span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setConfirmDelete(conversation.id)}
                                            aria-label={`Delete ${conversation.title}`}
                                            className="mr-1 rounded-full p-2 text-charcoal/40 opacity-100 hover:bg-danger-soft hover:text-danger sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        </button>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );

    const chat = (
        <div className="flex min-h-0 flex-1 flex-col">
            {variant === "widget" ? (
                <div className="flex items-center gap-2 border-b border-sand px-3 py-2">
                    <button type="button" onClick={() => { setView("list"); if (listState === "idle") { setListState("loading"); void refreshList(); } }}
                            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-forest/70 hover:bg-ivory hover:text-forest">
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Conversations
                    </button>
                    <span className="min-w-0 flex-1 truncate text-right text-xs text-charcoal/55">{active?.title ?? "New chat"}</span>
                </div>
            ) : (
                <div className="flex items-center justify-between gap-2 border-b border-sand px-4 py-3">
                    <h2 className="truncate font-serif text-lg text-forest">{active?.title ?? "New chat"}</h2>
                    {active ? (
                        <Button size="sm" variant="ghost" onClick={startNew}>
                            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" /> New chat
                        </Button>
                    ) : null}
                </div>
            )}

            {/* aria-live is "off" while streaming so screen readers don't re-read every word. */}
            <div role="log" aria-live={sending ? "off" : "polite"} aria-label="Conversation" className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {loadingConversation && messages.length === 0 ? (
                    <p role="status" className="flex items-center gap-2 text-sm text-charcoal/60">
                        <Loader2 className="h-4 w-4 animate-spin text-antique" aria-hidden="true" /> Loading messages…
                    </p>
                ) : null}
                {!loadingConversation && messages.length === 0 ? (
                    <div className="rounded-2xl bg-ivory p-4">
                        <p className="flex items-center gap-2 text-sm font-semibold text-forest">
                            <Bot className="h-4 w-4 text-antique" aria-hidden="true" /> Hello! How can I help with your stay?
                        </p>
                        <p className="mt-1 text-xs text-charcoal/60">Ask about apartments, booking, payments or getting here.</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {SUGGESTIONS.map((suggestion) => (
                                <button key={suggestion} type="button" disabled={sending} onClick={() => void send(suggestion)}
                                        className="rounded-full border border-sand bg-white px-3 py-1.5 text-xs font-medium text-forest hover:border-antique disabled:opacity-50">
                                    {suggestion}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : null}
                {messages.filter((m) => m.role !== "system").map((message, index) => (
                    <div key={message.id || `${message.role}-${index}`} className={cx("flex", message.role === "user" ? "justify-end" : "justify-start")}>
                        <div
                            className={cx(
                                "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                                message.role === "user" ? "rounded-br-md bg-forest text-champagne" : "rounded-bl-md border border-sand bg-white text-charcoal",
                                message.id.startsWith("local-") && "opacity-80",
                            )}
                        >
                            <span className="sr-only">{message.role === "user" ? "You: " : "Assistant: "}</span>
                            {message.role === "assistant" ? (
                                <ReactMarkdown
                                    components={{
                                        p: ({ children }) => <p className="my-1 first:mt-0 last:mb-0">{children}</p>,
                                        strong: ({ children }) => <strong className="font-bold">{children}</strong>,
                                        em: ({ children }) => <em className="italic">{children}</em>,
                                        h1: ({ children }) => <h1 className="mb-2 mt-3 text-lg font-bold first:mt-0">{children}</h1>,
                                        h2: ({ children }) => <h2 className="mb-2 mt-3 text-base font-bold first:mt-0">{children}</h2>,
                                        h3: ({ children }) => <h3 className="mb-1 mt-2 text-sm font-bold first:mt-0">{children}</h3>,
                                        ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
                                        ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
                                        li: ({ children }) => <li className="pl-0.5">{children}</li>,
                                        a: ({ children, href }) => (
                                            <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-forest underline underline-offset-2">
                                                {children}
                                            </a>
                                        ),
                                        blockquote: ({ children }) => (
                                            <blockquote className="my-2 border-l-2 border-antique pl-3 italic text-charcoal/75">
                                                {children}
                                            </blockquote>
                                        ),
                                        code: ({ children, className }) => (
                                            <code className={`${className ?? ""} rounded bg-ivory px-1 py-0.5 font-mono text-[0.9em]`}>
                                                {children}
                                            </code>
                                        ),
                                        pre: ({ children }) => (
                                            <pre className="my-2 overflow-x-auto rounded-lg bg-ivory p-3 text-xs leading-relaxed">
                                                {children}
                                            </pre>
                                        ),
                                        hr: () => <hr className="my-3 border-sand" />,
                                    }}
                                >
                                    {message.content}
                                </ReactMarkdown>
                            ) : (
                                message.content
                            )}
                        </div>
                    </div>
                ))}
                {sending && !replyStarted ? (
                    <div className="flex justify-start" role="status">
                        <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-sand bg-white px-3.5 py-3" aria-hidden="true">
                            {[0, 150, 300].map((delay) => (
                                <span key={delay} className="h-1.5 w-1.5 animate-bounce rounded-full bg-antique" style={{ animationDelay: `${delay}ms` }} />
                            ))}
                        </div>
                        <span className="sr-only">The assistant is typing…</span>
                    </div>
                ) : null}
                <div ref={endRef} />
            </div>

            <div className="border-t border-sand p-3">
                {signInRequired ? (
                    <div className="mb-2">
                        <Alert tone="info" title="Sign in to chat with the assistant">
                            <Link href="/login" className="font-semibold underline">Sign in</Link> or{" "}
                            <Link href="/register" className="font-semibold underline">create an account</Link> to start a conversation.
                        </Alert>
                    </div>
                ) : null}
                {error ? (
                    <div className="mb-2">
                        <Alert tone="warning" title="Something went wrong">{error}</Alert>
                    </div>
                ) : null}
                <form onSubmit={(event) => { event.preventDefault(); void send(input); }} className="flex items-end gap-2">
                    <label htmlFor={`assistant-input-${variant}`} className="sr-only">Message the assistant</label>
                    <textarea
                        id={`assistant-input-${variant}`}
                        ref={inputRef}
                        value={input}
                        onChange={(event) => setInput(event.target.value.slice(0, MAX_MESSAGE))}
                        onKeyDown={onKeyDown}
                        rows={1}
                        placeholder="Ask a question…"
                        className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-sand bg-white px-3 py-2.5 text-sm placeholder:text-charcoal/40 focus:border-antique focus:outline-none focus:ring-2 focus:ring-antique/25"
                    />
                    <Button type="submit" size="sm" disabled={sending || !input.trim()} aria-label="Send message" className="h-10">
                        {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                    </Button>
                </form>
            </div>
        </div>
    );

    if (variant === "page") {
        return (
            <div className="grid h-[min(44rem,calc(100vh-12rem))] min-h-[30rem] overflow-hidden rounded-2xl border border-sand bg-white shadow-soft md:grid-cols-[17rem_1fr]">
                <aside className="hidden min-h-0 border-r border-sand md:flex md:flex-col" aria-label="Conversation history">{history}</aside>
                <section className="flex min-h-0 flex-col" aria-label="Chat">{chat}</section>
            </div>
        );
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            {view === "list" ? history : chat}
            {onClose ? <span className="sr-only">Press Escape to close the assistant.</span> : null}
        </div>
    );
}
