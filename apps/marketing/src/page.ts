/** The whole document. */
import { html } from "./html";
import { agents } from "./sections/agents";
import { calm } from "./sections/calm";
import { header } from "./sections/header";
import { hero } from "./sections/hero";
import { install } from "./sections/install";
import { limit } from "./sections/limit";
import { machines } from "./sections/machines";
import { made } from "./sections/made";
import { questions } from "./sections/questions";
import { reading } from "./sections/reading";
import { rest } from "./sections/rest";
import { splitting } from "./sections/splitting";
import { DESCRIPTION, TITLE } from "./site";

/** `siteUrl`: where the page will live, ending in a slash. Share images need the full address; empty until there is one. */
const head = (siteUrl: string): string => html`<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<meta name="description" content="${DESCRIPTION}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f3f6fd" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#040816" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESCRIPTION}">
<meta property="og:image" content="${siteUrl}social.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The words All your coding agents in one calm window, beside the oren logo, an o painted in blue pixels.">
<meta name="twitter:card" content="summary_large_image">
${siteUrl && html`<meta property="og:url" content="${siteUrl}"><link rel="canonical" href="${siteUrl}">`}
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" type="image/svg+xml" href="/mark.svg">
<link rel="apple-touch-icon" href="/icon-180.png">
<link rel="preload" href="/fonts/dm-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/geist-pixel.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/src/styles/page.css">
<script>document.documentElement.classList.add("has-script")</script>`;

export const page = (siteUrl: string): string => html`<!doctype html>
<html lang="en" id="top"><head>${head(siteUrl)}</head>
<body><a class="skip" href="#main">Skip to the page</a>${header}
<main id="main">${hero}${limit}${reading}${splitting}${calm}${made}${machines}${rest}${agents}${questions}${install}</main>
<script type="module" src="/src/client/main.ts"></script></body></html>
`;
