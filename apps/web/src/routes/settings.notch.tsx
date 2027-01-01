import { createFileRoute } from "@tanstack/react-router";

import { NotchSettingsPanel } from "../components/settings/NotchSettingsPanel";

export const Route = createFileRoute("/settings/notch")({
  component: NotchSettingsPanel,
});
