import { formatUiSubmission, readUiSubmission, type UiSubmission } from "@oren/genui/submission";
import { describe, expect, it } from "vitest";

import { submissionText, submissionView } from "./submissionFields";

const text = (value: string) => ({ kind: "text", text: value });

describe("readUiSubmission", () => {
  it("reads back what a page or an older form sent", () => {
    const submission = { result: "Ship it", state: { note: "two\nlines", tags: ["a"] } };
    expect(readUiSubmission(formatUiSubmission("Deploy [eu]", submission))).toEqual({ title: "Deploy [eu]", ...submission });
  });

  it("takes nothing else for one", () => {
    const message = formatUiSubmission("Deploy", { result: 1, state: {} });
    for (const other of ["hi", `${message}\nand more`, `see ${message}`, "[ui: x] submitted\n{oops}", '[ui: x] submitted\n{"result":1}']) {
      expect(readUiSubmission(other)).toBeNull();
    }
  });
});

describe("submissionView", () => {
  it("labels the fields and turns each value into words", () => {
    const state = { first_name: "Asha", sendEmail: "on", loud: false, days: ["Mon", "Tue"], note: "", rows: [{ a: 1 }, { a: 2 }] };
    expect(submissionView({ result: "Save", state })).toEqual({
      answer: "Save",
      fields: [
        { label: "First name", value: text("Asha") },
        { label: "Send email", value: text("Yes") },
        { label: "Loud", value: text("No") },
        { label: "Days", value: { kind: "picks", picks: ["Mon", "Tue"] } },
        { label: "Note", value: { kind: "empty" } },
        { label: "Rows", value: text("2 items") },
      ],
    });
  });

  it("shows an older form once, though it sends its fields twice", () => {
    const form = { region: "iad1" };
    expect(submissionView({ result: form, state: { form, chart: [1, 2] } })).toEqual({
      answer: null,
      fields: [{ label: "Region", value: text("iad1") }],
    });
  });

  it("gives a long answer a line of its own", () => {
    const long = "a".repeat(41);
    expect(submissionView({ result: long, state: {} })).toEqual({ answer: null, fields: [{ label: "Answer", value: text(long) }] });
  });
});

it("says it all on one line", () => {
  const line = (submission: UiSubmission) => submissionText(submission);
  expect(line({ result: "Send to chat", state: { message: "Sketch\nthe picker", note: "" } })).toBe("Sketch the picker");
  expect(line({ result: "Go", state: { region: "iad1", days: ["Mon", "Tue"] } })).toBe("Region: iad1 · Days: Mon, Tue");
  expect(line({ result: "Approve", state: {} })).toBe("Approve");
});
