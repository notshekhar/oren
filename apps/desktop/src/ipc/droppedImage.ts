/** The image behind a picture dragged out of a web page: the drag brings only its address. */
import { net } from "electron";

export interface DroppedImage {
  bytes: Uint8Array;
  mimeType: string;
  name: string;
}

type Fetch = (url: string, init: { signal: AbortSignal }) => Promise<Response>;

const TIMEOUT_MS = 15_000;
/** Far above any picture on a page; a mislabelled video should not fill the memory. */
const MAX_BYTES = 50 * 1024 * 1024;

/** Chromium's network stack for the web, for the system's proxy; it does not take `data:`. */
const fetchAny: Fetch = (url, init) => (url.startsWith("data:") ? fetch(url, init) : net.fetch(url, init));

/** Null when it is no image, or could not be had. */
export async function fetchDroppedImage(url: string, fetchUrl: Fetch = fetchAny): Promise<DroppedImage | null> {
  if (!/^(?:https?:\/\/|data:image\/)/i.test(url)) return null;
  try {
    const response = await fetchUrl(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const mimeType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    const tooLarge = Number(response.headers.get("content-length") ?? 0) > MAX_BYTES;
    if (!response.ok || !mimeType.startsWith("image/") || tooLarge) {
      await response.body?.cancel();
      return null;
    }
    return { bytes: new Uint8Array(await response.arrayBuffer()), mimeType, name: imageName(url, mimeType) };
  } catch {
    return null;
  }
}

function imageName(url: string, mimeType: string): string {
  const fromUrl = url.startsWith("data:") ? "" : (new URL(url).pathname.split("/").pop() ?? "");
  return /\.\w+$/.test(fromUrl) ? fromUrl : `image.${mimeType.slice("image/".length).replace(/\+.*$/, "")}`;
}
