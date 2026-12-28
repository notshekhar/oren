import { describe, expect, mock, test } from "bun:test";

mock.module("electron", () => ({ net: { fetch } }));
const { fetchDroppedImage } = await import("./droppedImage.js");

const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("a picture dragged out of a web page", () => {
  test("is fetched from its address, and only when it is a picture", async () => {
    const server = Bun.serve({
      port: 0,
      fetch: (request) => {
        const { pathname } = new URL(request.url);
        if (pathname === "/page") return new Response("<p>", { headers: { "content-type": "text/html" } });
        if (pathname === "/gone.png") return new Response("no", { status: 404, headers: { "content-type": "image/png" } });
        return new Response(Buffer.from(PIXEL, "base64"), { headers: { "content-type": "image/png; charset=x" } });
      },
    });
    try {
      const at = (path: string) => fetchDroppedImage(new URL(path, server.url).href);
      expect(await at("/cat.png?w=20")).toMatchObject({ mimeType: "image/png", name: "cat.png" });
      expect(await at("/avatar/12")).toMatchObject({ name: "image.png" });
      expect(await at("/page")).toBeNull();
      expect(await at("/gone.png")).toBeNull();
    } finally {
      await server.stop(true);
    }
  });

  test("may be written into the page itself", async () => {
    const image = await fetchDroppedImage(`data:image/png;base64,${PIXEL}`);
    expect(image).toMatchObject({ mimeType: "image/png", name: "image.png" });
    expect(image?.bytes.length).toBe(Buffer.from(PIXEL, "base64").length);
  });

  test("never reads a file or an unreachable site", async () => {
    expect(await fetchDroppedImage("file:///etc/hosts")).toBeNull();
    expect(await fetchDroppedImage("http://127.0.0.1:1/a.png")).toBeNull();
  });
});
