/**
 * What a submitted UI sends back: the person's next message. The prompt
 * shows the agent this exact shape, and the renderer writes it and draws it
 * back as a card, so all read it from here.
 *
 * Same message as loop's `ui` tool (packages/core/src/tools/ui/outcome.ts),
 * so an agent that knows one knows the other. Runtime-import-free.
 */

/** The built-in json-render action a submit button binds; loop's name for it. */
export const UI_SUBMIT_ACTION = "exit";

export interface UiSubmission {
    /** The submit action's `result` param, already resolved against state. */
    readonly result?: unknown;
    /** The UI's state at that moment — every bound input's value lives here. */
    readonly state: Record<string, unknown>;
}

/** The message a submitted UI sends to the agent. */
export function formatUiSubmission(title: string, submission: UiSubmission): string {
    return `[ui: ${title}] submitted\n${JSON.stringify({ result: submission.result ?? null, state: submission.state })}`;
}

const SUBMISSION_MESSAGE = /^\[ui: ([^\n]*)\] submitted\n(\{[^\n]*\})$/;

/** Reads that message back, for drawing it. Null for any other text, also one with words around it. */
export function readUiSubmission(message: string): (UiSubmission & { readonly title: string }) | null {
    const [, title, json] = SUBMISSION_MESSAGE.exec(message.trim()) ?? [];
    if (title === undefined || json === undefined) return null;
    try {
        const { result, state } = JSON.parse(json) as UiSubmission;
        return typeof state === "object" && state !== null ? { title, result, state } : null;
    } catch {
        return null;
    }
}
