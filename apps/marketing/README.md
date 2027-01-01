# oren's landing page

A static page, built with Vite from TypeScript and CSS.

```
bun run dev         # http://127.0.0.1:47120 (PORT to change it), follows your edits
bun run build       # dist/, ready for any static host
bun run preview     # serves dist/ as it was built
bun run capture     # takes every picture of the app again; `bun run capture limit list`: only those
bun run typecheck
bun run test
```

`index.html` is only where Vite starts: `vite.config.ts` fills it with the document `src/page.ts` writes.
Build with `SITE_URL=https://your.domain bun run build` so link previews find `social.png`.

Vercel builds it from this folder (Root Directory `apps/marketing`, the rest is in `vercel.json`) on every
push to `main`. It installs only what this page needs, not oren's own packages. The address for link previews is the
project's own on Vercel, or `SITE_URL` when that is set there.

| Folder | What |
| --- | --- |
| `src/sections` | the page, one file per section, with its words |
| `src/paint` | the brush: the logo's own maths, and every painting on the page |
| `src/shots` | what each picture of the app shows and does when it is pressed; the `.json` files are written by the capture |
| `src/client` | what runs in the browser: the painter, demos, download, copy |
| `src/icons` | agents' marks (from oren) and line icons (Lucide, ISC) |
| `public` | fonts (Geist Pixel and DM Sans, SIL OFL), icons, share image, and `shots`, the pictures |
| `scripts/capture` | takes the pictures |

The idea is oren's logo, an o painted with one brush stroke in pixels. The same brush
(`src/paint/brush.ts`) paints everything on the page, and does a different job in each
section: it runs dry and is picked up, splits into lanes, or reaches another computer.
`src/paint/paintings.ts` lists the paintings, `src/paint/wanted.ts` says what of them is
seen for what a window shows. Each is in the markup as a finished SVG, so the page needs
no script; with one, `src/client/Painter.ts` paints it on a canvas.

`--pixel` in the styles is the size of one pixel of paint. Keep it a whole number, and
keep headline sizes to those in `src/styles/tokens.css`, or the pixels blur.

## The pictures

Every window on the page is a picture of the real oren, running with invented threads. `bun run capture`
starts oren from `apps/desktop` (built, with its own Electron) in a home folder of its own under
`/private/tmp/oren-shots`, hidden, and never touches `~/.oren`. No agent runs: `scripts/capture/agent`
stands in for all of them and acts out what `scripts/capture/world` has written down, but it calls oren's
own tools for threads, pages and apps, so what they do on screen is real. The other computers are more
orens, joined by `tailnet.ts` instead of Tailscale.

`scenes` has one file per part of the page. Each writes `public/shots/<scene>` (light and dark, and a
phone's own narrow picture) and `src/shots/<scene>.json`: the sizes, and where the buttons go. A picture
that shows the name or home of whoever runs it is refused. Three things are changed on purpose: the
folder is called `/Users/you`, text the top edge would cut in half is left out, and the phone pictures
leave out the plan-limit banner, which oren draws over itself in so narrow a window.

It needs `cwebp`, and takes about four minutes.

`bun run capture film` and `bun run capture film-wide` aren't for the page: they film the limit scene as it happens, upright
for the Short (`social-media/youtube/shorts/e05-claude-stopped`) and wide for the long video
(`social-media/youtube/oneoff/e12-mid-sentence`), and leave the pictures in `/private/tmp/oren-shots/<scene>/film`.

Facts that go stale: the names in `src/sections/registry.json` (the ACP registry on
2026-12-30), model names in `scripts/capture`, and the features in `src/sections`.
