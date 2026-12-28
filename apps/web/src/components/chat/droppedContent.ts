/** What a drag that carries no files brings: an image or a link from a web page, or selected text. */
import { classifyAttachment, type ModelAttachmentSupport } from "~/loop/modelAttachments";

export interface DroppedContent {
  /** The image, when the drag is of one image and nothing else. */
  readonly imageUrl: string | null;
  /** What goes into the message when there is no image to add; empty when there is nothing to write. */
  readonly text: string;
}

const CONTENT_TYPES = ["text/uri-list", "text/html", "text/plain"];

export function carriesContent(types: ReadonlyArray<string>): boolean {
  return CONTENT_TYPES.some((type) => types.includes(type));
}

export function readDroppedContent(transfer: Pick<DataTransfer, "getData">): DroppedContent {
  const imageUrl = onlyImageIn(transfer.getData("text/html"));
  if (imageUrl) return { imageUrl, text: imageUrl.startsWith("data:") ? "" : imageUrl };
  return { imageUrl: null, text: firstLink(transfer.getData("text/uri-list")) ?? transfer.getData("text/plain").trim() };
}

/** Browsers describe a dragged image as an `<img>`, inside its link when it has one, with no words around it. */
function onlyImageIn(html: string): string | null {
  if (!html.includes("<img")) return null;
  const body = new DOMParser().parseFromString(html, "text/html").body;
  const images = body.querySelectorAll("img");
  if (images.length !== 1 || body.textContent?.trim()) return null;
  const url = images[0]?.getAttribute("src") ?? "";
  return /^(?:https?:\/\/|data:image\/)/i.test(url) ? url : null;
}

/** The format allows comments (`#`) between its links. */
function firstLink(list: string): string | null {
  return list.split(/\r?\n/).find((line) => line.trim() !== "" && !line.startsWith("#"))?.trim() ?? null;
}

interface ImageBridge {
  fetchImage(url: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; mimeType: string; name: string } | null>;
}

/** Fetched by the desktop shell: a page's image is on another site, which the renderer may not read. */
export async function fetchDroppedImage(url: string, support: ModelAttachmentSupport): Promise<File | null> {
  const files = (window as unknown as { loop?: { files?: ImageBridge } }).loop?.files;
  const image = await files?.fetchImage(url).catch(() => null);
  if (!image || !classifyAttachment(image.mimeType, support).ok) return null;
  return new File([image.bytes], image.name, { type: image.mimeType });
}
