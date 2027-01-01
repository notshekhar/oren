/** Fits the page to the visitor's system: the download button, the command and the list of builds. */
import { BUILDS, downloadUrl } from "../site";
import { readSystem, type System } from "./system";

type Known = Exclude<System, { name: "Other" }>;

const OTHERS: Readonly<Record<Known["name"], string>> = { Mac: "Windows and Linux", Windows: "macOS and Linux", Linux: "macOS and Windows" };

function labelButton(button: HTMLAnchorElement, { name, build }: Known): void {
  const known = BUILDS.find(({ id }) => id === build);
  button.textContent = `Download for ${name}`;
  if (known) button.href = downloadUrl(known);
}

function labelOthers({ name }: Known): void {
  const link = document.querySelector("[data-other-systems]");
  if (link) link.textContent = `Also for ${OTHERS[name]}`;
}

export async function offerDownload(): Promise<void> {
  const system = await readSystem();
  if (system.name === "Other") return;
  // The styles show the command for this system.
  document.documentElement.dataset.system = system.name;
  document.querySelectorAll<HTMLAnchorElement>("a[data-download]").forEach((button) => labelButton(button, system));
  labelOthers(system);
  document.querySelector(`[data-build="${system.build}"]`)?.setAttribute("data-yours", "");
}
