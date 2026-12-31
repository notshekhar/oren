/** The environment variables an agent or account starts with, one to a row. */
import { PlusIcon, XIcon } from "lucide-react";

import { Button } from "../../ui/button";
import { Input } from "../../ui/input";

export interface Variable {
  readonly key: number;
  readonly name: string;
  readonly value: string;
}

let nextKey = 0;
const variable = (name = "", value = ""): Variable => ({ key: (nextKey += 1), name, value });

export function variableRows(env: Readonly<Record<string, string>>): readonly Variable[] {
  return Object.entries(env).map(([name, value]) => variable(name, value));
}

/** The rows as an object; a blank row is dropped, a bad name is the core's to refuse. */
export function variablesOf(rows: readonly Variable[]): Record<string, string> {
  return Object.fromEntries(rows.filter((row) => row.name.trim()).map((row) => [row.name.trim(), row.value]));
}

export function VariableRows({ rows, onChange }: { rows: readonly Variable[]; onChange: (rows: readonly Variable[]) => void }) {
  const change = (key: number, patch: Partial<Variable>) => onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  return (
    <div className="space-y-1.5">
      <div className="text-[13px] font-medium text-foreground">Environment variables</div>
      {rows.map((row) => (
        <div className="flex items-center gap-1.5" key={row.key}>
          <Input
            aria-label="Variable name"
            className="w-2/5 shrink-0 font-mono"
            placeholder="NAME"
            size="sm"
            value={row.name}
            onChange={(event) => change(row.key, { name: event.target.value })}
          />
          <Input
            aria-label="Variable value"
            className="min-w-0 flex-1 font-mono"
            placeholder="value"
            size="sm"
            type="password"
            value={row.value}
            onChange={(event) => change(row.key, { value: event.target.value })}
          />
          <Button
            aria-label={`Remove ${row.name || "this variable"}`}
            size="icon-xs"
            variant="ghost"
            onClick={() => onChange(rows.filter((other) => other.key !== row.key))}
          >
            <XIcon className="size-3.5" />
          </Button>
        </div>
      ))}
      <Button size="xs" variant="ghost" className="-ms-2" onClick={() => onChange([...rows, variable()])}>
        <PlusIcon className="size-3.5" />
        Add a variable
      </Button>
    </div>
  );
}
