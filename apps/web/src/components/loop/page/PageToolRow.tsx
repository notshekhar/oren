/**
 * An `html_render` call: no tool line, just the page it showed, where the
 * agent showed it. Hovering it offers it over the whole window.
 */
import type { EnvironmentId } from "@loop/contracts";
import { Maximize2Icon } from "lucide-react";
import { use, useState } from "react";

import { machineIdOf } from "../../../loop/machines";
import { Button } from "../../ui/button";
import { ArtifactThreadContext } from "../ArtifactCard";
import type { LoopToolEntry } from "../loopEntry";
import { PendingOrFailed } from "../orenToolParts";
import { pagePathOf, pageTitleOf, pageUrl } from "./pageCall";
import { PageDialog } from "./PageDialog";
import { PageFrame } from "./PageFrame";
import { useSubmitPage } from "./pageSubmit";
import { useOpenLink } from "./useOpenLink";

const VERBS = { running: "Drawing", failed: "Couldn't show the page" };

export function PageToolRow({ tool, environmentId }: { readonly tool: LoopToolEntry; readonly environmentId: EnvironmentId | undefined }) {
  const [open, setOpen] = useState(false);
  const onLink = useOpenLink(use(ArtifactThreadContext));
  const title = pageTitleOf(tool);
  const onSubmit = useSubmitPage(title);
  const path = pagePathOf(tool);
  if (!path) return <PendingOrFailed error={tool.output} failed={!tool.isPartial} subject={title} verbs={VERBS} />;

  const url = pageUrl(path, machineIdOf(environmentId));
  return (
    <div className="group/page relative my-1">
      <PageFrame key={url} onLink={onLink} onSubmit={onSubmit} title={title} url={url} />
      <Button
        aria-label={`Open ${title} full size`}
        className="absolute top-1 right-1 bg-background/80 opacity-0 backdrop-blur-sm transition-opacity focus-visible:opacity-100 group-hover/page:opacity-100"
        onClick={() => setOpen(true)}
        size="icon-xs"
        title="Open full size"
        variant="ghost"
      >
        <Maximize2Icon />
      </Button>
      {open ? (
        <PageDialog
          onClose={() => setOpen(false)}
          onLink={onLink}
          onSubmit={(submission) => {
            // The answer comes in the thread, which the dialog covers.
            setOpen(false);
            onSubmit(submission);
          }}
          title={title}
          url={url}
        />
      ) : null}
    </div>
  );
}
