import { apiStreamFetch } from "@/lib/api/client";

/** Raised when the stream breaks or the server reports an error mid-reply. */
export class StreamError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "StreamError";
        this.status = status;
    }
}

export async function streamAssistantMessage(
    conversationId: string,
    message: string,
    options: { onChunk: (text: string) => void; signal?: AbortSignal },
): Promise<void> {
    // Throws ApiClientError for HTTP errors (401, 404, 503 ...) and network failures.
    const response = await apiStreamFetch(`/assistant/conversations/${conversationId}/messages/stream`, {
        method: "POST",
        body: { message },
        headers: { Accept: "text/event-stream" },
        signal: options.signal,
    });

    if (!response.body) throw new StreamError("The assistant sent an empty response.", 502);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finished = false;

    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

            // Events are separated by a blank line.
            const events = buffer.split("\n\n");
            buffer = events.pop() ?? "";

            for (const rawEvent of events) {
                if (handleEvent(rawEvent, options.onChunk)) finished = true;
            }
        }
    } catch (caught) {
        if (caught instanceof DOMException && caught.name === "AbortError") throw caught;
        if (caught instanceof StreamError) throw caught;
        throw new StreamError("The connection was interrupted.", 0);
    } finally {
        void reader.cancel().catch(() => undefined);
    }

    // The connection closed without a "done" event: the reply is incomplete.
    if (!finished) throw new StreamError("The connection was interrupted.", 0);
}

/** Returns true when the event was "done". Throws on an "error" event. */
function handleEvent(rawEvent: string, onChunk: (text: string) => void): boolean {
    let name = "message";
    const dataLines: string[] = [];

    for (const line of rawEvent.split("\n")) {
        if (line.startsWith("event:")) name = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
    }

    if (dataLines.length === 0) return false;

    let payload: { text?: string; message?: string; status?: number };
    try {
        payload = JSON.parse(dataLines.join("\n"));
    } catch {
        return false;
    }

    if (name === "chunk") {
        onChunk(payload.text ?? "");
        return false;
    }
    if (name === "error") {
        throw new StreamError(payload.message ?? "The assistant ran into a problem.", payload.status ?? 500);
    }
    return name === "done";
}