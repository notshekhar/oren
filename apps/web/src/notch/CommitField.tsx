/** The message a commit gets, before anything is committed: nothing goes under one nobody has read. */
import { type ReactNode, useState } from "react";

import { Button, Trouble, useAct } from "./parts";

export const filesOf = (count: number): string => `${count} ${count === 1 ? "file" : "files"}`;

export interface CommitFieldProps {
  readonly firstMessage?: string;
  /** How many files go with it. */
  readonly count: number;
  readonly onCommit: (message: string) => Promise<void>;
  readonly onDone: () => void;
  readonly onCancel: () => void;
  /** Above the message: what it is about. */
  readonly children?: ReactNode;
}

export function CommitField({ firstMessage = "", count, onCommit, onDone, onCancel, children }: CommitFieldProps) {
  const [message, setMessage] = useState(firstMessage);
  const { isBusy, error, act } = useAct();
  const commit = async () => {
    if (await act(() => onCommit(message.trim()))) onDone();
  };
  return (
    <form
      className="commit"
      onSubmit={(event) => {
        event.preventDefault();
        void commit();
      }}
    >
      {children}
      <input aria-label="Commit message" placeholder="Commit message" value={message} disabled={isBusy} autoFocus onChange={(event) => setMessage(event.target.value)} />
      <Trouble>{error}</Trouble>
      <footer>
        <i />
        <Button tone="quiet" disabled={isBusy} onClick={onCancel}>Cancel</Button>
        <Button tone="main" type="submit" disabled={isBusy || count === 0 || message.trim() === ""}>{isBusy ? "Committing…" : `Commit ${filesOf(count)}`}</Button>
      </footer>
    </form>
  );
}
